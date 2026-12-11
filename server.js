// TechSub Marketing Agent — ONLINE TEST ONLY (free Render + Neon).
// Serves the dashboard replica in public/index.html. No Facebook calls,
// no WordPress calls, no live ads, no email sending, no AI key.
// The database is OPTIONAL in this test: if DATABASE_URL is set (Neon),
// /api/status reports whether a test query works. The connection string
// itself is never logged, never returned, and never written to a file.
//
// LOGIN GATE: the whole dashboard is protected by ONE shared password,
// read ONLY from the TEST_LOGIN_PASSWORD environment variable.
// - No password is hard-coded here and there is no default password.
// - If TEST_LOGIN_PASSWORD is not set, nobody can log in: the login page
//   says the owner still needs to set it in Render.
// - On a correct password the server sets a random HttpOnly session cookie
//   (server-side session, 24h expiry). /logout clears it.
// - /health stays public (Render health checks). Everything else — the
//   dashboard, /api/status, any static file — needs a valid session.
// - Login attempts are rate-limited: max 5 failed attempts per 5 minutes
//   per IP, then a short lockout (HTTP 429).
// The owner (John) chooses the password himself in the Render dashboard
// (Environment > TEST_LOGIN_PASSWORD) and never shares it in chat or code.
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT, 10) || 10000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_CONFIGURED = Boolean(process.env.DATABASE_URL);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// The ONLY source of the login password. Never hard-code one, never
// fall back to a default. Empty/unset means login is disabled.
const LOGIN_PASSWORD = process.env.TEST_LOGIN_PASSWORD || '';
const LOGIN_CONFIGURED = LOGIN_PASSWORD.length > 0;

const SESSION_COOKIE = 'techsub_test_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

// Sessions live only in server memory: token -> expiresAt (epoch ms).
// They do not survive a server restart — that is fine for a test app;
// the owner simply logs in again.
const sessions = new Map();

// Failed login attempts per IP: ip -> [epoch ms, ...].
const failedAttempts = new Map();

