// Sunao web server. Plain Node.js, no npm packages.
// Serves the web app from /public and a small JSON API under /api.

import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filledCount, mergeFields, parseUpdate, parseYesNo, sanitizeFields } from './parser.mjs';
import { extractWithGemini, geminiStatus } from './gemini.mjs';
import { describeRules, evaluate } from './rules.mjs';
import { applyAnswer, followUps, LANGS, phrases, readback, shareText, summarise } from './describe.mjs';
import { dateLabel, Store } from './store.mjs';
import { PATIENT, SAMPLES } from './seed.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 3000);
const MAX_TEXT = 2000;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'microphone=(self), camera=(), geolocation=()',
  'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
};

export const store = new Store(process.env.DATA_DIR || path.join(ROOT, 'data'));

function send(res, status, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'content-type': type, ...SECURITY_HEADERS, ...extra });
  res.end(body);
}

const json = (res, status, obj) => send(res, status, JSON.stringify(obj), undefined, { 'cache-control': 'no-store' });

function readBody(req, limit = 32 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('Request too large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Body is not valid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

const langOf = (l) => (LANGS.includes(l) ? l : 'hi');

function cleanText(t) {
  if (typeof t !== 'string') return '';
  return t.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, MAX_TEXT);
}

// Protects the shared Gemini quota on a public deployment: at most 20 AI calls
// per minute from one address; above that the built-in parser is used.
const aiCalls = new Map();
function allowAI(ip) {
  const now = Date.now();
  const recent = (aiCalls.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 20) return false;
  recent.push(now);
  aiCalls.set(ip, recent);
  return true;
}

const VITALS = ['bpSys', 'bpDia', 'sugar', 'tempF', 'spo2', 'pulse', 'waterGlasses', 'noUrineHours', 'noStoolDays'];

// A correction often starts with "no, ..." ("nahi, poora khaya"). That opening
// "no" answers the read-back; it must not negate the corrected item.
const LEADING_NO = /^\s*(?:nahi|nahin|nai|no|not|wrong|galat|नहीं|नही|नाही|गलत|चूक)[\s,।.!-]*/i;

export async function extract(text, draft, ip = 'local') {
  if (draft) text = text.replace(LEADING_NO, '') || text;
  const ruleFields = parseUpdate(text);
  const fromRules = draft ? mergeFields(draft, ruleFields) : ruleFields;
  const ai = geminiStatus();
  if (!ai.configured) return { fields: fromRules, source: 'rules', note: null };
  if (!allowAI(ip)) return { fields: fromRules, source: 'rules', note: 'AI limit reached for a minute; used the built-in parser.' };
  try {
    const g = await extractWithGemini(text, { draft });
    // Numbers matched by pattern are reliable: keep them if the AI missed one.
    for (const k of VITALS) if (g[k] == null && ruleFields[k] != null) g[k] = ruleFields[k];
    return { fields: draft ? mergeFields(draft, g) : g, source: 'gemini', note: null };
  } catch (err) {
    return { fields: fromRules, source: 'rules', note: `AI unavailable (${err.message}); used the built-in parser.` };
  }
}

function preview(fields, todayUpdates) {
  return {
    fields,
    understood: filledCount(fields) > 0,
    readback: Object.fromEntries(LANGS.map((l) => [l, readback(fields, l)])),
    items: Object.fromEntries(LANGS.map((l) => [l, phrases(fields, l)])),
    followUps: followUps(fields, todayUpdates),
    alerts: evaluate(fields),
  };
}

export function buildState() {
  const today = store.today();
  const latestAlerts = new Map();
  for (const u of today) for (const a of u.alerts) latestAlerts.set(a.code, { ...a, time: u.time });
  const alerts = [...latestAlerts.values()].sort((a, b) => (a.level === b.level ? 0 : a.level === 'red' ? -1 : 1));
  return {
    patient: PATIENT,
    ai: geminiStatus(),
    date: dateLabel(),
    updates: today.map((u) => ({
      id: u.id,
      time: u.time,
      attendant: u.attendant,
      lang: u.lang,
      text: u.text,
      source: u.source,
      alerts: u.alerts,
      lines: Object.fromEntries(LANGS.map((l) => [l, phrases(u.fields, l).join(', ')])),
    })),
    alerts,
    summary: Object.fromEntries(LANGS.map((l) => [l, summarise(today, l)])),
    samples: SAMPLES,
    rules: describeRules(),
  };
}

async function api(req, res, url) {
  const ip = req.socket.remoteAddress || 'unknown';
  const route = `${req.method} ${url.pathname}`;
  switch (route) {
    case 'GET /api/health':
      return json(res, 200, { ok: true, ai: geminiStatus().configured ? 'gemini' : 'rules' });
    case 'GET /api/state':
      return json(res, 200, buildState());
    case 'GET /api/share':
      return json(res, 200, { text: shareText({ patient: PATIENT, updates: store.today(), dateLabel: dateLabel() }) });
    case 'POST /api/parse': {
      const body = await readBody(req);
      const text = cleanText(body.text);
      if (!text) return json(res, 400, { error: 'Nothing was said.' });
      const draft = body.draft ? sanitizeFields(body.draft) : null;
      const { fields, source, note } = await extract(text, draft, ip);
      return json(res, 200, { ...preview(fields, store.today()), source, note, lang: langOf(body.lang) });
    }
    case 'POST /api/answer': {
      const body = await readBody(req);
      const answer = body.answer === 'yes' || body.answer === 'no' ? body.answer : parseYesNo(cleanText(body.text));
      const fields = sanitizeFields(body.fields);
      if (!answer) return json(res, 200, { answer: null, ...preview(fields, store.today()) });
      const next = body.key ? applyAnswer(fields, String(body.key), answer) : fields;
      return json(res, 200, { answer, ...preview(next, store.today()) });
    }
    case 'POST /api/updates': {
      const body = await readBody(req);
      const text = cleanText(body.text);
      const fields = sanitizeFields(body.fields);
      if (!filledCount(fields)) return json(res, 400, { error: 'This update has nothing to save yet.' });
      const source = ['gemini', 'rules', 'sample'].includes(body.source) ? body.source : 'rules';
      const update = await store.add({ text, lang: langOf(body.lang), fields, attendant: PATIENT.attendant, source });
      return json(res, 201, { update, state: buildState() });
    }
    case 'POST /api/reset':
      await store.reset();
      return json(res, 200, buildState());
    default:
      return json(res, 404, { error: 'Not found' });
  }
}

async function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.resolve(PUBLIC, `.${rel}`);
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
  try {
    const body = await readFile(file);
    const ext = path.extname(file);
    const cache = ext === '.html' ? 'no-cache' : 'public, max-age=300';
    return send(res, 200, body, TYPES[ext] || 'application/octet-stream', { 'cache-control': cache });
  } catch {
    return send(res, 404, 'Not found', 'text/plain');
  }
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');
      return await serveStatic(req, res, url);
    } catch (err) {
      const status = err.status || 500;
      if (status === 500) console.error(err);
      return json(res, status, { error: status === 500 ? 'Something went wrong on the server.' : err.message });
    }
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await store.load();
  const server = createServer();
  server.listen(PORT, '0.0.0.0', () => {
    const ai = geminiStatus();
    console.log(`Sunao is running on http://localhost:${PORT}`);
    console.log(ai.configured ? `AI: Gemini (${ai.model})` : 'AI: key not set, using the built-in parser');
  });
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}
