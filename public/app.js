// Sunao web app.
// The attendant speaks; Sunao asks at most two questions, reads the update
// back, she confirms or corrects by voice, it is saved and the family view
// updates. Every step can also be done with buttons.

import { LANG_NAMES, t } from './i18n.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
function icon(name, cls = 'ic sm') {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('class', cls);
  s.setAttribute('aria-hidden', 'true');
  const u = document.createElementNS(NS, 'use');
  u.setAttribute('href', `#i-${name}`);
  s.append(u);
  return s;
}
function button(label, cls, iconName) {
  const b = el('button', cls);
  b.type = 'button';
  if (iconName) b.append(icon(iconName));
  if (label) b.append(el('span', null, label));
  return b;
}

const saved = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};

const LOCALE = { hi: 'hi-IN', mr: 'mr-IN', bn: 'bn-IN', en: 'en-IN' };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const IS_ANDROID = /Android/i.test(navigator.userAgent);
const ROW_ICON = { food: 'food', water: 'water', medicines: 'meds', toilet: 'toilet', sleep: 'sleep', readings: 'vitals' };

const state = {
  lang: saved.get('sunao.lang') || 'hi',
  flang: saved.get('sunao.flang') || 'en',
  voice: saved.get('sunao.voice') !== 'off',
  data: null,
  flow: null,
  listening: null,
  voiceHandler: null,
  micMode: 'speak',
  sampleIdx: {},
};

let session = 0; // goes up whenever a flow is cancelled or restarted
const L = () => state.lang;
const tt = (key, vars) => t(key, state.lang, vars);

// ---------------------------------------------------------------------------
// Server calls, always with a timeout.

async function api(path, body, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Speech in

function listen({ long = true, onInterim, lang = state.lang } = {}) {
  if (!SR) {
    return { promise: Promise.reject(Object.assign(new Error('unsupported'), { code: 'unsupported' })), stop() {} };
  }
  const rec = new SR();
  rec.lang = LOCALE[lang] || 'hi-IN';
  rec.interimResults = true;
  // Chrome on Android repeats results in continuous mode; there it listens to
  // one stretch of speech and stops at the pause.
  rec.continuous = long && !IS_ANDROID;
  rec.maxAlternatives = 1;
  let finalText = '';
  let interim = '';
  let timer;
  let done = false;
  const promise = new Promise((resolve, reject) => {
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      waveOn(false);
      resolve((finalText || interim).trim());
    };
    const arm = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(() => { try { rec.stop(); } catch { /* already stopped */ } }, ms);
    };
    rec.onresult = (e) => {
      finalText = '';
      interim = '';
      for (let i = 0; i < e.results.length; i += 1) {
        const r = e.results[i];
        if (r.isFinal) finalText += `${r[0].transcript} `;
        else interim += r[0].transcript;
      }
      waveBump();
      if (onInterim) onInterim(`${finalText}${interim}`.trim());
      arm(long ? 2600 : 1800); // stops by itself after a pause
    };
    rec.onerror = (e) => {
      if (done) return;
      if (e.error === 'no-speech' || e.error === 'aborted') { finish(); return; }
      done = true;
      clearTimeout(timer);
      waveOn(false);
      reject(Object.assign(new Error(e.error), { code: e.error }));
    };
    rec.onend = finish;
    try {
      rec.start();
      waveOn(true);
      arm(long ? 9000 : 7000);
    } catch (err) {
      done = true;
      waveOn(false);
      reject(Object.assign(err, { code: 'start-failed' }));
    }
  });
  return { promise, stop: () => { try { rec.stop(); } catch { /* already stopped */ } } };
}

function speechErrorKey(err) {
  switch (err && err.code) {
    case 'not-allowed':
    case 'service-not-allowed': return 'micBlocked';
    case 'network': return 'networkErr';
    case 'audio-capture': return 'audioErr';
    case 'language-not-supported': return 'langErr';
    case 'unsupported': return 'noMicSupport';
    default: return 'serverErr';
  }
}

// With a Gemini key on the server (the live site), a long update is also
// recorded, and Gemini writes a careful transcript that replaces the browser's
// live words. Not on Android, where the recogniser and a recorder fight over
// the microphone. Any failure keeps the browser's words.
const CAN_RECORD = !IS_ANDROID && typeof MediaRecorder !== 'undefined'
  && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

