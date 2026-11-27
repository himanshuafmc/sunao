// Sunao web app: the attendant speaks, Sunao asks at most two questions,
// reads the update back, she confirms or corrects by voice, it is saved and
// the family view updates. Buttons do the same job when voice is not possible.

import { t } from './i18n.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const saved = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};

const LANGS = ['hi', 'mr', 'en'];
const LOCALE = { hi: 'hi-IN', mr: 'mr-IN', en: 'en-IN' };
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

const state = {
  lang: LANGS.includes(saved.get('sunao.lang')) ? saved.get('sunao.lang') : 'hi',
  flang: LANGS.includes(saved.get('sunao.flang')) ? saved.get('sunao.flang') : 'en',
  voice: saved.get('sunao.voice') !== 'off',
  data: null,
  flow: null,
  listening: null,
  sampleIdx: { hi: 0, mr: 0, en: 0 },
  micBlocked: false,
};

let session = 0; // increases whenever a flow is cancelled or restarted

// ---------------------------------------------------------------------------
// Server calls with a visible timeout (never a silent hang).

async function api(path, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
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
// Speech in (browser speech recognition) and speech out (speech synthesis).

function listen({ long = true, onInterim } = {}) {
  if (!SR) {
    return { promise: Promise.reject(Object.assign(new Error('unsupported'), { code: 'unsupported' })), stop() {} };
  }
  const rec = new SR();
  rec.lang = LOCALE[state.lang];
  rec.interimResults = true;
  // Chrome on Android repeats results in continuous mode, so there it listens
  // to one stretch of speech and stops at the pause.
  rec.continuous = long && !/Android/i.test(navigator.userAgent);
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
      resolve((finalText || interim).trim());
    };
    // Stop by itself after a pause, so nobody has to find the button again.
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
      if (onInterim) onInterim(`${finalText}${interim}`.trim());
      arm(long ? 3500 : 2500);
    };
    rec.onerror = (e) => {
      if (done) return;
      if (e.error === 'no-speech' || e.error === 'aborted') { finish(); return; }
      done = true;
      clearTimeout(timer);
      reject(Object.assign(new Error(e.error), { code: e.error }));
    };
    rec.onend = finish;
    try {
      rec.start();
      arm(long ? 9000 : 7000);
    } catch (err) {
      done = true;
      reject(Object.assign(err, { code: 'start-failed' }));
    }
  });
  return { promise, stop: () => { try { rec.stop(); } catch { /* already stopped */ } } };
}

let voices = [];
function loadVoices() {
  if ('speechSynthesis' in window) voices = window.speechSynthesis.getVoices();
}
if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function pickVoice(lang) {
  const norm = (v) => v.lang.toLowerCase().replace('_', '-');
  const want = LOCALE[lang].toLowerCase();
  return voices.find((v) => norm(v) === want)
    || voices.find((v) => norm(v).startsWith(lang))
    || (lang === 'mr' ? voices.find((v) => norm(v).startsWith('hi')) : null)
    || (lang === 'en' ? voices.find((v) => norm(v).startsWith('en')) : null);
}

function speak(text, lang = state.lang) {
  return new Promise((resolve) => {
    if (!state.voice || !('speechSynthesis' in window) || !text) { resolve(); return; }
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(lang);
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = LOCALE[lang]; }
    u.rate = lang === 'en' ? 1 : 0.95;
    let finished = false;
    const done = () => { if (!finished) { finished = true; resolve(); } };
    u.onend = done;
    u.onerror = done;
    // Some browsers never fire "end"; never wait forever.
    setTimeout(done, Math.min(25000, 2000 + text.length * 95));
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  });
}

function stopSpeaking() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

// ---------------------------------------------------------------------------
// Small UI helpers

