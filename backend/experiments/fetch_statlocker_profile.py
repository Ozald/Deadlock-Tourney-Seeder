import json
import sys
from pathlib import Path
from urllib.parse import quote

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from backend.src.core.legacy.statlocker_handler import _get_statlocker_api_key


def main():
    account_id = "1131753594"
    api_key = _get_statlocker_api_key()
    if not api_key:
        raise RuntimeError(
            "Set STATLOCKER_API_KEY in the environment or repository .env."
        )

    url = f"https://statlocker.gg/api/public/profile/{quote(account_id, safe='')}"
    response = requests.get(
        url,
        headers={"X-API-Key": api_key},
        timeout=15,
    )
    response.raise_for_status()
    print(json.dumps(response.json(), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