// pg is an optional, lazy dependency: the app must still start and serve
// the dashboard if pg is not installed or no database is configured.
let pg = null;
try {
  pg = require('pg');
} catch (e) {
  pg = null;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Constant-time comparison: hash both values first so the buffers are
// always the same length, then use timingSafeEqual.
function passwordsMatch(supplied) {
  if (!LOGIN_CONFIGURED) return false;
  const a = crypto.createHash('sha256').update(supplied, 'utf8').digest();
  const b = crypto.createHash('sha256').update(LOGIN_PASSWORD, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function getClientIp(req) {
  // Render sits behind a proxy; trust only the first X-Forwarded-For entry.
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length) return forwarded.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function pruneAttempts(ip, now) {
  const list = (failedAttempts.get(ip) || []).filter((t) => now - t < ATTEMPT_WINDOW_MS);
  if (list.length) failedAttempts.set(ip, list);
  else failedAttempts.delete(ip);
  return list;
}

function isLockedOut(ip, now) {
  return pruneAttempts(ip, now).length >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip, now) {
  const list = pruneAttempts(ip, now);
  list.push(now);
  failedAttempts.set(ip, list);
}

function clearFailedAttempts(ip) {
  failedAttempts.delete(ip);
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie;
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isAuthenticated(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return false;
  const expiresAt = sessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function createSession(res) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  // Secure flag only in production (Render serves HTTPS). Over plain
  // http://localhost the cookie must not be Secure or the browser
  // would never send it back.
  const secure = IS_PRODUCTION ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${secure}`);
}

function clearSession(req, res) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (token) sessions.delete(token);
  const secure = IS_PRODUCTION ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
}

function loginPage({ error, notSet } = {}) {
  const msg = notSet
    ? '<p class="error">Login is not set up yet. The owner still needs to set the password (TEST_LOGIN_PASSWORD) in the Render dashboard — see SETUP.md. Nobody can log in until then.</p>'
    : error
      ? '<p class="error">Wrong password. Please try again.</p>'
      : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TechSub Marketing Agent — Log in</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:Verdana,Geneva,"Segoe UI",Arial,sans-serif;color:#102a6b;background:linear-gradient(160deg,#fff 0%,#e8efff 55%,#ffe9ea 100%);min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
.card{background:#fff;border:3px solid #1450c8;border-radius:22px;padding:32px 26px;max-width:420px;width:100%;text-align:center;box-shadow:0 10px 28px rgba(16,42,107,.14)}
h1{margin:4px 0 4px;font-size:30px;color:#0b2f7a;line-height:1.15}
.tagline{color:#e01f2d;font-weight:700;margin:0 0 20px}
p{line-height:1.55}
label{display:block;text-align:left;font-weight:700;margin:14px 0 6px}
input{width:100%;padding:13px 12px;font:inherit;border:2px solid #1450c8;border-radius:12px}
button{width:100%;margin-top:20px;padding:13px;font:inherit;font-weight:700;color:#fff;background:#e01f2d;border:0;border-radius:12px;cursor:pointer;min-height:48px}
.error{background:#fff5f5;border:2px solid #e01f2d;color:#8f0f1a;border-radius:12px;padding:12px;font-weight:700}
.note{font-size:13px;color:#44507a}
</style>
</head>
<body>
<main class="card">
<h1>TECHSUB MARKETING AGENT</h1>
<p class="tagline">BUILD - Run Ads and Scale</p>
<p><strong>Enter password to continue</strong></p>
${msg}
<form method="post" action="/login">
<label for="password">Password</label>
<input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Log in</button>
</form>
<p class="note">Test copy only. This password is set by the owner in Render — it is not written anywhere in the code.</p>
</main>
</body>
</html>`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 16 * 1024) { // passwords are short; reject oversized bodies
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function checkDb() {
  // Returns only a status word — never the connection string or error text
  // that could contain credentials.
  if (!DB_CONFIGURED) return { configured: false, connected: false, note: 'DATABASE_URL not set — front-end-only test mode.' };
  if (!pg) return { configured: true, connected: false, note: 'pg module not installed — database check unavailable.' };
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 5000 });
  try {
    await client.connect();
    await client.query('SELECT 1');
    let testTable = false;
    try {
      const r = await client.query('SELECT COUNT(*)::int AS n FROM test_products');
      testTable = true;
      return { configured: true, connected: true, testTable: true, testProducts: r.rows[0].n, note: 'Neon connected. test_products table present.' };
    } catch (e) {
      testTable = false;
    }
    return { configured: true, connected: true, testTable, note: 'Neon connected. Run schema.sql in Neon to add the test_products table (optional).' };
  } catch (e) {
    return { configured: true, connected: false, note: 'DATABASE_URL is set but the database could not be reached. Check the connection string in Render (do not paste it in chat).' };
  } finally {
    try { await client.end(); } catch (e) { /* ignore */ }
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // /health stays public: Render needs it for health checks.
  if (url.pathname === '/health') {
    return sendJson(res, 200, { ok: true, service: 'techsub-online-test', mode: 'test-only' });
  }

  // Login page (GET) and login submit (POST) — the only unauthenticated
  // routes besides /health.
  if (url.pathname === '/login') {
    if (req.method === 'GET') {
      if (isAuthenticated(req)) {
        res.writeHead(302, { Location: '/' });
        return res.end();
      }
      const notSet = !LOGIN_CONFIGURED;
      const error = url.searchParams.get('error') === '1';
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(loginPage({ error: !notSet && error, notSet }));
    }
    if (req.method === 'POST') {
      const ip = getClientIp(req);
      const now = Date.now();
      if (isLockedOut(ip, now)) {
        res.writeHead(429, { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '300' });
        return res.end(loginPage({ error: false }).replace(
          '<p><strong>Enter password to continue</strong></p>',
          '<p><strong>Enter password to continue</strong></p><p class="error">Too many wrong attempts. Please wait 5 minutes and try again.</p>',
        ));
      }
      readBody(req).then((body) => {
        if (!LOGIN_CONFIGURED) {
          res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
          return res.end(loginPage({ notSet: true }));
        }
        const params = new URLSearchParams(body);
        const supplied = params.get('password') || '';
        if (passwordsMatch(supplied)) {
          clearFailedAttempts(ip);
          createSession(res);
          res.writeHead(302, { Location: '/' });
          return res.end();
        }
        recordFailedAttempt(ip, now);
        res.writeHead(302, { Location: '/login?error=1' });
        return res.end();
      }).catch(() => {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        return res.end('Bad request');
      });
      return;
    }
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    return res.end('Method not allowed');
  }

  // Logout: clears the server-side session and the cookie.
  if (url.pathname === '/logout' && req.method === 'POST') {
    clearSession(req, res);
    res.writeHead(302, { Location: '/login' });
    return res.end();
  }

  // Everything from here on needs a valid session.
  if (!isAuthenticated(req)) {
    if (url.pathname === '/api/status') {
      return sendJson(res, 401, { ok: false, error: 'login required' });
    }
    res.writeHead(302, { Location: '/login' });
    return res.end();
  }

  if (url.pathname === '/api/status') {
    return checkDb().then((db) => sendJson(res, 200, {
      service: 'techsub-online-test',
      mode: 'test-only',
      liveAds: false,
      facebook: false,
      wordpress: false,
      email: false,
      ai: false,
      db,
    })).catch(() => sendJson(res, 500, { ok: false }));
  }

  // Static files from public/ only — no directory traversal.
  let rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
  if (rel.includes('..')) { res.writeHead(400); return res.end('Bad request'); }
  const file = path.join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(400); return res.end('Bad request'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('TechSub online TEST server listening on port ' + PORT);
  console.log('Mode: test-only. Live ads: off. Facebook: off. WordPress: off. Email: off. AI: off.');
  console.log('DATABASE_URL configured: ' + (DB_CONFIGURED ? 'yes' : 'no') + ' (value never logged)');
  console.log('Login password (TEST_LOGIN_PASSWORD) configured: ' + (LOGIN_CONFIGURED ? 'yes' : 'NO — login disabled until the owner sets it in Render'));
  if (DB_CONFIGURED && !pg) console.log('Note: pg module not available — database check will report unavailable.');
});
