import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUpdate, parseYesNo, sanitizeFields, mergeFields } from '../server/parser.mjs';

test('Hindi in Devanagari: food, water, medicine, sugar, skin, confusion', () => {
  const f = parseUpdate('अम्मा जी ने नाश्ते में आधा पराठा खाया, दो गिलास पानी पिया, बीपी की गोली दी, शुगर 240 आया, पीठ पर लाली है, आज थोड़ी उलझन में हैं');
  assert.equal(f.food, 'half');
  assert.equal(f.waterGlasses, 2);
  assert.equal(f.medicines, 'given');
  assert.equal(f.medicineNote, 'BP');
  assert.equal(f.sugar, 240);
  assert.equal(f.bpSys, null, 'a BP tablet must not be read as a BP of 240');
  assert.equal(f.skinRedness, true);
  assert.equal(f.confusion, true);
});

test('Hindi in Roman script (Hinglish) gives the same record', () => {
  const f = parseUpdate('Ammaji ne nashte mein aadha paratha khaya, do glass paani piya, BP ki goli di, sugar 240 aaya, peeth pe laali hai, aaj thodi uljhan mein hain');
  assert.equal(f.food, 'half');
  assert.equal(f.waterGlasses, 2);
  assert.equal(f.medicines, 'given');
  assert.equal(f.sugar, 240);
  assert.equal(f.confusion, true);
  assert.equal(f.skinRedness, true);
});

test('Marathi: half breakfast, water, tablet, no urine, redness', () => {
  const f = parseUpdate('आजींनी अर्धा नाश्ता खाल्ला, दोन ग्लास पाणी प्यायल्या, बीपीची गोळी दिली, लघवी झाली नाही, पाठीवर लालसरपणा आहे');
  assert.equal(f.food, 'half');
  assert.equal(f.waterGlasses, 2);
  assert.equal(f.medicines, 'given');
  assert.equal(f.urine, 'no');
  assert.equal(f.skinRedness, true);
});

test('English with BP reading and a denied symptom', () => {
  const f = parseUpdate('She ate full lunch, drank 3 glasses of water, BP 150/90, slept well, no pain');
  assert.equal(f.food, 'full');
  assert.equal(f.waterGlasses, 3);
  assert.equal(f.bpSys, 150);
  assert.equal(f.bpDia, 90);
  assert.equal(f.sleep, 'good');
  assert.equal(f.pain, false);
});

test('a negation stays with its own item', () => {
  const f = parseUpdate('आज खाना नहीं खाया पानी भी कम पिया 10 घंटे से पेशाब नहीं हुआ');
  assert.equal(f.food, 'none');
  assert.equal(f.fluidsLow, true);
  assert.equal(f.urine, 'no');
  assert.equal(f.noUrineHours, 10);
});

test('fall with head injury and unable to get up', () => {
  const f = parseUpdate('ammaji bathroom mein gir gayi sir pe chot lagi hai uth nahi pa rahi');
  assert.equal(f.fall, true);
  assert.equal(f.headInjury, true);
  assert.equal(f.cannotGetUp, true);
});

test('stool days, fever in Celsius, breathing, oxygen, chest pain', () => {
  const a = parseUpdate('teen din se potty nahi hui, bukhar 38.5 hai, saans phool rahi hai');
  assert.equal(a.stool, 'no');
  assert.equal(a.noStoolDays, 3);
  assert.equal(a.tempF, 101.3);
  assert.equal(a.breathless, true);
  const b = parseUpdate('oxygen 89 aaya, pulse 110, chhati mein dard hai');
  assert.equal(b.spo2, 89);
  assert.equal(b.pulse, 110);
  assert.equal(b.chestPain, true);
  assert.equal(b.pain, null, 'chest pain is not counted twice');
});

test('missed medicine, poor sleep, restlessness', () => {
  const f = parseUpdate('दवाई देना भूल गई, रात को नींद नहीं आई, बहुत चिड़चिड़ी थीं');
  assert.equal(f.medicines, 'missed');
  assert.equal(f.sleep, 'poor');
  assert.equal(f.agitated, true);
});

test('nothing recognisable gives an empty record', () => {
  const f = parseUpdate('आज मौसम अच्छा है');
  assert.ok(Object.values(f).every((v) => v === null));
});

test('yes / no answers in three languages', () => {
  assert.equal(parseYesNo('हाँ हुआ'), 'yes');
  assert.equal(parseYesNo('nahi hua'), 'no');
  assert.equal(parseYesNo('होय'), 'yes');
  assert.equal(parseYesNo('नाही'), 'no');
  assert.equal(parseYesNo('yes, correct'), 'yes');
  assert.equal(parseYesNo('something else'), null);
});

test('sanitizeFields drops bad values and unknown keys', () => {
  const f = sanitizeFields({ food: 'lots', sugar: '5000', spo2: 95, fall: 'yes', hacker: 1, medicineNote: 'BP' });
  assert.equal(f.food, null);
  assert.equal(f.sugar, null);
  assert.equal(f.spo2, 95);
  assert.equal(f.fall, null);
  assert.equal(f.medicineNote, 'BP');
  assert.equal('hacker' in f, false);
});

test('a correction changes only what it mentions', () => {
  const draft = parseUpdate('aadha khana khaya, do glass paani piya');
  const fixed = mergeFields(draft, parseUpdate('nahi, poora khana khaya'));
  assert.equal(fixed.food, 'full');
  assert.equal(fixed.waterGlasses, 2);
});
