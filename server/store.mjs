// Tiny JSON-file store. One file, written atomically. Enough for a prototype;
// a real deployment would use a database with encryption at rest.

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { HISTORY, PATIENT } from './seed.mjs';
import { parseUpdate } from './parser.mjs';
import { evaluate } from './rules.mjs';

export const TZ = process.env.APP_TZ || 'Asia/Kolkata';

export function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function timeLabel(iso) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true })
    .format(new Date(iso)).replace(/\s?([ap])\.?m\.?/i, ' $1m').toLowerCase();
}

export function dateLabel(date = new Date()) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}

// Minutes between UTC and the app's time zone at a given moment.
function tzOffsetMinutes(date) {
  const inTz = new Date(date.toLocaleString('en-US', { timeZone: TZ }));
  const inUtc = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
  return Math.round((inTz - inUtc) / 60000);
}

// Today's local clock time (e.g. '07:40') as a Date.
function todayAt(clock, now = new Date()) {
  const [h, m] = clock.split(':').map(Number);
  const [y, mo, d] = dayKey(now).split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, m) - tzOffsetMinutes(now) * 60000);
}

export class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'sunao.json');
    this.data = { patient: PATIENT, updates: [] };
    this.queue = Promise.resolve();
  }

  async load() {
    await mkdir(this.dir, { recursive: true });
    try {
      const raw = JSON.parse(await readFile(this.file, 'utf8'));
      if (raw && Array.isArray(raw.updates)) this.data = { patient: PATIENT, updates: raw.updates };
    } catch {
      // first run or unreadable file: start fresh
    }
    await this.ensureToday();
  }

  save() {
    // Serialise writes so two quick saves never interleave.
    this.queue = this.queue.then(async () => {
      const tmp = `${this.file}.${process.pid}.tmp`;
      await writeFile(tmp, JSON.stringify(this.data, null, 1));
      await rename(tmp, this.file);
    }).catch((err) => console.error('save failed:', err.message));
    return this.queue;
  }

  today() {
    const key = dayKey();
    return this.data.updates
      .filter((u) => dayKey(new Date(u.at)) === key)
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((u) => ({ ...u, time: timeLabel(u.at) }));
  }

  // Adds the demo history for today if today has no updates yet.
  async ensureToday() {
    if (this.today().length) return;
    const now = Date.now();
    // Use the real clock times only once the last of them has passed, so the
    // demo entries always stay in order.
    const useClock = HISTORY.every((h) => todayAt(h.clock).getTime() < now);
    for (const h of HISTORY) {
      const fields = parseUpdate(h.text);
      this.data.updates.push({
        id: randomUUID(),
        at: (useClock ? todayAt(h.clock) : new Date(now - h.hoursAgo * 3600e3)).toISOString(),
        attendant: PATIENT.attendant,
        lang: h.lang,
        text: h.text,
        fields,
        alerts: evaluate(fields),
        source: 'demo',
      });
    }
    // Keep the file small: only the last 14 days.
    const cutoff = now - 14 * 24 * 3600e3;
    this.data.updates = this.data.updates.filter((u) => new Date(u.at).getTime() >= cutoff);
    await this.save();
  }

  async add({ text, lang, fields, attendant, source }) {
    const update = {
      id: randomUUID(),
      at: new Date().toISOString(),
      attendant: attendant || PATIENT.attendant,
      lang,
      text,
      fields,
      alerts: evaluate(fields),
      source,
    };
    this.data.updates.push(update);
    await this.save();
    return { ...update, time: timeLabel(update.at) };
  }

  async reset() {
    this.data.updates = [];
    await this.ensureToday();
  }
}
