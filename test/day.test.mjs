import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseUpdate } from '../server/parser.mjs';
import { evaluate } from '../server/rules.mjs';
import { answerQuestion, evaluateDay, medicineSchedule } from '../server/day.mjs';
import { PATIENT } from '../server/seed.mjs';

process.env.DATA_DIR = await mkdtemp(path.join(tmpdir(), 'sunao-day-'));
const { todayAlerts } = await import('../server/server.mjs');

const at = (clock) => new Date(`2026-11-27T${clock}:00+05:30`);
function update(clock, text) {
  const fields = parseUpdate(text);
  const d = at(clock);
  return { at: d.toISOString(), time: clock, fields, alerts: evaluate(fields), text };
}

test('spoken numbers become readings', () => {
  assert.equal(parseUpdate('शुगर दो सौ चालीस है').sugar, 240);
  const bp = parseUpdate('BP one sixty by ninety');
  assert.equal(bp.bpSys, 160);
  assert.equal(bp.bpDia, 90);
  assert.equal(parseUpdate('बुखार सौ डिग्री है').tempF, 100);
  assert.equal(parseUpdate('sugar two hundred and ten').sugar, 210);
});

test('a medicine named before a reading does not become the reading', () => {
  const f = parseUpdate('बीपी की गोली दी, शुगर 240');
  assert.equal(f.bpSys, null);
  assert.equal(f.sugar, 240);
  assert.equal(f.medicines, 'given');
});

test('hours without urine raise a whole-day alert', () => {
  const day = [update('06:30', 'सुबह पेशाब हुआ'), update('09:00', 'नाश्ता अच्छे से किया')];
  const codes = evaluateDay(day, at('15:00')).map((a) => a.code);
  assert.ok(codes.includes('urine-gap'));
  const later = [...day, update('15:30', 'अभी पेशाब हुआ')];
  assert.ok(!evaluateDay(later, at('16:00')).some((a) => a.code === 'urine-gap'));
});

test('little water by evening raises an amber alert', () => {
  const day = [update('08:00', 'एक गिलास पानी पिया, पेशाब हुआ'), update('13:00', 'दो गिलास पानी पिया, पेशाब हुआ')];
  const a = evaluateDay(day, at('17:00')).find((x) => x.code === 'water-low-day');
  assert.equal(a && a.level, 'amber');
});

test('a later update settles "no urine yet" but never a fall', () => {
  const day = [
    update('10:00', 'पेशाब नहीं हुआ, अम्मा जी गिर गईं'),
    update('12:00', 'पेशाब हुआ'),
  ];
  const codes = todayAlerts(day).map((a) => a.code);
  assert.ok(!codes.includes('no-urine-yet'));
  assert.ok(codes.includes('fall'));
});

test('medicine slots show given and missed doses', () => {
  const day = [update('08:30', 'सुबह की दवाई दी')];
  const slots = medicineSchedule(PATIENT, day, at('19:00'));
  assert.equal(slots.find((s) => s.slot === 'morning').status, 'given');
  assert.notEqual(slots.find((s) => s.slot === 'night').status, 'given');
});

test('the family can ask in plain words', () => {
  const day = [update('13:30', 'दोपहर में पूरा खाना खाया, दो गिलास पानी पिया')];
  const ans = answerQuestion('did she eat lunch?', { updates: day, alerts: [], lang: 'en' });
  assert.match(ans, /full meal/);
  const hi = answerQuestion('पानी कितना पिया?', { updates: day, alerts: [], lang: 'hi' });
  assert.match(hi, /2/);
});

test('a dose named by its time of day goes to that slot', () => {
  const day = [update('12:30', 'सुबह की दवाई दी')];
  const slots = medicineSchedule(PATIENT, day, at('13:00'));
  assert.equal(slots.find((s) => s.slot === 'morning').status, 'given');
});
