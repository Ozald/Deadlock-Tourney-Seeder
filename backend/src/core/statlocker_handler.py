import os
from pathlib import Path
from urllib.parse import quote

import requests
from requests.exceptions import RequestException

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

UNRANKED_RAW_MMR = RANK_MMR_MAPPING["Acolyte"] + (5 * 500)

URL = "https://statlocker.gg/api/public/profile/"
REPOSITORY_ROOT = Path(__file__).resolve().parents[3]

def _get_statlocker_api_key():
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

    return ""

def _unranked_player(account_id, name, avatar_url):
    return {
        "account_id": account_id,
        "username": name or str(account_id),
        "avatar_url": avatar_url,
        "tier_name": "Unranked",
        "subrank": "I",
        "raw_mmr": UNRANKED_RAW_MMR,
        "weighted_mmr": bell_curve_weighter(raw_score=UNRANKED_RAW_MMR),
    }

def find_player_with_id(account_id):
    api_key = _get_statlocker_api_key()
    if not api_key:
        print("STATLOCKER_API_KEY is not set in the environment or repository .env; cannot look up player profile.")
        return None

    try:
        response = requests.get(
            f"{URL}{quote(str(account_id), safe='')}",
            headers={"X-API-Key": api_key},
            timeout=15,
        )
        response.raise_for_status()
        profile = response.json()
    except (RequestException, ValueError):
        print("Statlocker API request failed.")
        return None

    # Response validation
    if not isinstance(profile, dict):
        print("Player profile is not in JSON format.")
        return None

    name = profile.get("name")
    avatar_url = profile.get("avatarUrl")

    # PP Score validation
    season = profile.get("season1")
    casual = season.get("casual") if isinstance(season, dict) else None
    if not isinstance(casual, dict) or not casual.get("ppScore"):
        print("Player has no ranked profile; using an unranked estimate.")
        return _unranked_player(account_id, name, avatar_url)

    # Rank number validation
    rank_num = casual.get("rankNumber")
    if isinstance(rank_num, bool) or not isinstance(rank_num, int):
        print("Player has no predicted rank; using an unranked estimate.")
        return _unranked_player(account_id, name, avatar_url)

    # Subrank number validation
    tier_num = (rank_num // 10)
    subrank_num = rank_num % 10
    if tier_num not in RANK_TIER_MAPPING or subrank_num not in ROMAN_NUMERALS:
        print("Player rank is incomplete; using an unranked estimate.")
        return _unranked_player(account_id, name, avatar_url)

    # Tier name 
    tier_name = RANK_TIER_MAPPING[tier_num]
    subrank = ROMAN_NUMERALS[subrank_num]

    # Last match validation
    last_match = profile.get("last_match") or {}
    if not isinstance(last_match, dict):
        last_match = {}

    # Raw MMR fallback
    raw_mmr = last_match.get("player_rank_final_flat_progress")
    if isinstance(raw_mmr, bool) or not isinstance(raw_mmr, (int, float)):
        raw_mmr = RANK_MMR_MAPPING.get(tier_name, 1000) + (subrank_num * 500)

    weighted_mmr = bell_curve_weighter(raw_score=raw_mmr)

    return {
        "account_id" : account_id,
        "username" : name,
        "avatar_url" : avatar_url,
        "tier_name" : tier_name,
        "subrank" : subrank,
        "raw_mmr" : raw_mmr,
        "weighted_mmr" : weighted_mmr
    }

def bell_curve_weighter(raw_score, min_val=1000, max_val=75000):
    normalized = max(0.0, min(1.0, (raw_score - min_val) / (max_val - min_val)))
    curved = normalized ** 3
    return int(1000 + (curved * 74000))
