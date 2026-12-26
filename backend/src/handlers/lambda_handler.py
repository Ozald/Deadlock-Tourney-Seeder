import re
import requests
import os
import datetime

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import RedirectResponse
from mangum import Mangum

# import backend.src.core.legacy.statlocker_seeder as seeder
import backend.src.core.match_generator as match_gen
import backend.src.core.rank_estimator as rank_estimator

from supabase import create_client, Client
from starlette.concurrency import run_in_threadpool

app = FastAPI(title="Deadlock Tourney Seeder API")
DEFAULT_FRONTEND_URL = "https://deadlock-tourney-seeder.vercel.app"


def registration_is_enabled() -> bool:
    disabled_values = {"0", "false", "no", "off"}
    return os.getenv("REGISTRATION_ENABLED", "true").strip().lower() not in disabled_values


@app.get("/")
def read_root():
    return {"message": "Deadlock Tourney Seeder API connection success!"}

@app.get("/auth/callback")
async def steam_callback(request: Request):
    if not registration_is_enabled():
        raise HTTPException(status_code=403, detail="Registration is currently disabled.")

    frontend_url = (
        os.getenv("FRONTEND_URL", DEFAULT_FRONTEND_URL).strip().rstrip("/")
        or DEFAULT_FRONTEND_URL
    )
    
    url: str = os.getenv("SUPABASE_URL", "")
    key: str = os.getenv("SUPABASE_KEY", "")
    if not url or not key:
        failed_url = f"{frontend_url}/register?success=false"
        return RedirectResponse(url=failed_url, status_code=302)
    supabase: Client = create_client(url, key)

    params = dict(request.query_params)

    params["openid.mode"] = "check_authentication"
    try:
        response = requests.post(
            "https://steamcommunity.com/openid/login",
            data=params,
            timeout=10,
        )
    except requests.RequestException:
        failed_url = f"{frontend_url}/register?success=false"
        return RedirectResponse(url=failed_url, status_code=302)

    if "is_valid:true" in response.text:
        claimed_id = params.get("openid.claimed_id", "")
        match = re.search(r"https://steamcommunity\.com/openid/id/(\d+)", claimed_id)
        if match:
            steam_id = int(match.group(1))

            STEAM_BASE_ID = 76561197960265728
            account_id = steam_id - STEAM_BASE_ID

            if not 1 <= account_id <= 4294967295:
                failed_url = f"{frontend_url}/register?success=false"
                return RedirectResponse(url=failed_url, status_code=302)

            player = await rank_estimator.find_player_with_id(account_id)

            if player is None:
                return {"message" : f"Could not find player with {account_id}."}

            player["login_at"] = datetime.datetime.now().isoformat()
            player["times_played"] = 0

            try:
                supabase.table("player_queue").upsert(
                    player,
                    on_conflict="account_id",
                    ignore_duplicates=True,
                ).execute()
            except Exception as e:
                return {"error": str(e)}, 500

            register_url = f"{frontend_url}/register?success=true&steam_id={steam_id}"
            return RedirectResponse(url=register_url, status_code=302)
        
    failed_url = f"{frontend_url}/register?success=false"
    return RedirectResponse(url=failed_url, status_code=302)


def require_manager_access(
    request: Request,
    action: str,
    configuration_error: str,
    forbidden_error: str,
) -> None:
    authorization = request.headers.get("authorization", "")
    scheme, _, access_token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not access_token:
        raise HTTPException(status_code=401, detail=f"Sign in as the manager to {action}.")

    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    supabase_key = os.getenv("SUPABASE_KEY", "")
    manager_user_id = os.getenv("MANAGER_USER_ID", "")
    if not supabase_url or not supabase_key or not manager_user_id:
        raise HTTPException(status_code=500, detail=configuration_error)

    try:
        auth_response = requests.get(
            f"{supabase_url}/auth/v1/user",
            headers={
                "apikey": supabase_key,
                "Authorization": f"Bearer {access_token}",
            },
            timeout=10,
        )
    except requests.RequestException as error:
        raise HTTPException(status_code=502, detail="Unable to verify the manager session.") from error

    if auth_response.status_code in (401, 403):
        raise HTTPException(status_code=401, detail="The manager session is invalid or expired.")
    if not auth_response.ok:
        raise HTTPException(status_code=502, detail="Unable to verify the manager session.")

    try:
        authenticated_user = auth_response.json()
    except ValueError as error:
        raise HTTPException(status_code=502, detail="Supabase returned an invalid user response.") from error

    if not isinstance(authenticated_user, dict):
        raise HTTPException(status_code=502, detail="Supabase returned an invalid user response.")
    authenticated_user_id = authenticated_user.get("id")
    if not isinstance(authenticated_user_id, str):
        raise HTTPException(status_code=502, detail="Supabase returned an invalid user response.")
    if authenticated_user_id.lower() != manager_user_id.lower():
        raise HTTPException(status_code=403, detail=forbidden_error)


@app.post("/manager/player-profile")
async def get_manager_player_profile(data: dict, request: Request):
    await run_in_threadpool(
        require_manager_access,
        request,
        "add a player",
        "Manager player lookup is not configured.",
        "Only the configured manager can add players.",
    )

    raw_account_id = data.get("account_id")
    if isinstance(raw_account_id, bool) or not isinstance(raw_account_id, (str, int)):
        raise HTTPException(status_code=422, detail="'account_id' must be a 32-bit Steam account ID.")

    account_id_text = str(raw_account_id).strip()
    if not re.fullmatch(r"\d{1,10}", account_id_text):
        raise HTTPException(status_code=422, detail="'account_id' must be a 32-bit Steam account ID.")

    account_id = int(account_id_text)
    if not 1 <= account_id <= 4294967295:
        raise HTTPException(status_code=422, detail="'account_id' must be between 1 and 4294967295.")

    player = await rank_estimator.find_player_with_id(account_id)
    if player is None:
        raise HTTPException(
            status_code=422,
            detail="Could not retrieve a player profile for that account ID. Check the ID and Statlocker configuration.",
        )

    player["login_at"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    player["times_played"] = 0
    return {"status": "success", "data": player}

@app.post("/generate_match")
def generate_match(data: dict, request: Request):
    require_manager_access(
        request,
        "generate a match",
        "Manager match generation is not configured.",
        "Only the configured manager can generate matches.",
    )

    player_list = data.get("player_list")
    if not isinstance(player_list, list):
        raise HTTPException(
            status_code=422,
            detail="'player_list' must be a JSON array.",
        )

    for index, player in enumerate(player_list):
        if not isinstance(player, dict):
            raise HTTPException(
                status_code=422,
                detail=f"player_list[{index}] must be a JSON object.",
            )

        weighted_mmr = player.get("weighted_mmr")
        if isinstance(weighted_mmr, bool) or not isinstance(weighted_mmr, (int, float)):
            raise HTTPException(
                status_code=422,
                detail=f"player_list[{index}].weighted_mmr must be a number.",
            )

    try:
        teams = match_gen.generate_teams(player_list)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error

    teams["team_A"] = list(teams["team_A"])
    teams["team_B"] = list(teams["team_B"])

    return {
        "status": "success",
        "data": teams,
    }

handler = Mangum(app)