function startRecorder() {
  if (!CAN_RECORD || !(state.data && state.data.ai && state.data.ai.configured)) return null;
  const mime = ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
    .find((m) => MediaRecorder.isTypeSupported(m));
  const chunks = [];
  let rec = null;
  let stream = null;
  let stopped = false;
  const ready = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    .then((s) => {
      stream = s;
      if (stopped) return;
      rec = new MediaRecorder(s, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.start();
    })
    .catch(() => null);
  const release = () => { if (stream) stream.getTracks().forEach((t) => t.stop()); };
  return {
    async finish() {
      stopped = true;
      await ready;
      if (!rec) { release(); return null; }
      const ended = new Promise((r) => { rec.onstop = r; });
      if (rec.state !== 'inactive') rec.stop();
      await ended;
      release();
      return new Blob(chunks, { type: (rec.mimeType || mime || 'audio/webm').split(';')[0] });
    },
    cancel() {
      stopped = true;
      ready.then(() => { try { if (rec && rec.state !== 'inactive') rec.stop(); } catch { /* stopped */ } release(); });
    },
  };
}

async function transcribe(blob) {
  if (!blob || blob.size < 3000 || blob.size > 1_100_000) return null;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const { transcript } = await api('/api/transcribe', { audio: btoa(bin), mime: blob.type, lang: L() }, 16000);
  return transcript || null;
}

// Listens and shows her words live in a bubble on her side of the chat.
// Returns the text ('' if nothing was heard or the flow moved on).
async function captureToBubble({ long, my }) {
  const body = herSays('…', true);
  const p = body.querySelector('p');
  const recorder = long ? startRecorder() : null;
  const l = listen({ long, onInterim: (s) => { p.textContent = s; scrollConvo(); } });
  state.listening = l;
  micUI(true);
  setStatus(long ? 'listening' : 'listeningShort');
  let text = '';
  let errKey = null;
  try {
    text = await l.promise;
  } catch (err) {
    errKey = speechErrorKey(err);
  } finally {
    if (state.listening === l) state.listening = null;
    micUI(!!state.listening);
  }
  if (recorder && my === session && errKey !== 'micBlocked') {
    const blob = await recorder.finish();
    if (blob && my === session) {
      setStatus('checkingAI');
      try {
        const better = await transcribe(blob);
        if (better && my === session) {
          text = better;
          errKey = null;
          body.parentElement.classList.add('ai');
        }
      } catch { /* keep the browser's words */ }
    }
  } else if (recorder) {
    recorder.cancel();
  }
  if (my !== session || !text) {
    body.parentElement.remove();
    if (errKey && my === session) {
      setStatus(errKey, true);
      if (errKey === 'micBlocked' || errKey === 'noMicSupport') showNotice(errKey);
    }
    return '';
  }
  p.textContent = text;
  body.parentElement.classList.remove('live');
  if ($('notice').dataset.key === 'micAsk') showNotice(null);
  return text;
}

// ---------------------------------------------------------------------------
// Speech out

let voices = [];
function loadVoices() { if ('speechSynthesis' in window) voices = window.speechSynthesis.getVoices(); }
if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function pickVoice(lang) {
  const norm = (v) => v.lang.toLowerCase().replace('_', '-');
  const want = (LOCALE[lang] || 'hi-IN').toLowerCase();
  return voices.find((v) => norm(v) === want)
    || voices.find((v) => norm(v).startsWith(lang))
    || (lang === 'mr' ? voices.find((v) => norm(v).startsWith('hi')) : null)
    || (lang === 'en' ? voices.find((v) => norm(v).startsWith('en')) : null);
}

// Many computers have no Bengali voice (Chrome on Windows has none). Bengali
// and Devanagari letters line up one to one, so the text is rewritten in
// Devanagari and read by the Hindi voice: it sounds like Bengali spoken with
// a Hindi accent, which a Bengali listener follows, instead of silence.
function bnToDeva(text) {
  const s = String(text).replace(/\u09DF/g, '\u09AF\u09BC').replace(/\u09DC/g, '\u09A1\u09BC').replace(/\u09DD/g, '\u09A2\u09BC');
  let out = '';
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    if (c < 0x0981 || c > 0x09FF) { out += s[i]; continue; }
    if (c === 0x09AF) { // য: "j" on its own, "y" as য় or after ্
      if (s.charCodeAt(i + 1) === 0x09BC) { out += 'य'; i += 1; } else out += s.charCodeAt(i - 1) === 0x09CD ? 'य' : 'ज';
    } else if (c === 0x09CE) out += 'त्';
    else if (c === 0x09F0) out += 'र';
    else if (c === 0x09F1) out += 'व';
    else if (c === 0x09D7 || c > 0x09EF) out += '';
    else out += String.fromCharCode(c - 0x80);
  }
  return out;
}

let bnNoted = false;
function voiceFor(lang, text) {
  const v = pickVoice(lang);
  if (v || lang !== 'bn') return { v, text };
  const hi = pickVoice('hi');
  if (!hi) return { v: null, text };
  if (!bnNoted) { bnNoted = true; toast(t('bnVoiceNote', 'bn'), 6000); }
  return { v: hi, text: bnToDeva(text) };
}

function speak(text, lang = state.lang) {
  return new Promise((resolve) => {
    if (!state.voice || !('speechSynthesis' in window) || !text) { resolve(); return; }
    const chosen = voiceFor(lang, text.replace(/[✓✗○◷·]/g, ' '));
    const u = new SpeechSynthesisUtterance(chosen.text);
    const v = chosen.v;
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = LOCALE[lang]; }
    u.rate = lang === 'en' ? 1 : 0.95;
    let finished = false;
    const done = () => { if (!finished) { finished = true; speakingUI(false); resolve(); } };
    u.onend = done;
    u.onerror = done;
    setTimeout(done, Math.min(45000, 2500 + text.length * 95)); // never wait forever
    window.speechSynthesis.cancel();
    speakingUI(true);
    window.speechSynthesis.speak(u);
  });
}
function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  speakingUI(false);
}
function speakingUI(on) { document.body.classList.toggle('speaking', on); }

// ---------------------------------------------------------------------------
// Small UI helpers

