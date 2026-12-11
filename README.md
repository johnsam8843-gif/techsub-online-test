# techsub-online-test — TEST ONLY

Free Render + Neon test copy of the TechSub Marketing Agent dashboard.

- Front end: `public/index.html` — the dashboard replica (same as the laptop
  copy, banner changed to "ONLINE TEST COPY"). Data entered in the browser
  is stored in that browser's localStorage only.
- Back end: `server.js` — tiny Node server (built-in `http`, no framework).
  Serves the front end, `GET /health`, and `GET /api/status`.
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
node server.js
# open http://localhost:10000
# optional: DATABASE_URL=postgresql://... node server.js
```

## Deploy free

See `SETUP.md` (plain English, step by step): GitHub repo -> Neon free
project -> Render free Web Service with `DATABASE_URL` set in the dashboard.
Or use the `render.yaml` Blueprint. Expected URL pattern:
`https://techsub-online-test.onrender.com` (exact address is whatever
Render assigns; the name may get a suffix if taken).