const show = (n) => {
  n.hidden = false;
  if (n.classList.contains('card')) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
const hide = (n) => { n.hidden = true; };

function setStatus(key, isError = false, vars = {}) {
  const s = $('micStatus');
  s.textContent = key ? t(key, state.lang, vars) : '';
  s.classList.toggle('error', isError);
}

function showTranscript(text) {
  const p = $('transcript');
  p.textContent = text ? `“${text}”` : '';
  p.hidden = !text;
}

function micUI(listening) {
  const b = $('micBtn');
  b.classList.toggle('listening', listening);
  $('micLabel').textContent = t(listening ? 'stop' : 'speak', state.lang);
  b.setAttribute('aria-pressed', String(listening));
}

let toastTimer;
function toast(text) {
  const n = $('toast');
  n.textContent = text;
  show(n);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => hide(n), 2600);
}

function showNotice(key) {
  const n = $('notice');
  if (!key) { hide(n); n.dataset.key = ''; return; }
  n.textContent = t(key, state.lang);
  n.dataset.key = key;
  show(n);
}

function speechErrorKey(err) {
  switch (err && err.code) {
    case 'not-allowed':
    case 'service-not-allowed':
      state.micBlocked = true;
      return 'micBlocked';
    case 'network': return 'networkErr';
    case 'audio-capture': return 'audioErr';
    case 'language-not-supported': return 'langErr';
    case 'unsupported': return 'noMicSupport';
    default: return 'serverErr';
  }
}