const show = (n) => { n.hidden = false; };
const hide = (n) => { n.hidden = true; };

function setStatus(key, isError = false, vars = {}) {
  const s = $('micStatus');
  s.textContent = key ? tt(key, vars) : '';
  s.classList.toggle('error', isError);
}

function waveOn(on) { for (const w of [$('wave'), $('wave2')]) w.classList.toggle('on', on); }
function waveBump() {
  for (const w of [$('wave'), $('wave2')]) {
    w.classList.add('loud');
    clearTimeout(w.bumpTimer);
    w.bumpTimer = setTimeout(() => w.classList.remove('loud'), 380);
  }
}

const MODE_LABEL = { speak: 'speak', answer: 'answer', confirm: 'yesOrChange' };
function micMode(mode) {
  state.micMode = mode;
  $('micBtn').dataset.mode = mode;
  if (!state.listening) $('micLabel').textContent = tt(MODE_LABEL[mode] || 'speak');
}

function micUI(listening) {
  const b = $('micBtn');
  b.classList.toggle('listening', listening);
  b.setAttribute('aria-pressed', String(listening));
  if (listening) $('micLabel').textContent = tt('stop');
  else micMode(state.micMode);
}

function setStep(n) {
  for (const li of document.querySelectorAll('#steps li')) {
    const s = Number(li.dataset.step);
    li.classList.toggle('active', s === n);
    li.classList.toggle('done', n > 0 && s < n);
  }
}

let toastTimer;
function toast(text, ms = 2600) {
  const n = $('toast');
  n.textContent = text;
  show(n);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hide(n), ms);
}

function showNotice(key) {
  const n = $('notice');
  if (!key) { hide(n); n.dataset.key = ''; return; }
  n.textContent = tt(key);
  n.dataset.key = key;
  show(n);
}

// ---------------------------------------------------------------------------
// Conversation

function scrollConvo() {
  const c = $('convo');
  c.scrollTop = c.scrollHeight;
}

function bubble(who) {
  const b = el('div', `bubble ${who}`);
  if (who === 'sunao') {
    const a = el('img', 'bubble-avatar');
    a.src = 'icon.svg';
    a.alt = '';
    b.append(a);
  }
  const body = el('div', 'bubble-body');
  b.append(body);
  $('convo').append(b);
  scrollConvo();
  return body;
}

function sunaoSays(text, extraClass) {
  const body = bubble('sunao');
  if (extraClass) body.parentElement.classList.add(extraClass);
  if (text) body.append(el('p', null, text));
  return body;
}

function herSays(text, live = false) {
  const body = bubble('her');
  body.append(el('p', null, text));
  if (live) body.parentElement.classList.add('live');
  return body;
}

function typing() {
  const body = bubble('sunao');
  const dots = el('span', 'dots');
  dots.append(el('i'), el('i'), el('i'));
  body.append(dots);
  return body.parentElement;
}

function resetConvo() {
  $('convo').replaceChildren();
  const d = state.data;
  if (d) sunaoSays(tt('hello', { name: d.patient.attendant, elder: d.patient.name }), 'greeting');
}

function cancelFlow() {
  session += 1;
  if (state.listening) state.listening.stop();
  state.listening = null;
  state.voiceHandler = null;
  stopSpeaking();
  state.flow = null;
  hide($('typeForm'));
  $('typeForm').onsubmit = null;
  micUI(false);
  micMode('speak');
  for (const b of document.querySelectorAll('#convo button')) b.disabled = true;
}

// ---------------------------------------------------------------------------
// Alerts and chips (shared by the chat and the family view)

function waText(a, lang) {
  const d = state.data;
  const x = a.text[lang] || a.text.en;
  return [
    `${a.level === 'red' ? '🔴' : '🟠'} Sunao · ${d.patient.name}${a.time ? ` · ${a.time}` : ''}`,
    x.title,
    x.action,
    `— ${d.patient.attendant}`,
  ].join('\n');
}

function alertList(alerts, lang, { withActions = false, showTime = false } = {}) {
  const wrap = el('div', 'alerts');
  for (const a of alerts) {
    const x = a.text[lang] || a.text.en;
    const box = el('div', `alert ${a.level}`);
    const head = el('div', 'alert-head');
    head.append(icon('alert'), el('span', 'alert-level', t(a.level === 'red' ? 'redLabel' : 'amberLabel', lang)));
    if (showTime && a.time) head.append(el('span', 'alert-time', a.time));
    box.append(head, el('strong', 'alert-title', x.title), el('p', 'alert-action', x.action));
    if (withActions) {
      const row = el('div', 'row');
      if (a.level === 'red') {
        const c108 = el('a', 'btn danger small');
        c108.href = 'tel:108';
        c108.append(icon('phone'), el('span', null, t('call108', lang)));
        row.append(c108);
      }
      // The family reads English by default; the message carries both.
      const wa = el('a', 'btn whatsapp small');
      const msg = lang === 'en' ? waText(a, 'en') : `${waText(a, lang)}\n\n${waText(a, 'en')}`;
      wa.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
      wa.target = '_blank';
      wa.rel = 'noopener';
      wa.append(icon('whatsapp'), el('span', null, t('waAlert', lang)));
      row.append(wa);
      box.append(row);
    }
    wrap.append(box);
  }
  return wrap;
}

