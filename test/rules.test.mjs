import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../server/rules.mjs';
import { emptyFields } from '../server/parser.mjs';

const codes = (patch) => evaluate({ ...emptyFields(), ...patch }).map((a) => `${a.level}:${a.code}`);

test('no findings, no alerts', () => {
  assert.deepEqual(codes({ food: 'full', sleep: 'good' }), []);
});

test('sugar thresholds', () => {
  assert.deepEqual(codes({ sugar: 65 }), ['red:sugar-low']);
  assert.deepEqual(codes({ sugar: 240 }), []);
  assert.deepEqual(codes({ sugar: 320 }), ['red:sugar-high']);
});

test('oxygen, BP and pulse thresholds', () => {
  assert.deepEqual(codes({ spo2: 91 }), ['red:oxygen-low']);
  assert.deepEqual(codes({ spo2: 95 }), []);
  assert.deepEqual(codes({ bpSys: 185, bpDia: 100 }), ['red:bp-high']);
  assert.deepEqual(codes({ bpSys: 85 }), ['red:bp-low']);
  assert.deepEqual(codes({ pulse: 130 }), ['red:pulse']);
});

test('fever: amber from 100°F, red from 103°F', () => {
  assert.deepEqual(codes({ tempF: 99 }), []);
  assert.deepEqual(codes({ tempF: 101 }), ['amber:fever']);
  assert.deepEqual(codes({ tempF: 103.5 }), ['red:fever-high']);
});

test('a fall is amber, a fall with head injury is red', () => {
  assert.deepEqual(codes({ fall: true }), ['amber:fall']);
  assert.deepEqual(codes({ fall: true, headInjury: true }), ['red:fall-serious']);
});

test('urine: amber when not passed, red after 8 hours', () => {
  assert.deepEqual(codes({ urine: 'no' }), ['amber:no-urine-yet']);
  assert.deepEqual(codes({ urine: 'no', noUrineHours: 9 }), ['red:no-urine-8h']);
});

test('red alerts come first, and text exists in all three languages', () => {
  const alerts = evaluate({ ...emptyFields(), skinRedness: true, confusion: true });
  assert.deepEqual(alerts.map((a) => a.level), ['red', 'amber']);
  for (const a of alerts) for (const l of ['en', 'hi', 'mr']) {
    assert.ok(a.text[l].title && a.text[l].action);
    assert.ok(!a.text[l].title.includes('{v}'));
  }
});

test('values appear in alert text', () => {
  const [a] = evaluate({ ...emptyFields(), sugar: 55 });
  assert.match(a.text.en.title, /55/);
  const [p] = evaluate({ ...emptyFields(), pain: true, painWhere: 'knee' });
  assert.equal(p.text.hi.title, 'दर्द (घुटना)');
});
