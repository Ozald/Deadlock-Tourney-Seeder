import math

import requests

import backend.src.core.statlocker_handler as statlocker

RANK_DIVISIONS_PER_TIER = 6
MIN_LIFETIME_GAMES_FOR_ESTIMATE = 50
CASUAL_MATCH_MODE = 1
MATCH_METADATA_WINDOW = 15
REQUEST_TIMEOUT = 10
UNRANKED_RANK = "Unranked"

RANK_URL = "https://api.deadlock-api.com/v1/players/{}/rank"
MATCH_HISTORY_URL = "https://api.deadlock-api.com/v1/players/{}/match-history"
MATCH_METADATA_URL = "https://api.deadlock-api.com/v1/matches/metadata"


def _rank_score_from_badge(badge):
    if isinstance(badge, bool) or not isinstance(badge, (int, float)):
        return None
    if isinstance(badge, float) and (
        not math.isfinite(badge) or not badge.is_integer()
    ):
        return None

    badge = int(badge)
    tier = badge // 10
    division = badge % 10
    if tier not in statlocker.RANK_TIER_MAPPING or division not in statlocker.ROMAN_NUMERALS:
        return None

    return (tier - 1) * RANK_DIVISIONS_PER_TIER + division - 1


def _rank_score_from_profile(profile):
    if not isinstance(profile, dict) or profile.get("tier_name") == UNRANKED_RANK:
        return None

    tier = next(
        (
            number
            for number, name in statlocker.RANK_TIER_MAPPING.items()
            if name == profile.get("tier_name")
        ),
        None,
    )
    division = next(
        (
            number
            for number, numeral in statlocker.ROMAN_NUMERALS.items()
            if numeral == profile.get("subrank")
        ),
        None,
    )
    if tier is None or division is None:
        return None

    return (tier - 1) * RANK_DIVISIONS_PER_TIER + division - 1


def _rank_details(rank_score):
    max_score = len(statlocker.RANK_TIER_MAPPING) * RANK_DIVISIONS_PER_TIER - 1
    division_score = max(0, min(max_score, int(round(rank_score))))
    tier = division_score // RANK_DIVISIONS_PER_TIER + 1
    division = division_score % RANK_DIVISIONS_PER_TIER + 1
    return {
        "tier_name": statlocker.RANK_TIER_MAPPING[tier],
        "subrank": statlocker.ROMAN_NUMERALS[division],
    }


def _fetch_ranked_score(account_id):
    try:
        response = requests.get(
            RANK_URL.format(account_id),
            timeout=REQUEST_TIMEOUT,
        )
        response.raise_for_status()
        rank_data = response.json()
    except (requests.RequestException, ValueError) as error:
        print(f"Could not fetch ranked rank for {account_id}: {error}")
        return None

    if not isinstance(rank_data, dict) or not rank_data.get("badge"):
        return None

    rank = rank_data.get("rank")
    subrank = rank_data.get("subrank")
    if (
        isinstance(rank, bool)
        or not isinstance(rank, int)
        or isinstance(subrank, bool)
        or not isinstance(subrank, int)
        or rank not in statlocker.RANK_TIER_MAPPING
        or subrank not in statlocker.ROMAN_NUMERALS
    ):
        return None

    return (rank - 1) * RANK_DIVISIONS_PER_TIER + subrank - 1


def _fetch_match_history(account_id):
    try:
        response = requests.get(
            MATCH_HISTORY_URL.format(account_id),
            timeout=REQUEST_TIMEOUT,
        )
        response.raise_for_status()
        match_history = response.json()
    except (requests.RequestException, ValueError) as error:
        print(f"Could not fetch match history for {account_id}: {error}")
        return None

    if not isinstance(match_history, list):
        print(f"Deadlock API returned invalid match history for {account_id}.")
        return None
    return match_history


def _fetch_match_ranks(matches, baseline_rank_score):
    match_ids = [
        match["match_id"]
        for match in matches[:MATCH_METADATA_WINDOW]
        if isinstance(match, dict)
        and isinstance(match.get("match_id"), int)
        and not isinstance(match.get("match_id"), bool)
    ]
    if not match_ids:
        return []

    try:
        response = requests.get(
            MATCH_METADATA_URL,
            params={
                "match_ids": ",".join(str(match_id) for match_id in match_ids),
                "include_info": "true",
                "limit": len(match_ids),
            },
            timeout=REQUEST_TIMEOUT,
        )
        response.raise_for_status()
        match_data_list = response.json()
    except (requests.RequestException, ValueError) as error:
        print(f"Could not fetch match rank metadata: {error}")
        return []

    if not isinstance(match_data_list, list):
        print("Deadlock API returned invalid match metadata.")
        return []

    match_ranks = []
    for match_data in match_data_list:
        if not isinstance(match_data, dict):
            continue

        match_average_score = _rank_score_from_badge(
            match_data.get("average_badge")
        )
        rank_score = match_average_score
        source = "Valve match average"
        if rank_score is None:
            rank_score = baseline_rank_score
            source = "Statlocker fallback"

        match_ranks.append(
            {
                "match_id": match_data.get("match_id"),
                "rank_score": rank_score,
                "source": source if rank_score is not None else None,
            }
        )

    return match_ranks