function chipList(items, cls = 'chips') {
  const ul = el('ul', cls);
  for (const it of items) {
    const li = el('li', `chip c-${it.key}`);
    li.append(icon(it.key), el('span', null, it.text));
    ul.append(li);
  }
  return ul;
}

// ---------------------------------------------------------------------------
// The core flow

async function onMic() {
  if (state.listening) { state.listening.stop(); return; } // second tap = done talking
  stopSpeaking();
  if (state.voiceHandler) { state.voiceHandler(); return; } // answering a question or the read-back
  await startUpdate();
}

async function startUpdate() {
  cancelFlow();
  if (!SR) { showNotice('noMicSupport'); return; }
  const my = session;
  resetConvo();
  setStep(1);
  const text = await captureToBubble({ long: true, my });
  if (my !== session) return;
  if (!text) {
    if (!$('micStatus').classList.contains('error')) setStatus('noSpeech', true);
    setStep(0);
    return;
  }
  await runUpdate(text, 'voice', my, true);
}

// "Sunao" means "tell me": saying it (or summary, सारांश, ऐकवा, শোনাও) reads the day out.
const SUMMARY_WORDS = /(सारांश|summary|सुनाओ|सुनाइए|सुनाइये|ऐकवा|ऐकव|সারাংশ|শোনাও|sunao)/i;
const isSummaryCommand = (text) => SUMMARY_WORDS.test(text) && text.trim().split(/\s+/).length <= 5;

async function runUpdate(text, how, my, alreadyShown = false) {
  try {
    if (!alreadyShown) herSays(text);
    if (isSummaryCommand(text)) { await playSummary(my); return; }
    setStep(2);
    const dots = typing();
    setStatus('understanding');
    let preview = await api('/api/parse', { text, lang: L() });
    dots.remove();
    if (my !== session) return;
    if (!preview.understood) {
      sunaoSays(preview.readback[L()] || tt('notUnderstoodShort'));
      setStatus('notUnderstoodShort', true);
      setStep(0);
      await speak(preview.readback[L()]);
      return;
    }
    state.flow = { text, how, fields: preview.fields, source: how === 'sample' ? 'sample' : preview.source, note: preview.note };

    // At most two spoken follow-up questions, only for safety-critical gaps.
    const asked = new Set();
    while (asked.size < 2) {
      const q = (preview.followUps || []).find((x) => !asked.has(x.key));
      if (!q) break;
      asked.add(q.key);
      const answered = await askQuestion(q, my);
      if (my !== session) return;
      if (answered) {
        preview = answered;
        state.flow.fields = answered.fields;
        if (answered.source === 'gemini') state.flow.source = 'gemini';
      }
    }
    await confirmLoop(preview, my);
  } catch (err) {
    if (my !== session) return;
    console.error(err);
    for (const d of document.querySelectorAll('#convo .dots')) d.closest('.bubble').remove();
    sunaoSays(tt('serverErr'));
    setStatus('serverErr', true);
  }
}

function askQuestion(q, my) {
  return new Promise((resolve) => {
    const body = sunaoSays(q.text[L()], 'question');
    const row = el('div', 'quick');
    const yes = button(tt('yes'), 'btn yes', 'check');
    const no = button(tt('no'), 'btn no');
    row.append(yes, no);
    body.append(row);
    scrollConvo();
    let settled = false;
    const finish = async (payload, shown) => {
      if (settled) return;
      settled = true;
      state.voiceHandler = null;
      stopSpeaking();
      if (state.listening) state.listening.stop();
      yes.disabled = true;
      no.disabled = true;
      if (shown) herSays(shown);
      try {
        const res = await api('/api/answer', { fields: state.flow.fields, key: q.key, ...payload });
        if (res.answer) { resolve(res); return; }
        // Not a plain yes/no ("she went twice after lunch"): read it as more detail.
        if (payload.text) {
          const more = await api('/api/parse', { text: payload.text, lang: L(), draft: state.flow.fields });
          state.flow.text = `${state.flow.text} — ${payload.text}`;
          resolve(more);
          return;
        }
        resolve(null);
      } catch {
        resolve(null);
      }
    };
    yes.onclick = () => finish({ answer: 'yes' }, tt('yes'));
    no.onclick = () => finish({ answer: 'no' }, tt('no'));
    const listenAnswer = async () => {
      if (settled || !SR) return;
      const said = await captureToBubble({ long: false, my });
      if (settled || my !== session) return;
      if (said) finish({ text: said });
      else setStatus('tapToAnswer');
    };
    state.voiceHandler = listenAnswer;
    micMode('answer');
    (async () => {
      await speak(q.text[L()]);
      if (settled || my !== session || state.listening) return;
      if (state.flow.how === 'voice' && SR) listenAnswer();
      else setStatus('tapToAnswer');
    })();
  });
}

