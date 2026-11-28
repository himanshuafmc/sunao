import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUpdate, parseYesNo } from '../server/parser.mjs';
import { readback, summarise, LANGS } from '../server/describe.mjs';
import { evaluate } from '../server/rules.mjs';

const pick = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null));

test('Bengali is one of the languages', () => {
  assert.ok(LANGS.includes('bn'));
});

test('a Bengali update: half a meal, two glasses of water, urine passed', () => {
  const f = parseUpdate('মা দুপুরে অর্ধেক ভাত খেয়েছেন, দুই গ্লাস জল খেয়েছেন, প্রস্রাব হয়েছে');
  assert.deepEqual(pick(f), { food: 'half', waterGlasses: 2, drank: true, urine: 'yes' });
  assert.match(readback(f, 'bn'), /অর্ধেক/);
});

test('"did not" said as an ending (খাননি, হয়নি)', () => {
  const f = parseUpdate('আজ সকালে কিছুই খাননি, সকাল থেকে প্রস্রাব হয়নি');
  assert.equal(f.food, 'none');
  assert.equal(f.urine, 'no');
});

test('খাওয়া with water or medicine means drinking or taking it, not eating', () => {
  const f = parseUpdate('জল খুব কম খেয়েছেন, ওষুধ খেয়েছেন');
  assert.equal(f.food, null);
  assert.equal(f.fluidsLow, true);
  assert.equal(f.medicines, 'given');
});

test('Bengali spoken numbers and readings', () => {
  const f = parseUpdate('সুগার দুশো চল্লিশ, বিপি একশো ষাট বাই নব্বই, অক্সিজেন আটানব্বই');
  assert.equal(f.sugar, 240);
  assert.equal(f.bpSys, 160);
  assert.equal(f.bpDia, 90);
  assert.equal(f.spo2, 98);
  assert.equal(parseUpdate('জ্বর ১০২').tempF, 102);
});

test('Bengali danger signs raise red alerts', () => {
  const fall = parseUpdate('উনি বাথরুমে পড়ে গেছেন, মাথায় চোট লেগেছে');
  assert.equal(fall.fall, true);
  assert.equal(fall.headInjury, true);
  const codes = evaluate(parseUpdate('বুকে ব্যথা হচ্ছে আর শ্বাসকষ্ট হচ্ছে')).map((a) => a.code);
  assert.ok(codes.includes('chest-pain'));
  assert.ok(codes.includes('breathless'));
  assert.equal(parseUpdate('ডাকলেও সাড়া দিচ্ছেন না').drowsy, true);
  assert.equal(parseUpdate('আমাকে চিনতে পারছেন না').confusion, true);
  const red = evaluate(fall).find((a) => a.code === 'fall-serious');
  assert.match(red.text.bn.action, /108/);
});

test('Bengali yes and no', () => {
  assert.equal(parseYesNo('হ্যাঁ'), 'yes');
  assert.equal(parseYesNo('ঠিক আছে'), 'yes');
  assert.equal(parseYesNo('না, হয়নি'), 'no');
});

test('the family summary has Bengali labels', () => {
  const now = new Date().toISOString();
  const rows = summarise([{ at: now, time: '1:00 pm', fields: parseUpdate('পুরো খাবার খেয়েছেন') }], 'bn');
  assert.equal(rows[0].label, 'খাবার');
  assert.match(rows[0].value, /পুরো/);
});

test('"save it" in any language counts as yes at the read-back', () => {
  for (const s of ['সেভ করব', 'হ্যাঁ সেভ করো', 'ওকে', 'save it', 'सेव करो', 'ठीक है']) assert.equal(parseYesNo(s), 'yes', s);
  assert.equal(parseYesNo('না, সেভ করবেন না'), 'no');
});
