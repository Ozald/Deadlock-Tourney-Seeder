import math
import sys
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

import backend.src.core.legacy.statlocker_handler as sth

RANK_DIVISIONS_PER_TIER = 6
MIN_LIFETIME_GAMES_FOR_ESTIMATE = 50
UNRANKED_RANK = "Unranked"


def fetch_ranked_rank(account_id):
    DEADLOCK_API_URL = f"https://api.deadlock-api.com/v1/players/{account_id}/rank"

    try:
        response = requests.get(DEADLOCK_API_URL, timeout=15)
        response.raise_for_status()
        rank_data = response.json()
    except (requests.RequestException, ValueError) as e:
        print(f"Error fetching ranked rank for account_id {account_id}: {e}")
        return None

    if not isinstance(rank_data, dict) or not rank_data.get("badge"):
        return None

    rank_number = rank_data.get("rank")
    subrank_number = rank_data.get("subrank")
    if (
        isinstance(rank_number, bool)
        or not isinstance(rank_number, int)
        or isinstance(subrank_number, bool)
        or not isinstance(subrank_number, int)
    ):
        return None

    tier_name = sth.RANK_TIER_MAPPING.get(rank_number)
    subrank = sth.ROMAN_NUMERALS.get(subrank_number)
    if tier_name is None or subrank is None:
        return None

    return f"{tier_name} {subrank}"


def fetch_match_history(account_id):
    DEADLOCK_API_URL = f"https://api.deadlock-api.com/v1/players/{account_id}/match-history"

    try:
        response = requests.get(DEADLOCK_API_URL)
        response.raise_for_status()
        return response.json()
    except requests.RequestException as e:
        print(f"Error fetching match history for account_id {account_id}: {e}")
        return None


def find_matches(match_history, match_type):
    if not match_history:
        return []

    return [
        match
        for match in match_history
        if isinstance(match, dict) and match.get("match_mode") == match_type
    ]


def fetch_match_ranks(matches, window=15, baseline_rank_score=None):
    if not matches:
        return []

    match_ids = [
        match["match_id"]
        for match in matches[:window]
        if isinstance(match, dict)
        and isinstance(match.get("match_id"), int)
        and not isinstance(match.get("match_id"), bool)
    ]
    if not match_ids:
        return []

    DEADLOCK_API_URL = "https://api.deadlock-api.com/v1/matches/metadata"

    try:
        response = requests.get(
            DEADLOCK_API_URL,
            params={
                "match_ids": ",".join(str(match_id) for match_id in match_ids),
                "include_info": "true",
                "limit": len(match_ids),
            },
            timeout=15,
        )
        response.raise_for_status()
        match_data_list = response.json()
    except (requests.RequestException, ValueError) as e:
        print(f"Error fetching match rank data: {e}")
        return []

    if not isinstance(match_data_list, list):
        print("Deadlock API returned invalid match metadata.")
        return []

    match_ranks = []
    for match_data in match_data_list:
        if not isinstance(match_data, dict):
            continue

        match_ranks.append(
            summarize_match_rank(
                match_data,
                baseline_rank_score=baseline_rank_score,
            )
        )

    return match_ranks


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
    if tier not in sth.RANK_TIER_MAPPING or division not in sth.ROMAN_NUMERALS:
        return None

    return (tier - 1) * RANK_DIVISIONS_PER_TIER + division - 1


def _rank_score_from_profile(profile):
    if not isinstance(profile, dict) or profile.get("tier_name") == "Unranked":
        return None

    tier = next(
        (
            number
            for number, name in sth.RANK_TIER_MAPPING.items()
            if name == profile.get("tier_name")
        ),
        None,
    )
    division = next(
        (
            number
            for number, numeral in sth.ROMAN_NUMERALS.items()
            if numeral == profile.get("subrank")
        ),
        None,
    )
    if tier is None or division is None:
        return None

    return (tier - 1) * RANK_DIVISIONS_PER_TIER + division - 1


def _rank_label(rank_score):
    max_score = len(sth.RANK_TIER_MAPPING) * RANK_DIVISIONS_PER_TIER - 1
    division_score = max(0, min(max_score, int(round(rank_score))))
    tier = division_score // RANK_DIVISIONS_PER_TIER + 1
    division = division_score % RANK_DIVISIONS_PER_TIER + 1
    return f"{sth.RANK_TIER_MAPPING[tier]} {sth.ROMAN_NUMERALS[division]}"