function renderCard(preview) {
  const body = sunaoSays(null, 'card');
  const kick = el('div', 'card-kicker');
  const again = button('', 'icon-btn tiny', 'speaker');
  again.title = 'Hear again';
  again.setAttribute('aria-label', 'Hear again');
  again.onclick = () => speak(preview.readback[L()]);
  kick.append(el('span', null, tt('understood')), again);
  body.append(kick, chipList(preview.items[L()] || []));
  if (preview.alerts.length) body.append(alertList(preview.alerts, L()));
  body.append(el('p', 'readback', preview.readback[L()]));
  const via = state.flow.source === 'gemini' ? tt('viaGemini') : tt('viaRules');
  body.append(el('p', 'source-note', state.flow.note ? `${via} · ${state.flow.note}` : via));
  const row = el('div', 'row');
  const confirm = button(tt('confirm'), 'btn primary', 'check');
  const change = button(tt('correct'), 'btn', 'edit');
  const cancel = button(tt('cancel'), 'link-btn small');
  row.append(confirm, change, cancel);
  body.append(row);
  scrollConvo();
  return { confirm, change, cancel, again };
}

// Buttons work at once, even while the read-back is still being spoken;
// listening starts by itself when the read-back ends.
function waitConfirm(card, my, spoken) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (d) => {
      if (settled) return;
      settled = true;
      state.voiceHandler = null;
      stopSpeaking();
      if (state.listening) state.listening.stop();
      for (const b of [card.confirm, card.change, card.cancel]) b.disabled = true;
      resolve(d);
    };
    card.confirm.onclick = () => finish({ type: 'yes' });
    card.change.onclick = () => finish({ type: 'correction', text: '' });
    card.cancel.onclick = () => finish({ type: 'cancel' });
    const listenConfirm = async () => {
      if (settled || !SR) return;
      const said = await captureToBubble({ long: false, my });
      if (settled || my !== session) return;
      if (!said) { setStatus('tapToConfirm'); return; }
      try {
        const { answer } = await api('/api/answer', { fields: state.flow.fields, text: said });
        const words = said.split(/\s+/).filter(Boolean).length;
        if (answer === 'yes' && words <= 4) finish({ type: 'yes' });
        else if (answer === 'no' && words <= 2) finish({ type: 'correction', text: '' });
        else finish({ type: 'correction', text: said });
      } catch {
        setStatus('serverErr', true);
      }
    };
    state.voiceHandler = listenConfirm;
    micMode('confirm');
    spoken.then(() => {
      if (settled || my !== session || state.listening) return;
      if (state.flow.how === 'voice' && SR) listenConfirm();
      else setStatus('tapToConfirm');
    });
  });
}

async function confirmLoop(preview, my) {
  for (;;) { // until she saves or cancels
    const card = renderCard(preview);
    setStep(2);
    setStatus(null);
    const d = await waitConfirm(card, my, speak(preview.readback[L()]));
    card.again.disabled = true;
    if (my !== session) return;
    if (d.type === 'yes') { await save(my); return; }
    if (d.type === 'cancel') {
      cancelFlow();
      sunaoSays(tt('cancelled'));
      setStep(0);
      setStatus('tapToSpeak');
      return;
    }
    let text = d.text;
    if (!text) {
      sunaoSays(tt('sayCorrection'));
      if (SR && state.flow.how === 'voice') {
        await speak(tt('sayCorrection'));
        if (my !== session) return;
        text = await captureToBubble({ long: true, my });
      } else {
        text = await typedInput('typeCorrection');
        if (text && my === session) herSays(text);
      }
    }
    if (my !== session) return;
    if (!text) { setStatus('tapToConfirm'); continue; }
    const dots = typing();
    setStatus('understanding');
    const before = JSON.stringify(state.flow.fields);
    const next = await api('/api/parse', { text, lang: L(), draft: state.flow.fields });
    dots.remove();
    if (my !== session) return;
    if (JSON.stringify(next.fields) === before) {
      // Nothing changed ("save it" in words Sunao did not know): keep the
      // record and its words as they were, and say how to save.
      sunaoSays(tt('noChange'));
      await speak(tt('noChange'));
      if (my !== session) return;
      continue;
    }
    preview = next;
    state.flow.fields = preview.fields;
    state.flow.text = `${state.flow.text} — ${text}`;
    if (preview.source === 'gemini' && state.flow.source !== 'sample') state.flow.source = 'gemini';
  }
}

async function save(my) {
  setStatus('saving');
  const res = await api('/api/updates', {
    text: state.flow.text, lang: L(), fields: state.flow.fields, source: state.flow.source,
  });
  if (my !== session) return;
  state.data = res.state;
  state.flow = null;
  micMode('speak');
  setStep(3);
  const body = sunaoSays(tt('saved'), 'success');
  const alerts = res.update.alerts.map((a) => ({ ...a, time: res.update.time }));
  if (alerts.length) body.append(alertList(alerts, L(), { withActions: true }));
  scrollConvo();
  renderCarer();
  renderFamily();
  setStatus('tapToSpeak');
  const spoken = [tt('savedSpoken')];
  for (const a of alerts) {
    const x = a.text[L()] || a.text.en;
    spoken.push(`${tt(a.level === 'red' ? 'urgent' : 'note')} ${x.title}. ${x.action}`);
  }
  await speak(spoken.join(' '));
}

