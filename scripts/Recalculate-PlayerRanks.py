import argparse
import asyncio
import os
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
PAGE_SIZE = 500
RANK_FIELDS = ("tier_name", "subrank", "raw_mmr", "weighted_mmr")

sys.path.insert(0, str(PROJECT_ROOT))

from supabase import create_client

from backend.src.core import rank_estimator


def load_supabase_credentials():
    env_file = PROJECT_ROOT / ".env"
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            name, separator, value = line.partition("=")
            name = name.strip()
            if separator and name in {"SUPABASE_URL", "SUPABASE_KEY"}:
                os.environ.setdefault(name, value.strip().strip("\"'"))

    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_KEY", "").strip()
    if not url or not key:
        raise RuntimeError("Set SUPABASE_URL and SUPABASE_KEY in the environment or repository .env.")
    return url, key


def get_players(client):
    offset = 0
    while True:
        response = (
            client.table("player_queue")
            .select("account_id,tier_name,subrank")
            .order("account_id")
            .range(offset, offset + PAGE_SIZE - 1)
            .execute()
        )
        players = response.data or []
        if not players:
            break
        yield from players
        offset += len(players)
        if len(players) < PAGE_SIZE:
            break


async def main():
    parser = argparse.ArgumentParser(
        description="Recalculate player ranks in the Supabase player_queue table."
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Write recalculated ranks to Supabase. Without this flag, only preview results.",
    )
    args = parser.parse_args()

    url, key = load_supabase_credentials()
    client = create_client(url, key)
    planned_updates = []
    skipped = 0

    for player in get_players(client):
        account_id = player.get("account_id")
        if account_id is None:
            print("Skipping row without an account_id.")
            skipped += 1
            continue

        updated_player = await rank_estimator.find_player_with_id(account_id)
        if updated_player is None:
            print(f"Skipping account_id {account_id}: rank lookup returned no player.")
            skipped += 1
            continue

        rank_update = {field: updated_player[field] for field in RANK_FIELDS}
        old_rank = f"{player.get('tier_name', 'Unknown')} {player.get('subrank', '')}".strip()
        new_rank = f"{rank_update['tier_name']} {rank_update['subrank']}"
        print(f"{account_id}: {old_rank} -> {new_rank}")
        planned_updates.append((account_id, rank_update))

    print(f"\nPrepared {len(planned_updates)} rank updates; skipped {skipped} rows.")
    if not args.apply:
        print("Preview only; rerun with --apply to write these updates.")
        return

    if input("Type APPLY to update player_queue: ").strip() != "APPLY":
        print("No changes made.")
        return

    for account_id, rank_update in planned_updates:
        (
            client.table("player_queue")
            .update(rank_update)
            .eq("account_id", account_id)
            .execute()
        )
    print(f"Updated ranks for {len(planned_updates)} players.")


if __name__ == "__main__":
    asyncio.run(main())
