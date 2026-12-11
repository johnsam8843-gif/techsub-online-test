# techsub-online-test — TEST ONLY

Free Render + Neon test copy of the TechSub Marketing Agent dashboard.

- Front end: `public/index.html` — the dashboard replica (same as the laptop
  copy, banner changed to "ONLINE TEST COPY"). Data entered in the browser
  is stored in that browser's localStorage only.
- Back end: `server.js` — tiny Node server (built-in `http`, no framework).
  Serves the front end, `GET /health`, and `GET /api/status`.
- **Login gate:** the whole dashboard is password-protected. Anyone opening
  the site first sees a login page ("Enter password to continue") and cannot
  see any dashboard content or `/api/status` until logged in. One shared
  password, read ONLY from the `TEST_LOGIN_PASSWORD` environment variable —
  no password is hard-coded and there is no default password. If the env var
  is not set, the login page says the owner still needs to set it in Render
  and nobody can log in. A correct password sets a random HttpOnly session
  cookie (24h, server-side session in memory); a **Log out** button on the
  dashboard clears it. Wrong passwords are compared in constant time and
  rate-limited (max 5 failed attempts per 5 minutes per IP, then a lockout).
  `/health` stays public for Render health checks only. John chooses the
  password himself in the Render dashboard (see SETUP.md) — Muse never
  sees it and it is never written in chat or code.
- Database: Neon Postgres, optional. Connected only via the `DATABASE_URL`
  environment variable. No credential is stored in any file in this folder.
  `GET /api/status` reports only whether the database is reachable — it
  never returns or logs the connection string.
- `pg` is a lazy/optional dependency: the server still starts and serves
  the dashboard if `pg` is missing or `DATABASE_URL` is not set.

## What this test does NOT do

No Facebook API calls. No WordPress API calls. No live ads. No email.
No AI key. No sync with the Muse dashboard (slug `marketing-agent-dashboard`).

## Run locally

```bash
npm install
# The login gate needs a password locally too — use a temporary one
# in this shell only, never in a file:
TEST_LOGIN_PASSWORD=temporary-test-only node server.js
# open http://localhost:10000 — you will see the login page first
# optional: DATABASE_URL=postgresql://... TEST_LOGIN_PASSWORD=temporary-test-only node server.js
# Without TEST_LOGIN_PASSWORD the login page says the owner still
# needs to set it, and nobody can log in.
```

## Deploy free

See `SETUP.md` (plain English, step by step): GitHub repo -> Neon free
project -> Render free Web Service with `DATABASE_URL` set in the dashboard.
Or use the `render.yaml` Blueprint. Expected URL pattern:
`https://techsub-online-test.onrender.com` (exact address is whatever
Render assigns; the name may get a suffix if taken).