// Reads the whole day aloud: for the next shift, or for her own check.
async function playSummary(myIn) {
  let my = myIn;
  if (my == null) {
    cancelFlow();
    my = session;
    resetConvo();
  }
  try { state.data = await api('/api/state'); } catch { /* use what we have */ }
  if (my !== session) return;
  const d = state.data;
  const body = sunaoSays(null, 'card');
  const head = d.headline[L()] || d.headline.en;
  body.append(el('div', 'card-kicker', `${tt('summaryBtn')} · ${d.date}`), el('p', `summary-head ${head.level}`, head.main));
  const ul = el('ul', 'summary-rows');
  for (const r of d.summary[L()] || d.summary.en) {
    const li = el('li', r.ok ? '' : 'missing');
    li.append(icon(ROW_ICON[r.key] || 'check'), el('strong', null, r.label), el('span', null, r.value));
    ul.append(li);
  }
  body.append(ul);
  if (d.alerts.length) body.append(alertList(d.alerts, L(), { showTime: true }));
  // Show the start of the summary, not its end.
  const c = $('convo');
  c.scrollTop += body.parentElement.getBoundingClientRect().top - c.getBoundingClientRect().top - 8;
  setStatus(null);
  setStep(0);
  await speak(d.spoken[L()] || d.spoken.en);
  if (my === session) setStatus('tapToSpeak');
}

// ---------------------------------------------------------------------------
// Typing instead of speaking

function typedInput(placeholderKey) {
  return new Promise((resolve) => {
    const form = $('typeForm');
    const input = $('typeInput');
    input.placeholder = tt(placeholderKey);
    input.value = '';
    show(form);
    input.focus();
    form.onsubmit = (e) => {
      e.preventDefault();
      form.onsubmit = null;
      hide(form);
      resolve(input.value.trim());
    };
  });
}

function typeText(text, my, target) {
  return new Promise((resolve) => {
    let i = 0;
    const step = () => {
      if (my !== session) { resolve(false); return; }
      i = Math.min(text.length, i + 3);
      target.textContent = text.slice(0, i);
      scrollConvo();
      if (i < text.length) setTimeout(step, 16); else resolve(true);
    };
    step();
  });
}

async function onSample() {
  cancelFlow();
  const list = (state.data && state.data.samples[L()]) || [];
  if (!list.length) return;
  const idx = state.sampleIdx[L()] || 0;
  state.sampleIdx[L()] = idx + 1;
  const text = list[idx % list.length];
  const my = session;
  resetConvo();
  setStep(1);
  const body = herSays('', true);
  const ok = await typeText(text, my, body.querySelector('p'));
  body.parentElement.classList.remove('live');
  if (ok) await runUpdate(text, 'sample', my, true);
}

// ---------------------------------------------------------------------------
// Rendering

function langList() { return (state.data && state.data.langs) || ['hi', 'mr', 'en']; }

function renderLangSwitches() {
  const langs = langList();
  const make = (id, attr, current) => {
    $(id).replaceChildren(...langs.map((l) => {
      const b = el('button', l === current ? 'active' : '', LANG_NAMES[l] || l);
      b.type = 'button';
      b.lang = l;
      b.dataset[attr] = l;
      b.setAttribute('aria-pressed', String(l === current));
      return b;
    }));
  };
  make('langSwitch', 'lang', state.lang);
  make('flangSwitch', 'flang', state.flang);
}

function applyI18n() {
  const langs = langList();
  if (!langs.includes(state.lang)) state.lang = 'hi';
  if (!langs.includes(state.flang)) state.flang = 'en';
  document.documentElement.lang = state.lang;
  for (const n of document.querySelectorAll('[data-i18n]')) {
    const lang = n.dataset.scope === 'family' ? state.flang : state.lang;
    n.textContent = t(n.dataset.i18n, lang);
  }
  renderLangSwitches();
  micUI(!!state.listening);
  $('voiceToggle').classList.toggle('off', !state.voice);
  $('voiceToggle').setAttribute('aria-pressed', String(state.voice));
  $('askInput').placeholder = t('askPlaceholder', state.flang);
  const n = $('notice');
  if (!n.hidden && n.dataset.key) n.textContent = tt(n.dataset.key);
}

function timelineItem(u, lang, { withWords }) {
  const li = el('li', 'tl-item');
  const top = el('div', 'tl-top');
  top.append(el('span', 'tl-time', u.time));
  for (const a of u.alerts) top.append(el('span', `dot ${a.level}`, (a.text[lang] || a.text.en).title));
  if (u.source === 'demo') top.append(el('span', 'tag', t('demoTag', lang)));
  if (u.source === 'sample') top.append(el('span', 'tag', t('sampleTag', lang)));
  li.append(top, el('p', 'tl-line', u.lines[lang] || u.lines.en || '—'));
  if (withWords && u.text) {
    const d = el('details', 'words');
    d.append(el('summary', null, `${t('herWords', lang)} · ${u.attendant || ''} · ${LANG_NAMES[u.lang] || ''}`), el('p', null, `“${u.text}”`));
    li.append(d);
  }
  return li;
}

function renderCarer() {
  const d = state.data;
  if (!d) return;
  const p = d.patient;
  $('patientName').textContent = `${p.name} · ${p.age}`;
  $('patientAbout').textContent = p.about[L()] || p.about.en;
  $('medList').replaceChildren(...p.medicines.map((m) => el('li', null, `${m.name} — ${m.when[L()] || m.when.en}`)));
  $('myRecordTitle').textContent = tt('myRecord', { name: p.attendant, n: d.updates.length });
  const list = $('carerTimeline');
  list.replaceChildren(...[...d.updates].reverse().map((u) => timelineItem(u, L(), { withWords: false })));
  if (!d.updates.length) list.append(el('li', 'muted', tt('noUpdates')));
}

