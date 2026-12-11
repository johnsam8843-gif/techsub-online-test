// TechSub Marketing Agent — ONLINE TEST ONLY (free Render + Neon).
// Serves the dashboard replica in public/index.html. No Facebook calls,
// no WordPress calls, no live ads, no email sending, no AI key.
// The database is OPTIONAL in this test: if DATABASE_URL is set (Neon),
// /api/status reports whether a test query works. The connection string
// itself is never logged, never returned, and never written to a file.
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT, 10) || 10000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DB_CONFIGURED = Boolean(process.env.DATABASE_URL);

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

  if (url.pathname === '/health') {
    return sendJson(res, 200, { ok: true, service: 'techsub-online-test', mode: 'test-only' });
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
  if (DB_CONFIGURED && !pg) console.log('Note: pg module not available — database check will report unavailable.');
});
