import requests
from pathlib import Path
import os
import math

import asyncio
import httpx

RANK_MMR_MAPPING = {
    "Initiate" : 1000,
    "Seeker" : 8000,
    "Acolyte" : 15000,
    "Sentinel": 22000,
    "Mystic" : 29000,
    "Ritualist" : 36000,
    "Emissary" : 43000,
    "Oracle" : 50000,
    "Phantom" : 57000,
    "Ascendant" : 64000,
    "Eternus" : 71000
}

RANK_TIER_MAPPING = {
    1: "Initiate",
    2: "Seeker",
    3: "Acolyte",
    4: "Sentinel",
    5: "Mystic",
    6: "Ritualist",
    7: "Emissary",
    8: "Oracle",
    9: "Phantom",
    10: "Ascendant",
    11: "Eternus"
}

ROMAN_NUMERALS = {
    1: "I", 
    2: "II", 
    3: "III", 
    4: "IV", 
    5: "V", 
    6: "VI"
}

RANK_DIVISION_MAPPING = {
    "I" : 1,
    "II" : 2, 
    "III" : 3, 
    "IV" : 4, 
    "V" : 5, 
    "VI" : 6
}

UNRANKED_RAW_MMR = RANK_MMR_MAPPING["Acolyte"] + (5 * 500)

REPOSITORY_ROOT = Path(__file__).resolve().parents[3]

def get_statlocker_api_key():
    api_key = os.getenv("STATLOCKER_API_KEY", "").strip()
    if api_key:
        return api_key

    env_path = REPOSITORY_ROOT / ".env"
    if not env_path.is_file():
        return ""

    for line in env_path.read_text(encoding="utf-8").splitlines():
        name, separator, value = line.partition("=")
        if separator and name.strip() == "STATLOCKER_API_KEY":
            return value.strip().strip("\"'")


async def find_player_with_id(account_id):
    if isinstance(account_id, bool) or not isinstance(account_id, (str, int)):
        return None

    account_id_text = str(account_id).strip()
    if not account_id_text.isdigit():
        return None

    account_id = int(account_id_text)
    if not 1 <= account_id <= 4294967295:
        return None

    player_name, player_avatar = __fetch_player_profile(account_id)
    player_rank, player_division = __fetch_player_rank(account_id)

    # Use casual matches as a predictive fallback if no rank is depicted
    if not player_rank or player_rank == "Unranked":
        estimated_rank = await __estimate_player_rank(account_id)
        if estimated_rank:
            player_rank, player_division = estimated_rank

    if not player_rank or player_rank == "Unranked":
        print(f"{player_name} is unranked.")
        return __unranked_player(account_id, player_name, player_avatar)

    print(f"{player_name}'s Rank: {player_rank} {player_division}")

    raw_mmr = RANK_MMR_MAPPING.get(player_rank, 1000) + (RANK_DIVISION_MAPPING.get(player_division, 1) * 500)
    weighted_mmr = __bell_curve_weighter(raw_score=raw_mmr)

    print(f"{player_name}'s Raw MMR: {raw_mmr}")
    print(f"{player_name}'s Weighted MMR: {weighted_mmr}")

    return {
        "account_id": account_id,
        "username": player_name,
        "avatar_url": player_avatar,
        "tier_name": player_rank,
        "subrank": player_division,
        "raw_mmr": raw_mmr,
        "weighted_mmr": weighted_mmr,
    }


def __unranked_player(account_id, name, avatar_url):
    return {
        "account_id": account_id,
        "username": name or str(account_id),
        "avatar_url": avatar_url,
        "tier_name": "Unranked",
        "subrank": "I",
        "raw_mmr": UNRANKED_RAW_MMR,
        "weighted_mmr": __bell_curve_weighter(raw_score=UNRANKED_RAW_MMR),
    }


def __bell_curve_weighter(raw_score, min_val=1000, max_val=75000):
    normalized = max(0.0, min(1.0, (raw_score - min_val) / (max_val - min_val)))
    curved = normalized ** 3
    return int(1000 + (curved * 74000))


def __fetch_player_profile(account_id):
    DEADLOCK_API_URL = "https://api.deadlock-api.com/v1/players/steam"

    try:
        response = requests.get(
            DEADLOCK_API_URL,
            params={
                "account_ids" : [account_id]
            },
            timeout=15,
        )
        response.raise_for_status()

        player_profile = response.json()
        if not isinstance(player_profile, dict):
            if isinstance(player_profile, list):
                player_profile = next(
                    (
                        profile
                        for profile in player_profile
                        if isinstance(profile, dict)
                    ),
                    {},
                )
            else:
                return str(account_id), None

        player_name = player_profile.get("personaname")
        player_avatar = player_profile.get("avatar")

        return player_name or str(account_id), player_avatar

    except (requests.RequestException, ValueError) as error:
        print(f"Could not fetch player profile for {account_id}: {error}")
        return str(account_id), None