function svgEl(tag, attrs) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

function sparkline(points, { warnAbove = null, bars = false } = {}) {
  const W = 160;
  const H = 48;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spark', role: 'img' });
  const vals = points.map((p) => p.v).filter((v) => v != null);
  if (!vals.length) return svg;
  let min = bars ? 0 : Math.min(...vals);
  let max = Math.max(...vals);
  if (warnAbove != null) { max = Math.max(max, warnAbove + 10); min = Math.min(min, warnAbove - 60); }
  if (max === min) { max += 1; min -= 1; }
  const step = (W - 16) / Math.max(1, points.length - 1);
  const x = (i) => 8 + i * step;
  const y = (v) => H - 6 - ((v - min) * (H - 14)) / (max - min);
  if (warnAbove != null) svg.append(svgEl('line', { x1: 0, x2: W, y1: y(warnAbove), y2: y(warnAbove), class: 'spark-warn' }));
  const last = points.length - 1;
  if (bars) {
    points.forEach((p, i) => {
      if (p.v == null) return;
      const r = svgEl('rect', { x: x(i) - 6, y: y(p.v), width: 12, height: Math.max(1, H - 6 - y(p.v)), rx: 2, class: i === last ? 'spark-bar last' : 'spark-bar' });
      const tl = svgEl('title', {});
      tl.textContent = `${p.label}: ${p.v}`;
      r.append(tl);
      svg.append(r);
    });
    return svg;
  }
  const pts = points.map((p, i) => (p.v == null ? null : `${x(i)},${y(p.v)}`)).filter(Boolean).join(' ');
  svg.append(svgEl('polyline', { points: pts, class: 'spark-line' }));
  points.forEach((p, i) => {
    if (p.v == null) return;
    const high = warnAbove != null && p.v >= warnAbove;
    const c = svgEl('circle', { cx: x(i), cy: y(p.v), r: i === last ? 3.8 : 2.4, class: `${i === last ? 'spark-last' : 'spark-dot'}${high ? ' high' : ''}` });
    const tl = svgEl('title', {});
    tl.textContent = `${p.label}: ${p.v}`;
    c.append(tl);
    svg.append(c);
  });
  return svg;
}

function renderTrends(lang) {
  const d = state.data;
  const box = $('trends');
  box.replaceChildren();
  if (!d.trends || !d.trends.length) return;
  const series = [
    { label: 'tSugar', key: 'sugar', warn: 300, ic: 'vitals' },
    { label: 'tBp', key: 'bpSys', warn: 180, ic: 'vitals' },
    { label: 'tWater', key: 'water', warn: null, ic: 'water', bars: true },
  ];
  for (const s of series) {
    const pts = d.trends.map((x) => ({ label: x.label, v: x[s.key] }));
    const lastVal = [...pts].reverse().find((p) => p.v != null);
    const card = el('div', 'trend');
    const head = el('div', 'trend-head');
    head.append(icon(s.ic), el('span', null, t(s.label, lang)), el('strong', null, lastVal ? String(lastVal.v) : '—'));
    const days = el('div', 'trend-days');
    days.append(el('span', null, pts[0].label), el('span', null, pts[pts.length - 1].label));
    card.append(head, sparkline(pts, { warnAbove: s.warn, bars: s.bars }), days);
    box.append(card);
  }
}

async function renderFamily() {
  const d = state.data;
  if (!d) return;
  const lang = state.flang;
  $('familyTitle').textContent = t('familyTitle', lang, { name: d.patient.name, date: d.date });

  const h = d.headline[lang] || d.headline.en;
  const head = $('headline');
  head.className = `headline ${h.level}`;
  const words = el('div', 'headline-words');
  words.append(el('strong', null, h.main), el('span', null, h.sub));
  head.replaceChildren(icon(h.level === 'ok' ? 'check' : 'alert', 'ic'), words);

  const fa = $('familyAlerts');
  fa.replaceChildren();
  if (d.alerts.length) fa.append(alertList(d.alerts, lang, { withActions: true, showTime: true }));

  const br = d.bridge;
  if (br) {
    $('bridgeTime').textContent = br.time;
    $('bridgeSaidLabel').textContent = t('sheSaid', lang, { lang: LANG_NAMES[br.lang] || br.lang });
    $('bridgeText').textContent = `“${br.text}”`;
    $('bridgeReadLabel').textContent = `${t('youRead', lang)} · ${LANG_NAMES[lang]}`;
    $('bridgeList').replaceChildren(...chipList(br.lines[lang] || br.lines.en, 'bridge-list').children);
    show($('bridge'));
  } else hide($('bridge'));

  const glance = $('glance');
  glance.replaceChildren();
  for (const row of d.summary[lang] || d.summary.en) {
    const wrap = el('div', `glance-row${row.ok ? '' : ' missing'}`);
    const dt = el('dt');
    dt.append(icon(ROW_ICON[row.key] || 'check'), el('span', null, row.label));
    wrap.append(dt, el('dd', null, row.value));
    glance.append(wrap);
  }

  renderTrends(lang);

  $('familyTimeline').replaceChildren(...[...d.updates].reverse().map((u) => timelineItem(u, lang, { withWords: true })));
  $('rulesList').replaceChildren(...d.rules.map((r) => {
    const li = el('li');
    li.append(el('span', `dot ${r.level}`, r.level === 'red' ? 'Call now' : 'Today'), document.createTextNode(` ${r.trigger} → ${r.action}`));
    return li;
  }));
  $('aiChip').textContent = d.ai.configured
    ? `AI: Gemini (${d.ai.model}) · speech + understanding`
    : 'AI: built-in parser (no key set)';
  try {
    const { text } = await api('/api/share');
    $('shareBtn').href = `https://wa.me/?text=${encodeURIComponent(text)}`;
    $('copyBtn').dataset.text = text;
  } catch { /* keep the last good text */ }
}

