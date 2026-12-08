# Deadlock Tourney Seeder frontend

The React application for player registration, queue display, and tournament
management.

## Development

Install dependencies and start the Vite development server:

```powershell
npm ci
npm run dev
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `frontend/.env` to
connect the Supabase-backed manager and queue views.
Set `VITE_API_BASE_URL` to the backend origin when using a backend other than
the current AWS Lambda endpoint. These `VITE_` values are included in the
public browser bundle; do not put server secrets in them.

Registration is enabled by default. To disable the registration page, set
`VITE_REGISTRATION_ENABLED=false` in `frontend/.env` and rebuild/restart the
frontend. Also set `REGISTRATION_ENABLED=false` in the backend environment to
reject direct requests to the Steam callback. Set both variables to `true` or
remove both settings to re-enable registration.

## Checks

```powershell
npm run lint
npm run build
```

## Source layout

- `src/assets/` — frontend images
- `src/components/` — shared UI components
- `src/hooks/` — application state hooks
- `src/pages/` — routed pages
- `src/services/` — external service clients
- `src/styles/` — application stylesheets

## Hosting

Deploy this directory as a Vite static site with `npm run build` and `dist` as
the output directory. Both Netlify (`public/_redirects`) and Vercel
(`vercel.json`) SPA fallbacks are included for React Router routes.

The FastAPI backend must be deployed separately. Configure CORS on its Lambda
Function URL to allow the exact frontend origin, `GET` and `POST` methods, and
the `Authorization` and `Content-Type` headers. Steam registration redirects
to `https://deadlock-tourney-seeder.vercel.app` by default. Set the Lambda
`FRONTEND_URL` environment variable to override that destination. Also configure the backend's
`SUPABASE_URL`, `SUPABASE_KEY`, `STATLOCKER_API_KEY`, `MANAGER_USER_ID`, and
`REGISTRATION_ENABLED` as needed. After changing frontend environment
variables on Vercel or Netlify, trigger a new frontend build.
