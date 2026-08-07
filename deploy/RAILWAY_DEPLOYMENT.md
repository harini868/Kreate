# Kreate — Railway Deployment Guide

## Architecture summary

This is a **single-container, single-port deployment**. The daemon (`apps/daemon`) serves the built web app as static files and handles all API/auth logic on one port. There is no separate frontend server — everything runs through the daemon process.

- **Database:** SQLite, embedded as a single file inside the container (`app.sqlite`). Not a separate service.
- **Auth:** Konsole login (handled entirely client-side + via the daemon's `/api/integrations/konsole/*` proxy routes).
- **Storage:** project files, DESIGN.md content, and design systems are stored as plain files on disk inside the container, under a data directory (`OD_DATA_DIR`, defaults to `.od/`).

## Prerequisites

- A Railway project with Docker deployment enabled
- This repo connected to Railway (via GitHub/Bitbucket integration, or manual image push)
- A Railway **Volume** attached to the service (see "Persistent Storage" below — required, not optional)

## Required environment variables

| Variable | Value | Why it's required |
|---|---|---|
| `OD_BIND_HOST` | `0.0.0.0` | Must bind to all interfaces to be reachable outside the container. Already set as a Dockerfile default. |
| `OD_PORT` | `7456` | The single port the app listens on. Already set as a Dockerfile default — map this to Railway's assigned port. |
| `OD_API_TOKEN` | *(generate a strong random secret)* | **Required whenever `OD_BIND_HOST` is not a loopback address.** Without this, the daemon refuses to start. Generate with a secure random generator — do not reuse the token used during local testing. |
| `OD_WEB_PORT` | Same as `OD_PORT` (`7456`, since this is a single-port deployment) | Used for the daemon's own origin validation. Must match the actual port the app is served on. |
| `NODE_ENV` | `production` | Already set as a Dockerfile default. |

## Recommended / situational environment variables

| Variable | Value | When you need it |
|---|---|---|
| `OD_DATA_DIR` | e.g. `/data` | Points the daemon at your persistent Volume's mount path (see below). Defaults to `.od/` inside the container, which is **not** persistent without this. |
| `NODE_OPTIONS` | `--max-old-space-size=192` | Already set as a Dockerfile default; adjust upward if you see out-of-memory crashes under real load. |
| `OD_DISABLE_API_AUTH` | *(do not set in production)* | Only used for local testing before a trusted reverse proxy is in place. **Never enable this in a real deployment** — it disables the API token check entirely. |

## ⚠️ Critical: persistent storage

Docker containers on Railway have **ephemeral** storage by default — anything written to disk is **wiped on every redeploy or restart**, including the SQLite database and all saved projects/DESIGN.md files.

**You must attach a Railway Volume before going live:**
1. In your Railway service settings, add a **Volume**
2. Mount it to a path, e.g. `/data`
3. Set `OD_DATA_DIR=/data` as an environment variable so the daemon writes its database and project files there instead of the container's ephemeral filesystem

Without this step, all user data will be lost on the next deploy.

## Deployment steps

1. Push this repo (with `deploy/Dockerfile`) to your connected Git provider
2. In Railway, create a new service from this repo, pointing at `deploy/Dockerfile`
3. Attach a Volume (see above) and set `OD_DATA_DIR` to its mount path
4. Set the required environment variables listed above (especially `OD_API_TOKEN` — generate a fresh one, don't reuse any development token)
5. Deploy
6. Verify health: `https://<your-railway-url>/api/health` should return `{"ok":true,...}`
7. Open the app in a browser and confirm the Konsole login screen appears (not a workspace — if it skips straight to a workspace on a fresh deploy, something is wrong)

## Known limitations (read before going live)

- **Frontend cannot currently authenticate with `OD_API_TOKEN`.** The browser has no mechanism to send this token on its API calls. In a real deployment (not using `OD_DISABLE_API_AUTH`), this means API calls from the browser will likely fail. **This needs a fix — most likely a reverse proxy or the daemon itself injecting the token server-side** before this is safe to expose publicly. Do not deploy publicly until this is resolved.
- **Design generation may require OpenCode** (a local coding-agent CLI) to be present, even in BYOK/API-key mode — this is not currently bundled into the Docker image. Needs investigation into whether it can/should be added to the container.
- **Database is SQLite, not Postgres.** Fine for a single-instance deployment with a Volume attached, but does not support horizontal scaling (multiple instances) and has no built-in backup/monitoring. A migration to Postgres is a known, deferred, larger piece of future work — not done as part of this deployment.

Add-Content -Path "deploy\RAILWAY_DEPLOYMENT.md" -Value "`n## Critical: OD_ALLOWED_ORIGINS`n`nThe daemon's origin-validation security check only trusts localhost/private-LAN hostnames by default (a leftover from its local/desktop-app origins). **A real public Railway deployment will NOT work without this set:**`n`n`````nOD_ALLOWED_ORIGINS=https://<your-actual-railway-domain>`n`````n`nSet this to your app's real public Railway URL. Without it, login and most API calls will fail with 403 errors, even with every other environment variable configured correctly."