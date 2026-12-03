// Firstly — tiny zero-dependency server: serves the built app + proxies Claude (key stays server-side)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { searchJobs } from './jobs.js';

const __dir = path.dirname(fileURLToPath(import.meta.url));

// --- minimal .env loader ---
try {
  for (const line of fs.readFileSync(path.join(__dir, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {}

const PORT = process.env.PORT || 3000;
const MODEL = process.env.MODEL || 'claude-sonnet-5-5';
const KEY = process.env.ANTHROPIC_API_KEY;
const CACHE_FILE = path.join(__dir, 'ai-cache.json');
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch {}
const saveCache = () => { try { fs.writeFileSync(CACHE_FILE, JSON.stringify(cache)); } catch {} };

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.woff': 'font/woff' };

function sanitize(t) { // escape raw line breaks/tabs that appear inside JSON strings
  let out = '', inStr = false, esc = false;
  for (const ch of t) {
    if (inStr) {
      if (esc) { out += ch; esc = false; continue; }
      if (ch === '\\') { out += ch; esc = true; continue; }
      if (ch === '"') { inStr = false; out += ch; continue; }
      if (ch === '\n') { out += '\\n'; continue; }
      if (ch === '\r') continue;
      if (ch === '\t') { out += '\\t'; continue; }
      out += ch;
    } else { if (ch === '"') inStr = true; out += ch; }
  }
  return out;
}
function extractJSON(text) {
  const t = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  const body = a >= 0 && b > a ? t.slice(a, b + 1) : t;
  for (const cand of [t, body, sanitize(body)]) { try { return JSON.parse(cand); } catch {} }
  throw new Error('The AI returned something unreadable. Please try again.');
}

const stripMd = (v) => typeof v === 'string' ? v.replace(/\*\*/g, '') : Array.isArray(v) ? v.map(stripMd) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, stripMd(x)])) : v;
const WRAP_KEYS = new Set(['input', 'response', 'result', 'data', 'json', 'answer_object', 'output']);
function unwrap(o) {
  const k = Object.keys(o);
  return k.length === 1 && WRAP_KEYS.has(k[0]) && o[k[0]] && typeof o[k[0]] === 'object' && !Array.isArray(o[k[0]]) ? o[k[0]] : o;
}

async function callOnce({ system, messages, json, max, noTools }) {
  const body = { model: MODEL, max_tokens: json ? Math.max(max || 2000, 3500) : (max || 2000), system, messages };
  if (json && !noTools) {
    // Tool call = the API itself returns valid, already-parsed JSON (no stray-quote / truncation failures).
    body.system = `${system}\n\nDeliver your answer by calling the respond tool. Its input must be the JSON object itself, with exactly the top-level keys described above (never wrapped inside another key). Plain text only inside values: no markdown, no ** symbols. If you ever answer in text instead of calling the tool, output only the JSON object, with single quotes (never double quotes) inside values and no raw line breaks.`;
    body.tools = [{ name: 'respond', description: 'Return the final answer as a JSON object in the requested shape.', input_schema: { type: 'object', additionalProperties: true } }];
  } else if (json) {
    body.system = `${system}\n\nReturn ONLY a single valid JSON object in the requested shape. No markdown fences, no commentary. Inside string values never use double quotes (use single quotes) and never use raw line breaks (write \\n). No ** symbols.`;
  } else {
    body.system = `${system}\n\nWrite in plain text only: no markdown, no ** or # symbols.`;
  }
  const r = await fetch(process.env.ANTHROPIC_URL || 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || `Claude API error (${r.status})`);
  const blocks = data.content || [];
  if (!json) return stripMd(blocks.map((c) => c.text || '').join(''));
  const tu = blocks.find((c) => c.type === 'tool_use');
  if (tu && tu.input && typeof tu.input === 'object' && Object.keys(tu.input).length) return stripMd(unwrap(tu.input));
  return stripMd(extractJSON(blocks.map((c) => c.text || '').join('')));
}

async function callClaude(opts) {
  const run = async (o) => {
    try { return await callOnce(o); }
    catch (e) {
      if (/unreadable/i.test(e.message) && o.json && !o.noTools) { console.log('  unreadable reply, retrying in plain JSON mode'); return await callOnce({ ...o, noTools: true }); }
      if (/unreadable|overloaded|529|500|503|timeout|fetch failed/i.test(e.message)) { console.log('  retrying after:', e.message); return await callOnce(o); }
      throw e;
    }
  };
  try { return await run(opts); }
  catch (e) {
    if (opts.json && !opts.noTools && /tool/i.test(e.message)) { console.log('  tools not accepted, using plain JSON mode:', e.message); return await run({ ...opts, noTools: true }); }
    throw e;
  }
}


// ================= accounts, sessions, per-user data =================
const USERS_FILE = path.join(__dir, 'users.json');
const SESSIONS_FILE = path.join(__dir, 'sessions.json');
const USERDATA_DIR = path.join(__dir, 'userdata');
const SESSION_DAYS = 7;                       // logged out after 7 days without visiting
const SESSION_MS = SESSION_DAYS * 864e5;
fs.mkdirSync(USERDATA_DIR, { recursive: true });

const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJSON = (f, v) => { fs.writeFileSync(f + '.tmp', JSON.stringify(v)); fs.renameSync(f + '.tmp', f); };
let users = readJSON(USERS_FILE, { users: [] });
let sessions = readJSON(SESSIONS_FILE, {});
const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, demo: !!u.demo });
const dataFile = (uid) => path.join(USERDATA_DIR, `${uid.replace(/[^a-z0-9]/gi, '')}.json`);

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
  return out;
}
const cookieHeader = (token) => `firstly_sid=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${token ? SESSION_DAYS * 86400 : 0}`;