function renderAll() {
  applyI18n();
  renderCarer();
  renderFamily();
}

async function refresh() {
  try {
    state.data = await api('/api/state');
    renderAll();
    if (!state.flow && !$('convo').children.length) resetConvo();
  } catch {
    setStatus('serverErr', true);
  }
}

// ---------------------------------------------------------------------------
// Family questions ("Did she eat lunch?")

async function ask(q) {
  const box = $('askAnswer');
  if (!q) return;
  box.textContent = '…';
  show(box);
  try {
    const { answer } = await api('/api/ask', { q, lang: state.flang });
    box.textContent = answer;
    await speak(answer, state.flang);
  } catch {
    box.textContent = t('serverErr', state.flang);
  }
}

// ---------------------------------------------------------------------------
// Wiring

function switchView(view) {
  document.body.dataset.view = view;
  for (const x of document.querySelectorAll('.tab')) x.classList.toggle('active', x.dataset.view === view);
}

function init() {
  $('micBtn').addEventListener('click', onMic);
  $('sampleBtn').addEventListener('click', onSample);
  $('summaryBtn').addEventListener('click', () => playSummary(null));
  $('typeBtn').addEventListener('click', async () => {
    cancelFlow();
    const my = session;
    resetConvo();
    const text = await typedInput('typeInstead');
    if (text && my === session) await runUpdate(text, 'typed', my);
  });
  $('langSwitch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    cancelFlow();
    state.lang = b.dataset.lang;
    saved.set('sunao.lang', state.lang);
    $('micStatus').classList.remove('error');
    setStep(0);
    applyI18n();
    renderCarer();
    resetConvo();
    setStatus('tapToSpeak');
  });
  $('flangSwitch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-flang]');
    if (!b) return;
    state.flang = b.dataset.flang;
    saved.set('sunao.flang', state.flang);
    hide($('askAnswer'));
    applyI18n();
    renderFamily();
  });
  $('voiceToggle').addEventListener('click', () => {
    state.voice = !state.voice;
    saved.set('sunao.voice', state.voice ? 'on' : 'off');
    if (!state.voice) stopSpeaking();
    applyI18n();
  });
  for (const tab of document.querySelectorAll('.tab')) tab.addEventListener('click', () => switchView(tab.dataset.view));
  $('copyBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('copyBtn').dataset.text || '');
      toast(t('copied', state.flang));
    } catch { /* clipboard not allowed */ }
  });
  $('resetBtn').addEventListener('click', async () => {
    cancelFlow();
    try {
      state.data = await api('/api/reset', {});
      renderAll();
      resetConvo();
      setStep(0);
      setStatus('tapToSpeak');
      toast(t('resetDone', state.flang));
    } catch { setStatus('serverErr', true); }
  });
  $('askForm').addEventListener('submit', (e) => {
    e.preventDefault();
    ask($('askInput').value.trim());
  });
  $('askMic').addEventListener('click', async () => {
    if (!SR) { toast(t('noMicSupport', state.flang)); return; }
    stopSpeaking();
    const l = listen({ long: false, lang: state.flang, onInterim: (s) => { $('askInput').value = s; } });
    $('askMic').classList.add('listening');
    try {
      const q = await l.promise;
      if (q) {
        $('askInput').value = q;
        await ask(q);
      }
    } catch (err) {
      toast(t(speechErrorKey(err), state.flang));
    } finally {
      $('askMic').classList.remove('listening');
    }
  });
  // Space bar = the big button, when not typing or on another button.
  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || e.repeat || document.body.dataset.view === 'family') return;
    if (/^(INPUT|TEXTAREA|BUTTON|A|SUMMARY|SELECT)$/.test(document.activeElement.tagName)) return;
    e.preventDefault();
    onMic();
  });

  switchView(new URLSearchParams(location.search).get('view') === 'family' ? 'family' : 'carer');
  if (!SR) showNotice('noMicSupport');
  else if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'microphone' }).then((p) => {
      const update = () => {
        if (p.state === 'denied') showNotice('micBlocked');
        else if (p.state === 'prompt') showNotice('micAsk');
        else if (['micBlocked', 'micAsk'].includes($('notice').dataset.key)) showNotice(null);
      };
      update();
      p.onchange = update;
    }).catch(() => { /* permission query not supported */ });
  }
  micMode('speak');
  setStatus('tapToSpeak');
  applyI18n();
  refresh();
}

init();