// Resolves with text the attendant types into the box (used when voice is
// not available).
function typedInput(placeholderKey) {
  return new Promise((resolve) => {
    const form = $('typeForm');
    const input = $('typeInput');
    input.placeholder = t(placeholderKey, state.lang);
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

function cancelFlow() {
  session += 1;
  if (state.listening) state.listening.stop();
  state.listening = null;
  stopSpeaking();
  micUI(false);
  state.flow = null;
  hide($('questionCard'));
  hide($('draftCard'));
  $('yesBtn').onclick = null;
  $('noBtn').onclick = null;
}

// ---------------------------------------------------------------------------
// The core flow

async function onMic() {
  if (state.listening) { state.listening.stop(); return; } // second tap = done talking
  cancelFlow();
  hide($('savedCard'));
  if (!SR) { showNotice('noMicSupport'); return; }
  const my = session;
  setStatus('listening');
  showTranscript('');
  const l = listen({ long: true, onInterim: showTranscript });
  state.listening = l;
  micUI(true);
  try {
    const text = await l.promise;
    state.listening = null;
    micUI(false);
    if (my !== session) return;
    if (!text) { setStatus('noSpeech', true); return; }
    if (state.micBlocked) { state.micBlocked = false; showNotice(null); }
    await runUpdate(text, 'voice', my);
  } catch (err) {
    state.listening = null;
    micUI(false);
    const key = speechErrorKey(err);
    setStatus(key, true);
    if (key === 'micBlocked' || key === 'noMicSupport') showNotice(key);
  }
}

async function runUpdate(text, how, my) {
  try {
    showTranscript(text);
    hide($('savedCard'));
    setStatus('understanding');
    let preview = await api('/api/parse', { text, lang: state.lang });
    if (my !== session) return;
    if (!preview.understood) {
      setStatus('notUnderstoodShort', true);
      await speak(preview.readback[state.lang]);
      return;
    }
    state.flow = { text, how, fields: preview.fields, source: how === 'sample' ? 'sample' : preview.source, note: preview.note };

    // At most two spoken follow-up questions for safety-critical gaps.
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
      }
    }
    hide($('questionCard'));
    await confirmLoop(preview, my);
  } catch (err) {
    if (my !== session) return;
    console.error(err);
    setStatus('serverErr', true);
  }
}

function askQuestion(q, my) {
  return new Promise((resolve) => {
    const card = $('questionCard');
    $('questionText').textContent = q.text[state.lang];
    show(card);
    let settled = false;
    let l = null;
    const settle = async (payload) => {
      if (settled) return;
      settled = true;
      if (l) l.stop();
      $('yesBtn').onclick = null;
      $('noBtn').onclick = null;
      try {
        const res = await api('/api/answer', { fields: state.flow.fields, key: q.key, ...payload });
        resolve(res.answer ? res : null);
      } catch {
        resolve(null);
      }
    };
    $('yesBtn').onclick = () => settle({ answer: 'yes' });
    $('noBtn').onclick = () => settle({ answer: 'no' });
    (async () => {
      await speak(q.text[state.lang]);
      if (settled || my !== session || !SR || state.flow.how !== 'voice') return;
      setStatus('listeningShort');
      l = listen({ long: false, onInterim: showTranscript });
      try {
        const said = await l.promise;
        if (said && !settled && my === session) settle({ text: said });
        else if (!settled && my === session) setStatus(null);
      } catch {
        /* buttons still work */
      }
    })();
  });
}

function renderAlertList(container, alerts, lang, { withCall = false, showTime = false } = {}) {
  container.replaceChildren();
  for (const a of alerts) {
    const box = el('div', `alert ${a.level}`);
    const head = el('div', 'alert-head');
    head.append(el('span', 'alert-level', t(a.level === 'red' ? 'redLabel' : 'amberLabel', lang)));
    if (showTime && a.time) head.append(el('span', 'alert-time', a.time));
    box.append(head, el('strong', 'alert-title', a.text[lang].title), el('p', 'alert-action', a.text[lang].action));
    if (withCall && a.level === 'red') {
      const row = el('div', 'row');
      const c108 = el('a', 'btn danger', t('call108', lang));
      c108.href = 'tel:108';
      const cFam = el('a', 'btn', t('callFamily', lang));
      cFam.href = 'tel:';
      row.append(c108, cFam);
      box.append(row);
    }
    container.append(box);
  }
}

function renderDraft(preview) {
  const list = $('draftItems');
  list.replaceChildren(...(preview.items[state.lang] || []).map((s) => el('li', null, s)));
  renderAlertList($('draftAlerts'), preview.alerts, state.lang);
  $('readbackText').textContent = preview.readback[state.lang];
  const via = state.flow.source === 'gemini' ? t('viaGemini', state.lang) : t('viaRules', state.lang);
  $('sourceNote').textContent = state.flow.note ? `${via} · ${state.flow.note}` : via;
  show($('draftCard'));
}

// Waits for "yes, save", a spoken correction, or the buttons.
function waitConfirm(my) {
  return new Promise((resolve) => {
    let settled = false;
    let l = null;
    const settle = (d) => {
      if (settled) return;
      settled = true;
      if (l) l.stop();
      $('confirmBtn').onclick = null;
      $('correctBtn').onclick = null;
      $('cancelBtn').onclick = null;
      resolve(d);
    };
    $('confirmBtn').onclick = () => settle({ type: 'yes' });
    $('correctBtn').onclick = () => settle({ type: 'correction', text: '' });
    $('cancelBtn').onclick = () => settle({ type: 'cancel' });
    if (!SR || state.flow.how !== 'voice') return;
    (async () => {
      setStatus('listeningShort');
      l = listen({ long: false, onInterim: showTranscript });
      try {
        const said = await l.promise;
        if (!said && !settled && my === session) setStatus(null);
        if (!said || settled || my !== session) return;
        const { answer } = await api('/api/answer', { fields: state.flow.fields, text: said });
        const words = said.split(/\s+/).filter(Boolean).length;
        if (answer === 'yes' && words <= 4) settle({ type: 'yes' });
        else if (answer === 'no' && words <= 2) settle({ type: 'correction', text: '' });
        else settle({ type: 'correction', text: said });
      } catch {
        /* buttons still work */
      }
    })();
  });
}

async function confirmLoop(preview, my) {
  for (let round = 0; round < 4; round += 1) {
    renderDraft(preview);
    await speak(preview.readback[state.lang]);
    if (my !== session) return;
    const d = await waitConfirm(my);
    if (my !== session) return;
    if (d.type === 'yes') { await save(my); return; }
    if (d.type === 'cancel') { cancelFlow(); setStatus('tapToSpeak'); showTranscript(''); return; }
    let text = d.text;
    if (!text) {
      if (SR && state.flow.how === 'voice') {
        await speak(t('sayCorrection', state.lang));
        if (my !== session) return;
        setStatus('listening');
        const l = listen({ long: true, onInterim: showTranscript });
        state.listening = l;
        micUI(true);
        try { text = await l.promise; } catch { text = ''; }
        state.listening = null;
        micUI(false);
      } else {
        text = await typedInput('typeCorrection');
      }
    }
    if (my !== session) return;
    if (!text) continue;
    setStatus('understanding');
    preview = await api('/api/parse', { text, lang: state.lang, draft: state.flow.fields });
    if (my !== session) return;
    state.flow.fields = preview.fields;
    state.flow.text = `${state.flow.text} — ${text}`;
  }
}

async function save(my) {
  setStatus('saving');
  const res = await api('/api/updates', {
    text: state.flow.text, lang: state.lang, fields: state.flow.fields, source: state.flow.source,
  });
  if (my !== session) return;
  state.data = res.state;
  hide($('draftCard'));
  state.flow = null;
  renderAll();
  const alerts = res.update.alerts;
  renderAlertList($('savedAlerts'), alerts, state.lang, { withCall: true });
  show($('savedCard'));
  setStatus('tapToSpeak');
  const spoken = [t('savedSpoken', state.lang)];
  for (const a of alerts) {
    spoken.push(`${t(a.level === 'red' ? 'urgent' : 'note', state.lang)} ${a.text[state.lang].title}. ${a.text[state.lang].action}`);
  }
  await speak(spoken.join(' '));
}

// ---------------------------------------------------------------------------
// Rendering

function applyI18n() {
  document.documentElement.lang = state.lang;
  for (const n of document.querySelectorAll('[data-i18n]')) {
    const lang = n.dataset.scope === 'family' ? state.flang : state.lang;
    n.textContent = t(n.dataset.i18n, lang);
  }
  for (const b of document.querySelectorAll('[data-lang]')) b.classList.toggle('active', b.dataset.lang === state.lang);
  for (const b of document.querySelectorAll('[data-flang]')) b.classList.toggle('active', b.dataset.flang === state.flang);
  $('micLabel').textContent = t(state.listening ? 'stop' : 'speak', state.lang);
  $('voiceToggle').textContent = state.voice ? '🔊' : '🔇';
  $('voiceToggle').setAttribute('aria-pressed', String(state.voice));
  const n = $('notice');
  if (!n.hidden && n.dataset.key) n.textContent = t(n.dataset.key, state.lang);
}

function timelineItem(u, lang, { withWords }) {
  const li = el('li', 'tl-item');
  const top = el('div', 'tl-top');
  top.append(el('span', 'tl-time', u.time));
  for (const a of u.alerts) top.append(el('span', `dot ${a.level}`, a.text[lang].title));
  if (u.source === 'demo') top.append(el('span', 'tag', t('demoTag', lang)));
  if (u.source === 'sample') top.append(el('span', 'tag', t('sampleTag', lang)));
  li.append(top, el('p', 'tl-line', u.lines[lang] || '—'));
  if (withWords && u.text) {
    const d = el('details', 'words');
    d.append(el('summary', null, `${t('herWords', lang)} · ${u.attendant || ''}`), el('p', null, `“${u.text}”`));
    li.append(d);
  }
  return li;
}

function renderCarer() {
  const d = state.data;
  if (!d) return;
  const p = d.patient;
  $('patientName').textContent = `${p.name} · ${p.age}`;
  $('patientAbout').textContent = p.about[state.lang];
  $('medList').replaceChildren(...p.medicines.map((m) => el('li', null, `${m.name} — ${m.when[state.lang]}`)));
  $('myRecordTitle').textContent = t('myRecord', state.lang, { name: p.attendant, n: d.updates.length });
  const list = $('carerTimeline');
  list.replaceChildren(...[...d.updates].reverse().map((u) => timelineItem(u, state.lang, { withWords: false })));
  if (!d.updates.length) list.append(el('li', 'muted', t('noUpdates', state.lang)));
  if (!state.flow && !state.listening && !$('micStatus').classList.contains('error')) setStatus('tapToSpeak');
}

async function renderFamily() {
  const d = state.data;
  if (!d) return;
  const lang = state.flang;
  $('familyTitle').textContent = t('familyTitle', lang, { name: d.patient.name, date: d.date });
  const alertsBox = $('familyAlerts');
  if (d.alerts.length) renderAlertList(alertsBox, d.alerts, lang, { showTime: true });
  else alertsBox.replaceChildren(el('p', 'all-clear', t('noAlerts', lang)));
  const glance = $('glance');
  glance.replaceChildren();
  for (const row of d.summary[lang]) {
    const wrap = el('div', `glance-row${row.ok ? '' : ' missing'}`);
    wrap.append(el('dt', null, row.label), el('dd', null, row.value));
    glance.append(wrap);
  }
  $('familyTimeline').replaceChildren(...[...d.updates].reverse().map((u) => timelineItem(u, lang, { withWords: true })));
  $('rulesList').replaceChildren(...d.rules.map((r) => {
    const li = el('li', null);
    li.append(el('span', `dot ${r.level}`, r.level === 'red' ? 'Call now' : 'Today'), document.createTextNode(` ${r.trigger} → ${r.action}`));
    return li;
  }));
  $('aiChip').textContent = d.ai.configured ? `AI: Gemini (${d.ai.model})` : 'AI: built-in parser (no key set)';
  try {
    const { text } = await api('/api/share');
    $('shareBtn').href = `https://wa.me/?text=${encodeURIComponent(text)}`;
    $('copyBtn').dataset.text = text;
  } catch { /* sharing stays on the last good text */ }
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
  } catch {
    setStatus('serverErr', true);
  }
}

