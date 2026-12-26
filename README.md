# Deadlock Tourney Seeder

A React frontend and FastAPI backend for balancing teams in custom *Deadlock* matches.

<p align="left">
  <img src="https://cdn2.steamgriddb.com/logo/d1555a36e55c44c60ba4dfb6b4485b82.png" alt="Deadlock Tourney Seeder Logo" width="180"/>
</p>

## Features

- **Team balancing:** Applies bell-curve weighting to player rank/MMR, then searches for an even split.
- **Statlocker profiles:** Looks up rank, MMR progress, and profile avatar using a Steam ID.
- **Manual ranks:** Players without a Steam ID can be assigned a rank and division.
- **Rank badges:** Shows Deadlock rank assets; unranked players use the Obscurus badge.
- **Roster sizes:** Supports 4, 6, 8, 10, or 12 players (2v2 through 6v6).

## Getting Started

Run these commands from the repository root. Create and activate a virtual environment, then install the dependencies:

```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

On macOS or Linux, use `python3 -m venv .venv` and `source .venv/bin/activate`.

### Configure Statlocker

The backend reads `STATLOCKER_API_KEY` from the process environment or from a `.env` file in the repository root. Environment variables take precedence. For a `.env` file, add:

```dotenv
STATLOCKER_API_KEY=your-statlocker-api-key
```

Do not commit `.env` or share your API key. Without a key, or if the profile request fails, Steam-linked players are seeded as unranked.

### Configure browser API access

Configure CORS on the Lambda Function URL in **Configuration → Function URL → Edit**. Allow the frontend's exact origin, `GET` and `POST` methods, and the `Authorization` and `Content-Type` headers. Include `http://localhost:5173` as an allowed origin if you need local browser development. The backend redirects to `https://deadlock-tourney-seeder.vercel.app` by default after Steam registration. Set the Lambda `FRONTEND_URL` environment variable to override it; use `http://localhost:5173` for local testing.

The frontend reads `VITE_API_BASE_URL` to select the backend API origin. It defaults to the current AWS Lambda URL; set it when deploying a different backend. Vite embeds `VITE_` variables in the browser bundle, so never put backend secrets in them.

### Enable or disable registration

Registration is enabled by default. To disable it, set `REGISTRATION_ENABLED=false` in the backend environment and `VITE_REGISTRATION_ENABLED=false` in the frontend environment, then restart/rebuild the respective services. The frontend setting hides registration, while the backend setting rejects direct requests to the Steam callback. Set both to `true` or remove them to re-enable registration.

### Build the AWS Lambda ZIP

From the repository root, run the PowerShell packaging script:

```powershell
.\scripts\Build-LambdaZip.ps1
```

If PowerShell blocks the script, run it with a process-scoped execution policy:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\Build-LambdaZip.ps1
```

The script installs the dependencies from `requirements-lambda.txt` for Python 3.13 on Linux x86_64, copies the backend handler and core modules, and creates `lambda_function.zip` in the repository root. The full `requirements.txt` remains for local development, including Streamlit. The script needs Python with pip and an internet connection to download dependencies.

Each run clears and recreates the `lambda_build` directory and overwrites the existing `lambda_function.zip`. Configure the Lambda runtime as **Python 3.13**, architecture **x86_64**, and handler **`lambda_handler.handler`**. Check the generated ZIP size before direct upload; AWS's direct upload limit is 50 MB.

### Start both services on Windows

Run `start_app.bat` from the repository root. It uses Python from the `py -3.13` launcher or `python` command if available; otherwise, it downloads and installs the official Python 3.13 installer for the current user. It creates the project virtual environment if needed, installs the Python requirements, checks that npm is available, installs the React frontend dependencies if needed, then opens the backend and frontend in separate windows. Any path changes apply only to the launcher and its child windows.

The script needs an internet connection when Python or project dependencies need to be downloaded.

### Run locally without `start_app.bat`

Activate the virtual environment in each terminal. Start the API from the repository root in one terminal:

```powershell
.venv\Scripts\Activate.ps1
python -m uvicorn backend.src.handlers.lambda_handler:app --reload
```

On macOS or Linux:

```sh
source .venv/bin/activate
python -m uvicorn backend.src.handlers.lambda_handler:app --reload
```

In a second terminal, install the React frontend dependencies and start the Vite development server:

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open the Vite URL shown in the terminal (usually `http://localhost:5173`). The React frontend requires Node.js and npm.

## API

The FastAPI backend exposes `GET /` as a health check, `GET /auth/callback` for Steam registration, `POST /manager/player-profile` for manager-only player lookup, and `POST /generate_match` for manager-only team generation. Both manager endpoints require the signed-in manager's Supabase bearer token. Match generation accepts a JSON body containing `player_list`; each player must include a numeric `weighted_mmr`, for example:

```json
{
  "player_list": [
    {"username": "Player One", "weighted_mmr": 1200},
    {"username": "Player Two", "weighted_mmr": 1250}
  ]
}
```

The response contains `status: "success"` and `data` with `team_A` and `team_B`.

When a player registers or is added by the manager, the backend uses their
Deadlock ranked rank when available. Otherwise, it marks players with fewer
than 50 lifetime matches as Unranked or averages available rank baselines from
up to 15 casual matches, preferring Valve's lobby average and using the
Statlocker profile rank when a match has no Valve average. The resulting rank
updates the player's rank and MMR fields before they are added to the queue.
