import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let server;
let base;
let dir;

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'sunao-test-'));
  process.env.DATA_DIR = dir;
  delete process.env.GEMINI_API_KEY; // the app must work with no key at all
  const mod = await import('../server/server.mjs');
  await mod.store.load();
  server = mod.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((r) => server.close(r));
  await rm(dir, { recursive: true, force: true });
});

const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('main screen loads without any key', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Sunao/);
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.deepEqual(health, { ok: true, ai: 'rules' });
});

test('parse returns fields, a read-back, follow-ups and alerts', async () => {
  const res = await post('/api/parse', { text: 'आधा खाना खाया, शुगर 50 आया', lang: 'hi' });
  const d = await res.json();
  assert.equal(d.fields.food, 'half');
  assert.equal(d.source, 'rules');
  assert.match(d.readback.hi, /क्या यह सही है/);
  assert.ok(d.followUps.length <= 2);
  assert.equal(d.alerts[0].code, 'sugar-low');
});

test('an answer fills the asked field', async () => {
  const d = await (await post('/api/answer', { fields: { food: 'half' }, key: 'urine', text: 'हाँ' })).json();
  assert.equal(d.answer, 'yes');
  assert.equal(d.fields.urine, 'yes');
});

test('saving an update shows in today\'s state and the share text', async () => {
  const before = await (await fetch(`${base}/api/state`)).json();
  const res = await post('/api/updates', { text: 'gir gayi', lang: 'hi', fields: { fall: true }, source: 'rules' });
  assert.equal(res.status, 201);
  const { state } = await res.json();
  assert.equal(state.updates.length, before.updates.length + 1);
  assert.ok(state.alerts.some((a) => a.code === 'fall'));
  const share = await (await fetch(`${base}/api/share`)).json();
  assert.match(share.text, /She had a fall/);
});

test('a spoken correction starting with "no" changes only the corrected item', async () => {
  const d = await (await post('/api/parse', { text: 'nahi poora khana khaya', lang: 'hi', draft: { food: 'half', waterGlasses: 2 } })).json();
  assert.equal(d.fields.food, 'full');
  assert.equal(d.fields.waterGlasses, 2);
});

test('bad input is refused clearly', async () => {
  assert.equal((await post('/api/updates', { text: 'x', fields: {} })).status, 400);
  assert.equal((await post('/api/parse', { text: '' })).status, 400);
  const bad = await fetch(`${base}/api/parse`, { method: 'POST', body: '{not json' });
  assert.equal(bad.status, 400);
  assert.equal((await fetch(`${base}/../server/server.mjs`)).status, 404);
});

test('transcription is optional: with no key the app says so and carries on', async () => {
  const res = await fetch(`${base}/api/transcribe`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ audio: 'AAAA', mime: 'audio/webm' }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.transcript, null);
});

test('state lists four languages, Bengali included', async () => {
  const s = await (await fetch(`${base}/api/state`)).json();
  assert.deepEqual(s.langs, ['hi', 'mr', 'bn', 'en']);
  assert.ok(s.summary.bn.length > 0);
  assert.ok(s.headline.bn.main);
});
