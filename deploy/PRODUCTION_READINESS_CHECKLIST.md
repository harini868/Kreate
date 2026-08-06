# Production Readiness Checklist

## ✅ Verified working

- [x] Docker image builds successfully from `deploy/Dockerfile`
- [x] Container runs and serves the app correctly
- [x] `/api/health` responds correctly through both the internal daemon port and the public proxy port
- [x] Konsole login flow works end-to-end inside the container
- [x] `apiProtocol` correctly persists as `openai` after Konsole login (root-cause bug fixed — a stale-state issue that was silently reverting this value)
- [x] Kreate branding, UI, and full feature set present and working in the containerized build
- [x] OpenCode bundled into the Docker image (`npm install -g opencode-ai`); design generation confirmed working end-to-end inside the container
- [x] Per-user project separation genuinely verified — found and fixed a real bug where `userId` was silently dropped from query results, confirmed via direct database checks that different users correctly cannot see each other's projects
- [x] **Frontend → daemon authentication gap — RESOLVED.** A lightweight auth proxy now runs alongside the daemon in the same container: it's the only publicly-exposed process, and it injects the `OD_API_TOKEN` bearer header on the daemon's behalf. The browser never needs to know the token. Verified: the public port responds correctly with zero client-side authentication.

## ⚠️ Must confirm at deploy time (not code changes — deployment configuration)

- [ ] **Persistent storage / Railway Volume.** Without an attached Volume and `OD_DATA_DIR` set correctly, all data is wiped on every redeploy.
- [ ] **Fresh production `OD_API_TOKEN`.** Do not reuse any token generated during local development/testing.
- [ ] **Confirm Railway maps its public port to `OD_PUBLIC_PORT` (8080), not `OD_PORT` (7456).** Exposing 7456 directly would bypass the auth proxy entirely.

## 📋 Known, deferred (explicitly optional for v1, per product decision)

- [ ] **SQLite → Postgres migration.** Groundwork in progress, not required for v1:
  - ✅ Full schema (all 12 tables), 30 tested query functions — proven correct against a real Postgres instance
  - ⏳ **Routes are NOT yet wired to use this schema.** An earlier attempt to convert 6 core routes (projects, conversations, messages) was reverted after discovering "start a run" (actual design generation) depends on additional tables (e.g. `agent_sessions`) not yet converted — with only some routes on Postgres, foreign-key writes failed across the SQLite/Postgres boundary. All routes are back on SQLite and fully verified working.
  - Full route conversion (including whatever `/api/runs` depends on) remains a properly-scoped future task, not attempted piecemeal.
  - Current state: the app runs entirely on SQLite. `DATABASE_URL` is not read by any active code path — omit it entirely for a v1 deploy.
- [ ] **Per-user template/DESIGN.md storage via a dedicated storage solution.** A broader "saved templates library" feature was explicitly deferred by product decision, pending a shared storage solution being built separately on the gateway side.

## Before every deploy, confirm

- [ ] `OD_API_TOKEN` is set to a fresh, unique value
- [ ] Volume is attached and `OD_DATA_DIR` points to its mount path
- [ ] Railway's public port routes to `OD_PUBLIC_PORT` (8080)
- [ ] `/api/health` returns `200 OK` through the public URL after deploy, with no manual authentication required from the client
- [ ] A fresh (non-logged-in) visit to the app shows the login screen, not a workspace
- [ ] Design generation works end-to-end (confirms OpenCode is functioning inside the deployed container)

## ✅ Final verification (completed)

Full end-to-end test performed on the rebuilt container: fresh login → workspace → project creation → design generation, tested with two different models (auto and claude-opus-5), both successful. Confirmed deployable as v1.
