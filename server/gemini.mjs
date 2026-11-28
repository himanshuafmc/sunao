// Optional AI extraction with Google's Gemini API.
// Used only when GEMINI_API_KEY is set. The key stays on the server.
// Any failure (no key, slow reply, bad JSON, quota) falls back to the
// rule-based parser, and the reason is shown in the app instead of failing
// silently.

import { FIELD_KEYS, FIELD_SPEC, sanitizeFields } from './parser.mjs';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export function geminiStatus() {
  const key = process.env.GEMINI_API_KEY || '';
  return {
    configured: key.trim().length > 10,
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
  };
}

function schema() {
  const properties = {};
  for (const k of FIELD_KEYS) {
    if (FIELD_SPEC.ENUMS[k]) properties[k] = { type: 'STRING', enum: FIELD_SPEC.ENUMS[k], nullable: true };
    else if (FIELD_SPEC.RANGES[k]) properties[k] = { type: 'NUMBER', nullable: true };
    else if (k === 'medicineNote') properties[k] = { type: 'STRING', nullable: true };
    else properties[k] = { type: 'BOOLEAN', nullable: true };
  }
  return { type: 'OBJECT', properties, required: FIELD_KEYS };
}

const INSTRUCTIONS = `You convert a home-care attendant's spoken update about an elderly person into JSON.
The update may be in Hindi, Marathi, Bengali, English or a mix, in Devanagari, Bengali or Roman script, and may contain
speech-recognition mistakes. Record only what was actually said. Use null for anything not mentioned.
Never guess, never diagnose, never add advice.

Fields:
- food: full | half | little | none | ate (ate = ate but amount not said)
- waterGlasses: number of glasses/cups of water or other drinks, if a number was said
- drank: true if she drank, false if she did not drink
- fluidsLow: true if she drank only a little
- medicines: given | missed; medicineNote: short English label of which medicine, e.g. "BP", "sugar", "insulin"
- urine: yes | no; noUrineHours: hours without urine, if said
- stool: yes | no; noStoolDays: days without stool, if said; blackStool: true if stool was black
- sleep: good | poor; mood: good | low
- confusion: true for new confusion, not recognising people, talking strangely
- drowsy: true for very drowsy, hard to wake, not responding
- agitated: true for restless, angry, upset
- fall, headInjury, cannotGetUp: about a fall
- skinRedness: redness on back, hips, heels; wound: sore, blister or wound
- chestPain, breathless, vomiting, vomitBlood, seizure, fever, pain: true if reported, false if explicitly denied
- painWhere: head | stomach | knee | back | leg | arm
- bpSys, bpDia, sugar (mg/dL), tempF (convert Celsius to Fahrenheit), spo2 (%), pulse: numbers only if said`;

async function callGemini(body, timeoutMs) {
  const { model } = geminiStatus();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY.trim() },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Gemini replied ${res.status}`);
    const data = await res.json();
    const out = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    try {
      return JSON.parse(out);
    } catch {
      throw new Error('Gemini returned unreadable JSON');
    }
  } catch (err) {
    if (err.name === 'AbortError') throw new Error(`Gemini took longer than ${timeoutMs / 1000} s`);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function extractWithGemini(text, { draft = null, timeoutMs = 8000 } = {}) {
  if (!geminiStatus().configured) throw new Error('key not set');
  const prompt = draft
    ? `Current record (JSON): ${JSON.stringify(draft)}\nThe attendant is correcting it. Correction: """${text}"""\nReturn the full record with only the corrected items changed.`
    : `Update: """${text}"""`;
  const parsed = await callGemini({
    systemInstruction: { parts: [{ text: INSTRUCTIONS }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: schema() },
  }, timeoutMs);
  return sanitizeFields(parsed);
}

// Speech to text from the recorded voice note. Used on the live site when a
// key is set: the browser's own recogniser shows words as she speaks, and this
// careful transcript replaces them when it arrives. Any failure keeps the
// browser's words.
const SCRIPT = {
  hi: ['Hindi', 'Devanagari'],
  mr: ['Marathi', 'Devanagari'],
  bn: ['Bengali', 'Bengali'],
  en: ['English', 'Latin'],
};
export const AUDIO_TYPES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav', 'audio/mpeg', 'audio/aac', 'audio/flac'];

export async function transcribeWithGemini(base64, mime, lang = 'hi', { timeoutMs = 12000 } = {}) {
  if (!geminiStatus().configured) throw new Error('key not set');
  const [language, script] = SCRIPT[lang] || SCRIPT.hi;
  const prompt = `Transcribe this short voice note exactly as spoken. It is from a home-care attendant in India, about the elderly person she looks after.
Spoken language: ${language}, possibly mixed with English words.
Write it in ${script} script; keep any English words in Latin script, as she says them. Write numbers as digits (240, 160/90).
Write only what is clearly said. Do not add, guess, translate, correct or summarise. Leave out any part you cannot hear clearly. If nothing is clear, return an empty transcript.`;
  const parsed = await callGemini({
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mime, data: base64 } }, { text: prompt }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: { type: 'OBJECT', properties: { transcript: { type: 'STRING' } }, required: ['transcript'] },
    },
  }, timeoutMs);
  return String(parsed.transcript || '').replace(/\s+/g, ' ').trim().slice(0, 2000);
}