def _estimate_rank(account_id, statlocker_profile):
    ranked_score = _fetch_ranked_score(account_id)
    if ranked_score is not None:
        details = _rank_details(ranked_score)
        print(
            f"Using ranked rank {details['tier_name']} {details['subrank']} "
            "instead of a casual estimate."
        )
        return {
            "rank_score": ranked_score,
            "source": "ranked",
            "matches_used": 0,
        }

    print("No ranked rank found; checking casual match history.")
    match_history = _fetch_match_history(account_id)
    if match_history is None:
        print("Rank estimate skipped because lifetime match history is unavailable.")
        return None

    lifetime_game_count = sum(
        isinstance(match, dict)
        and isinstance(match.get("match_id"), int)
        and not isinstance(match.get("match_id"), bool)
        for match in match_history
    )
    if lifetime_game_count < MIN_LIFETIME_GAMES_FOR_ESTIMATE:
        print(
            f"Using {UNRANKED_RANK}: only {lifetime_game_count} lifetime games "
            f"were found; {MIN_LIFETIME_GAMES_FOR_ESTIMATE} are required."
        )
        return {
            "rank_score": None,
            "source": "unranked",
            "matches_used": 0,
        }

    casual_matches = [
        match
        for match in match_history
        if isinstance(match, dict)
        and not isinstance(match.get("match_mode"), bool)
        and match.get("match_mode") == CASUAL_MATCH_MODE
    ]
    statlocker_score = _rank_score_from_profile(statlocker_profile)
    if statlocker_score is None:
        print(
            "No valid Statlocker rank is available as a fallback for matches "
            "without a Valve average badge."
        )
    else:
        print(
            "Statlocker rank will only be used for matches missing a Valve "
            f"average badge: {statlocker_profile['tier_name']} "
            f"{statlocker_profile['subrank']}."
        )

    match_ranks = _fetch_match_ranks(casual_matches, statlocker_score)
    for match in match_ranks:
        if match["rank_score"] is None:
            print(
                f"Match {match['match_id']}: skipped because it has no Valve "
                "average badge or Statlocker fallback."
            )
        else:
            details = _rank_details(match["rank_score"])
            print(
                f"Match {match['match_id']}: {details['tier_name']} "
                f"{details['subrank']} from {match['source']}."
            )

    usable_ranks = [
        match["rank_score"]
        for match in match_ranks
        if isinstance(match["rank_score"], (int, float))
        and not isinstance(match["rank_score"], bool)
    ]
    if not usable_ranks:
        print(
            "No casual match rank baselines were available; keeping the "
            "Statlocker profile rank."
        )
        return None

    average_score = sum(usable_ranks) / len(usable_ranks)
    details = _rank_details(average_score)
    print(
        f"Estimated casual rank {details['tier_name']} {details['subrank']} "
        f"by averaging {len(usable_ranks)} matches "
        f"({sum(match['source'] == 'Valve match average' for match in match_ranks)} "
        "Valve averages, "
        f"{sum(match['source'] == 'Statlocker fallback' for match in match_ranks)} "
        "Statlocker fallbacks)."
    )
    return {
        "rank_score": average_score,
        "source": "casual match average",
        "matches_used": len(usable_ranks),
    }


def _apply_rank_estimate(player, estimate):
    if estimate["source"] == "unranked":
        player["tier_name"] = UNRANKED_RANK
        player["subrank"] = "I"
        player["raw_mmr"] = statlocker.UNRANKED_RAW_MMR
    else:
        details = _rank_details(estimate["rank_score"])
        player["tier_name"] = details["tier_name"]
        player["subrank"] = details["subrank"]
        division = next(
            number
            for number, numeral in statlocker.ROMAN_NUMERALS.items()
            if numeral == details["subrank"]
        )
        player["raw_mmr"] = (
            statlocker.RANK_MMR_MAPPING[details["tier_name"]] + division * 500
        )

    player["weighted_mmr"] = statlocker.bell_curve_weighter(
        raw_score=player["raw_mmr"]
    )


def find_player_with_id(account_id):
    player = statlocker.find_player_with_id(account_id)
    if player is None:
        return None

    estimate = _estimate_rank(account_id, player)
    if estimate is not None:
        _apply_rank_estimate(player, estimate)
    return player


def find_player_with_estimated_rank(account_id):
    return find_player_with_id(account_id)