def summarize_match_rank(match_data, baseline_rank_score=None):
    average_rank_score = _rank_score_from_badge(match_data.get("average_badge"))
    rank_baseline_score = average_rank_score
    rank_baseline_source = "match average" if average_rank_score is not None else None
    if rank_baseline_score is None:
        rank_baseline_score = baseline_rank_score
        if baseline_rank_score is not None:
            rank_baseline_source = "Statlocker"

    return {
        "match_id": match_data.get("match_id"),
        "rank_baseline": (
            _rank_label(rank_baseline_score)
            if rank_baseline_score is not None
            else None
        ),
        "rank_baseline_source": rank_baseline_source,
        "estimated_rank": (
            _rank_label(rank_baseline_score)
            if rank_baseline_score is not None
            else None
        ),
        "estimated_rank_score": (
            rank_baseline_score if rank_baseline_score is not None else None
        ),
    }


def estimate_player_rank(match_ranks):
    estimated_matches = [
        match
        for match in match_ranks
        if isinstance(match.get("estimated_rank_score"), (int, float))
        and not isinstance(match.get("estimated_rank_score"), bool)
    ]
    if not estimated_matches:
        return {"estimated_rank": None, "matches_used": 0}

    average_rank_score = sum(
        match["estimated_rank_score"] for match in estimated_matches
    ) / len(estimated_matches)
    return {
        "estimated_rank": _rank_label(average_rank_score),
        "estimated_rank_score": round(average_rank_score, 2),
        "matches_used": len(estimated_matches),
        "matches_using_statlocker_baseline": sum(
            match.get("rank_baseline_source") == "Statlocker"
            for match in estimated_matches
        ),
        "matches_using_match_average_baseline": sum(
            match.get("rank_baseline_source") == "match average"
            for match in estimated_matches
        ),
    }


def main():
    account_id = "348524329"

    ranked_rank = fetch_ranked_rank(account_id)
    if ranked_rank is not None:
        print(
            f"Ranked rank found: {ranked_rank}; skipping casual rank estimation."
        )
        return

    print("No ranked rank found; continuing with casual rank estimation.")

    match_history = fetch_match_history(account_id)
    if not isinstance(match_history, list):
        print("Could not determine lifetime games; casual estimate was skipped.")
        return

    lifetime_game_count = sum(
        isinstance(match, dict)
        and isinstance(match.get("match_id"), int)
        and not isinstance(match.get("match_id"), bool)
        for match in match_history
    )
    matches = find_matches(match_history, match_type=1)
    print(
        f"Found {len(matches)} casual matches across "
        f"{lifetime_game_count} total games."
    )
    if lifetime_game_count < MIN_LIFETIME_GAMES_FOR_ESTIMATE:
        print(
            f"Casual rank: {UNRANKED_RANK} ({lifetime_game_count} total games; "
            f"at least {MIN_LIFETIME_GAMES_FOR_ESTIMATE} are needed to estimate)."
        )
        return

    statlocker_profile = sth.find_player_with_id(account_id)
    statlocker_baseline_score = _rank_score_from_profile(statlocker_profile)
    if statlocker_baseline_score is None:
        print(
            "No valid Statlocker casual rank found; matches without a Valve "
            "match-average badge will not contribute to the estimate."
        )
    else:
        print(
            "Statlocker rank will be used only when a match has no Valve "
            "average badge: "
            f"{statlocker_profile['tier_name']} {statlocker_profile['subrank']}"
        )

    match_ranks = fetch_match_ranks(
        matches,
        window=15,
        baseline_rank_score=statlocker_baseline_score,
    )
    if match_ranks:
        for match in match_ranks:
            if match["estimated_rank"] is None:
                print(
                    f"Match {match['match_id']}: skipped; no Valve or "
                    "Statlocker rank baseline."
                )
                continue

            print(
                f"Match {match['match_id']}: {match['estimated_rank']} "
                f"from {match['rank_baseline_source']} baseline "
                f"{match['rank_baseline']}."
            )

        estimate = estimate_player_rank(match_ranks)
        if estimate["estimated_rank"] is None:
            print(
                "Could not estimate casual rank: none of the fetched matches "
                "had a usable Valve or Statlocker rank baseline."
            )
        else:
            print(
                f"Estimated casual rank: {estimate['estimated_rank']} "
                f"({estimate['matches_used']} matches; "
                f"{estimate['matches_using_match_average_baseline']} used Valve's "
                "match-average baseline; "
                f"{estimate['matches_using_statlocker_baseline']} used the "
                "Statlocker baseline)"
            )
    else:
        print(
            "No match rank metadata was returned for the first "
            f"{min(15, len(matches))} casual matches requested."
        )


if __name__ == "__main__":
    main()