function startSession(res, uid) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions[sha(token)] = { uid, created: Date.now(), lastSeen: Date.now() };
  writeJSON(SESSIONS_FILE, sessions);
  res.setHeader('Set-Cookie', cookieHeader(token));
}
function getSession(req, res) {
  const token = parseCookies(req).firstly_sid;
  if (!token) return null;
  const h = sha(token), s = sessions[h];
  if (!s) return null;
  if (Date.now() - s.lastSeen > SESSION_MS) { delete sessions[h]; writeJSON(SESSIONS_FILE, sessions); return null; }
  const u = users.users.find((x) => x.id === s.uid);
  if (!u) return null;
  if (Date.now() - s.lastSeen > 36e5) { s.lastSeen = Date.now(); writeJSON(SESSIONS_FILE, sessions); } // sliding window, throttled writes
  if (res) res.setHeader('Set-Cookie', cookieHeader(token));                                          // refresh the browser cookie too
  return { user: u, hash: h };
}

const fails = new Map(); // simple brute-force guard: 8 failures / 10 min per ip+email
const locked = (k) => { const f = (fails.get(k) || []).filter((t) => Date.now() - t < 6e5); fails.set(k, f); return f.length >= 8; };
const fail = (k) => fails.set(k, [...(fails.get(k) || []), Date.now()]);

const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
function createUser({ email, password, name, demo }) {
  const salt = crypto.randomBytes(16).toString('hex');
  const u = { id: crypto.randomBytes(8).toString('hex'), email, name: name || '', salt, hash: hashPw(password, salt), created: Date.now(), demo: !!demo };
  users.users.push(u); writeJSON(USERS_FILE, users); return u;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', (c) => { b += c; if (b.length > 2e6) reject(new Error('Too large')); });
    req.on('end', () => resolve(b));
    req.on('error', reject);
  });
}