def __fetch_player_rank(account_id):
    DEADLOCK_API_URL = f"https://api.deadlock-api.com/v1/players/{account_id}/rank"

    try:
        response = requests.get(DEADLOCK_API_URL, timeout=15)
        response.raise_for_status()

        player_rank_info = response.json()
        if not isinstance(player_rank_info, dict):
            return "Unranked", "I"

        badge = player_rank_info.get("badge")
        if isinstance(badge, bool) or not isinstance(badge, (int, float)):
            return "Unranked", "I"
        if isinstance(badge, float):
            if not math.isfinite(badge) or not badge.is_integer():
                return "Unranked", "I"

        badge = int(badge)
        tier = badge // 10
        division = badge % 10
        if tier not in RANK_TIER_MAPPING or division not in ROMAN_NUMERALS:
            return "Unranked", "I"

        return RANK_TIER_MAPPING[tier], ROMAN_NUMERALS[division]

    except (requests.RequestException, ValueError) as error:
        print(f"Could not fetch ranked rank for {account_id}: {error}")
        return "Unranked", "I"


async def __estimate_player_rank(account_id):
    matches = __fetch_match_history(account_id)
    if not matches:
        return None

    async with httpx.AsyncClient(timeout=15) as client:
        match_averages = await __fetch_match_averages(matches, client)

    if not match_averages:
        return None

    estimated_rank = sum(match_averages) / len(match_averages)
    tier = int(estimated_rank) // 10
    division = int(estimated_rank) % 10
    if tier not in RANK_TIER_MAPPING or division not in ROMAN_NUMERALS:
        return None

    return RANK_TIER_MAPPING[tier], ROMAN_NUMERALS[division]

def __fetch_match_history(account_id):
    DEADLOCK_API_URL = f"https://api.deadlock-api.com/v1/players/{account_id}/match-history"

    try:
        response = requests.get(DEADLOCK_API_URL, timeout=15)
        response.raise_for_status()
        match_history = response.json()
        if not isinstance(match_history, list):
            return None

        recent_matches = sorted(
            (
                match for match in match_history
                if isinstance(match, dict)
                and match.get("match_mode") == 1 # Casual matches only
            ),
            key=lambda match: (
                match.get("start_time")
                if isinstance(match.get("start_time"), (int, float))
                and not isinstance(match.get("start_time"), bool)
                else 0
            ),
            reverse=True,
        )

        if len(recent_matches) < 50:
            print("Not enough matches to predict player rank.")
            return None

        match_ids = [
            match.get("match_id")
            for match in recent_matches[:15]
            if isinstance(match.get("match_id"), int)
            and not isinstance(match.get("match_id"), bool)
        ]
        print(match_ids)
        return match_ids
        
    except (requests.RequestException, ValueError) as error:
        print(error)
        return None


async def __fetch_match_averages(match_id_list, client):
    STATLOCKER_API_URL = "https://statlocker.gg/api/public/match/"
    api_key = get_statlocker_api_key()
    semaphore = asyncio.Semaphore(5)

    async def fetch_one(match_id):
        async with semaphore:
            try:
                response = await client.get(
                    STATLOCKER_API_URL + str(match_id),
                    headers={"X-API-Key": api_key},
                    timeout=15,
                )
                response.raise_for_status()
                match_data = response.json()
                if not isinstance(match_data, dict):
                    return None
            except (httpx.HTTPError, ValueError) as error:
                print(error)
                return None

        rank_values = [
            value
            for value in (
                match_data.get("amberHandMeanPPScoreRankNumber"),
                match_data.get("sapphireFlameMeanPPScoreRankNumber"),
            )
            if isinstance(value, (int, float))
            and not isinstance(value, bool)
            and (not isinstance(value, float) or math.isfinite(value))
        ]
        rank_values = [int(value) for value in rank_values if float(value).is_integer()]

        valid_rank_values = [
            value
            for value in rank_values
            if value // 10 in RANK_TIER_MAPPING
            and value % 10 in ROMAN_NUMERALS
        ]
        if not valid_rank_values:
            return None

        average_rank = sum(valid_rank_values) / len(valid_rank_values)
        valid_rank_badges = (
            tier * 10 + division
            for tier in RANK_TIER_MAPPING
            for division in ROMAN_NUMERALS
        )
        average_rank = min(
            valid_rank_badges,
            key=lambda rank: (abs(rank - average_rank), -rank),
        )

        tier = average_rank // 10
        division = average_rank % 10
        if tier not in RANK_TIER_MAPPING or division not in ROMAN_NUMERALS:
            return None

        print("Match average:", RANK_TIER_MAPPING[tier], ROMAN_NUMERALS[division])
        return average_rank

    results = await asyncio.gather(
        *(fetch_one(match) for match in match_id_list)
    )

    return [result for result in results if result is not None]

################################## TESTING PURPOSES ONLY #####################################

if __name__ == "__main__":
    asyncio.run(find_player_with_id("1131753594"))