// ---------------------------------------------------------------------------
// Wiring

function typeText(text, my) {
  // Shows a sample appearing as if it were being spoken.
  return new Promise((resolve) => {
    let i = 0;
    const step = () => {
      if (my !== session) { resolve(false); return; }
      i = Math.min(text.length, i + 3);
      showTranscript(text.slice(0, i));
      if (i < text.length) setTimeout(step, 18); else resolve(true);
    };
    step();
  });
}

async function onSample() {
  cancelFlow();
  const list = (state.data && state.data.samples[state.lang]) || [];
  if (!list.length) return;
  const text = list[state.sampleIdx[state.lang] % list.length];
  state.sampleIdx[state.lang] += 1;
  const my = session;
  if (await typeText(text, my)) await runUpdate(text, 'sample', my);
}

function init() {
  $('micBtn').addEventListener('click', onMic);
  $('sampleBtn').addEventListener('click', onSample);
  $('typeBtn').addEventListener('click', async () => {
    cancelFlow();
    const my = session;
    const text = await typedInput('typeInstead');
    if (text && my === session) await runUpdate(text, 'typed', my);
  });
  for (const b of document.querySelectorAll('[data-lang]')) {
    b.addEventListener('click', () => {
      cancelFlow();
      state.lang = b.dataset.lang;
      saved.set('sunao.lang', state.lang);
      showTranscript('');
      hide($('savedCard'));
      $('micStatus').classList.remove('error');
      renderAll();
    });
  }
  for (const b of document.querySelectorAll('[data-flang]')) {
    b.addEventListener('click', () => {
      state.flang = b.dataset.flang;
      saved.set('sunao.flang', state.flang);
      applyI18n();
      renderFamily();
    });
  }
  $('voiceToggle').addEventListener('click', () => {
    state.voice = !state.voice;
    saved.set('sunao.voice', state.voice ? 'on' : 'off');
    if (!state.voice) stopSpeaking();
    applyI18n();
  });
  for (const tab of document.querySelectorAll('.tab')) {
    tab.addEventListener('click', () => {
      document.body.dataset.view = tab.dataset.view;
      for (const x of document.querySelectorAll('.tab')) x.classList.toggle('active', x === tab);
    });
  }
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
      hide($('savedCard'));
      showTranscript('');
      renderAll();
      toast(t('resetDone', state.flang));
    } catch { setStatus('serverErr', true); }
  });

  document.body.dataset.view = 'carer';
  if (!SR) showNotice('noMicSupport');
  else if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'microphone' }).then((p) => {
      const update = () => {
        if (p.state === 'denied') showNotice('micBlocked');
        else if (p.state === 'prompt') showNotice('micAsk');
        else showNotice(null);
      };
      update();
      p.onchange = update;
    }).catch(() => { /* permission query not supported */ });
  }
  applyI18n();
  refresh();
}

init();