const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/api/status') {
      return send(res, 200, { ok: true, hasKey: !!KEY, model: MODEL, cached: Object.keys(cache).length });
    }

    // ---------- auth ----------
    const ip = req.socket.remoteAddress || '';
    if (req.method === 'GET' && req.url === '/api/me') {
      const ses = getSession(req, res);
      return send(res, 200, ses ? { user: publicUser(ses.user) } : { user: null });
    }
    if (req.method === 'POST' && req.url === '/api/signup') {
      const { email: rawEmail, password, name } = JSON.parse(await readBody(req));
      const email = String(rawEmail || '').trim().toLowerCase();
      if (!emailOk(email)) return send(res, 400, { error: 'Please enter a valid email address.' });
      if (String(password || '').length < 8) return send(res, 400, { error: 'Password must be at least 8 characters.' });
      if (users.users.some((u) => u.email === email)) return send(res, 409, { error: 'An account with that email already exists. Try logging in.' });
      const u = createUser({ email, password, name: String(name || '').trim().slice(0, 80) });
      startSession(res, u.id);
      return send(res, 200, { user: publicUser(u) });
    }
    if (req.method === 'POST' && req.url === '/api/login') {
      const { email: rawEmail, password } = JSON.parse(await readBody(req));
      const email = String(rawEmail || '').trim().toLowerCase();
      const k = ip + '|' + email;
      if (locked(k)) return send(res, 429, { error: 'Too many attempts. Please wait a few minutes and try again.' });
      const u = users.users.find((x) => x.email === email);
      const ok = u && crypto.timingSafeEqual(Buffer.from(hashPw(String(password || ''), u.salt), 'hex'), Buffer.from(u.hash, 'hex'));
      if (!ok) { fail(k); return send(res, 401, { error: 'Incorrect email or password.' }); }
      startSession(res, u.id);
      return send(res, 200, { user: publicUser(u) });
    }
    if (req.method === 'POST' && req.url === '/api/demo') {
      let u = users.users.find((x) => x.demo);
      if (!u) u = createUser({ email: 'demo@firstly.local', password: crypto.randomBytes(18).toString('hex'), name: 'Jane Doe', demo: true });
      startSession(res, u.id);
      return send(res, 200, { user: publicUser(u) });
    }
    if (req.method === 'POST' && req.url === '/api/logout') {
      const token = parseCookies(req).firstly_sid;
      if (token) { delete sessions[sha(token)]; writeJSON(SESSIONS_FILE, sessions); }
      res.setHeader('Set-Cookie', cookieHeader(''));
      return send(res, 200, { ok: true });
    }
    if (req.method === 'POST' && req.url === '/api/account/delete') {
      const ses = getSession(req, res);
      if (!ses) return send(res, 401, { error: 'Please log in.' });
      const uid = ses.user.id;
      users.users = users.users.filter((u) => u.id !== uid); writeJSON(USERS_FILE, users);
      for (const k of Object.keys(sessions)) if (sessions[k].uid === uid) delete sessions[k];
      writeJSON(SESSIONS_FILE, sessions);
      try { fs.unlinkSync(dataFile(uid)); } catch {}
      res.setHeader('Set-Cookie', cookieHeader(''));
      return send(res, 200, { ok: true });
    }
    if (req.url === '/api/data') {
      const ses = getSession(req, res);
      if (!ses) return send(res, 401, { error: 'Please log in.' });
      if (req.method === 'GET') {
        let d = '{}'; try { d = fs.readFileSync(dataFile(ses.user.id), 'utf8'); } catch {}
        res.writeHead(200, { 'content-type': 'application/json' });
        return res.end(d);
      }
      if (req.method === 'PUT') {
        const body = await readBody(req); JSON.parse(body);
        const f = dataFile(ses.user.id); fs.writeFileSync(f + '.tmp', body); fs.renameSync(f + '.tmp', f);
        return send(res, 200, { ok: true });
      }
    }

    if (req.method === 'GET' && req.url.startsWith('/api/jobs')) {
      if (!getSession(req, res)) return send(res, 401, { error: 'Please log in.' });
      const qs = new URL(req.url, 'http://x').searchParams;
      try { return send(res, 200, await searchJobs({ q: qs.get('q'), where: qs.get('where'), entry: qs.get('entry') === '1' })); }
      catch (e) { return send(res, 502, { error: 'Could not reach the job boards. Check your internet and try again.' }); }
    }
    if (req.method === 'POST' && req.url === '/api/ai') {
      if (!getSession(req, res)) return send(res, 401, { error: 'Please log in.' });
      const body = JSON.parse(await readBody(req));
      const { fresh, ...payload } = body;
      const key = crypto.createHash('sha1').update(JSON.stringify(payload)).digest('hex');
      if (!fresh && cache[key]) return send(res, 200, { data: stripMd(cache[key]), cached: true });
      if (!KEY) return send(res, 200, { error: 'No API key found. Add ANTHROPIC_API_KEY to the .env file and restart the server.' });
      try {
        const data = await callClaude(payload);
        cache[key] = data; saveCache();
        return send(res, 200, { data });
      } catch (e) {
        return send(res, 200, { error: e.message });
      }
    }
    // static files
    const dist = path.join(__dir, 'dist');
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    let file = path.join(dist, p);
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    send(res, 500, { error: e.message });
  }
});

server.listen(PORT, () => {
  console.log(`\n  Firstly is running  ->  http://localhost:${PORT}`);
  console.log(KEY ? `  Claude key loaded (${MODEL})\n` : '  !! No ANTHROPIC_API_KEY found. Add it to .env, then restart.\n');
});
