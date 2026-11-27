// Turns care fields into short sentences in Hindi, Marathi, Bengali and English:
// the read-back she hears, the follow-up questions, the family summary.

export const LANGS = ['hi', 'mr', 'bn', 'en'];

const PLACE = {
  head: { en: 'head', hi: 'सिर', mr: 'डोके', bn: 'মাথা' },
  stomach: { en: 'stomach', hi: 'पेट', mr: 'पोट', bn: 'পেট' },
  knee: { en: 'knee', hi: 'घुटना', mr: 'गुडघा', bn: 'হাঁটু' },
  back: { en: 'back', hi: 'कमर', mr: 'कंबर', bn: 'কোমর' },
  leg: { en: 'leg', hi: 'पैर', mr: 'पाय', bn: 'পা' },
  arm: { en: 'arm', hi: 'हाथ', mr: 'हात', bn: 'হাত' },
};

const T = {
  food: {
    full: { hi: 'पूरा खाना खाया', mr: 'पूर्ण जेवण केले', bn: 'পুরো খাবার খেয়েছেন', en: 'ate a full meal' },
    half: { hi: 'आधा खाना खाया', mr: 'अर्धे जेवण केले', bn: 'অর্ধেক খাবার খেয়েছেন', en: 'ate half the meal' },
    little: { hi: 'थोड़ा सा खाया', mr: 'थोडेसे खाल्ले', bn: 'অল্প একটু খেয়েছেন', en: 'ate only a little' },
    none: { hi: 'खाना नहीं खाया', mr: 'काही खाल्ले नाही', bn: 'কিছু খাননি', en: 'did not eat' },
    ate: { hi: 'खाना खाया', mr: 'जेवण केले', bn: 'খাবার খেয়েছেন', en: 'ate' },
  },
  glasses: { hi: '{n} गिलास पानी', mr: '{n} ग्लास पाणी', bn: '{n} গ্লাস জল', en: '{n} glasses of water' },
  glass1: { hi: '1 गिलास पानी', mr: '1 ग्लास पाणी', bn: '1 গ্লাস জল', en: '1 glass of water' },
  drankYes: { hi: 'पानी पिया', mr: 'पाणी प्यायल्या', bn: 'জল খেয়েছেন', en: 'drank water' },
  drankNo: { hi: 'पानी नहीं पिया', mr: 'पाणी प्यायल्या नाहीत', bn: 'জল খাননি', en: 'did not drink water' },
  fluidsLow: { hi: 'पानी कम पिया', mr: 'पाणी कमी प्यायल्या', bn: 'জল কম খেয়েছেন', en: 'drank only a little' },
  medsGiven: { hi: 'दवाई दी', mr: 'औषध दिले', bn: 'ওষুধ দেওয়া হয়েছে', en: 'medicines given' },
  medsMissed: { hi: 'दवाई छूट गई', mr: 'औषध राहिले', bn: 'ওষুধ বাদ পড়েছে', en: 'a medicine was missed' },
  urineYes: { hi: 'पेशाब हुआ', mr: 'लघवी झाली', bn: 'প্রস্রাব হয়েছে', en: 'passed urine' },
  urineNo: { hi: 'पेशाब नहीं हुआ', mr: 'लघवी झाली नाही', bn: 'প্রস্রাব হয়নি', en: 'no urine' },
  urineHours: { hi: '{n} घंटे से पेशाब नहीं', mr: '{n} तास लघवी नाही', bn: '{n} ঘণ্টা প্রস্রাব হয়নি', en: 'no urine for {n} hours' },
  stoolYes: { hi: 'पॉटी हुई', mr: 'शी झाली', bn: 'পায়খানা হয়েছে', en: 'passed stool' },
  stoolNo: { hi: 'पॉटी नहीं हुई', mr: 'शी झाली नाही', bn: 'পায়খানা হয়নি', en: 'no stool' },
  stoolDays: { hi: '{n} दिन से पॉटी नहीं', mr: '{n} दिवस शी नाही', bn: '{n} দিন পায়খানা হয়নি', en: 'no stool for {n} days' },
  blackStool: { hi: 'काली पॉटी', mr: 'काळी शी', bn: 'কালো পায়খানা', en: 'black stool' },
  sleepGood: { hi: 'नींद अच्छी आई', mr: 'झोप चांगली लागली', bn: 'ভালো ঘুম হয়েছে', en: 'slept well' },
  sleepPoor: { hi: 'नींद ठीक नहीं आई', mr: 'झोप नीट लागली नाही', bn: 'ঘুম ভালো হয়নি', en: 'slept poorly' },
  moodGood: { hi: 'मन अच्छा था', mr: 'मूड चांगला होता', bn: 'মন ভালো ছিল', en: 'in good spirits' },
  moodLow: { hi: 'उदास थीं', mr: 'उदास होत्या', bn: 'মন খারাপ ছিল', en: 'low mood' },
  confusion: { hi: 'उलझन में थीं', mr: 'गोंधळलेल्या होत्या', bn: 'বিভ্রান্ত ছিলেন', en: 'confused' },
  drowsy: { hi: 'बहुत सुस्त थीं', mr: 'खूप सुस्त होत्या', bn: 'খুব ঝিমিয়ে ছিলেন', en: 'very drowsy' },
  agitated: { hi: 'बेचैन थीं', mr: 'अस्वस्थ होत्या', bn: 'অস্থির ছিলেন', en: 'restless' },
  fall: { hi: 'गिर गईं', mr: 'पडल्या', bn: 'পড়ে গেছেন', en: 'had a fall' },
  headInjury: { hi: 'सिर में चोट', mr: 'डोक्याला मार', bn: 'মাথায় চোট', en: 'head injury' },
  cannotGetUp: { hi: 'उठ नहीं पा रहीं', mr: 'उठता येत नाही', bn: 'উঠতে পারছেন না', en: 'cannot get up' },
  skinRedness: { hi: 'त्वचा पर लाली', mr: 'त्वचेवर लालसरपणा', bn: 'চামড়ায় লালচে ভাব', en: 'redness on the skin' },
  wound: { hi: 'घाव', mr: 'जखम', bn: 'ঘা', en: 'a sore or wound' },
  chestPain: { hi: 'छाती में दर्द', mr: 'छातीत दुखणे', bn: 'বুকে ব্যথা', en: 'chest pain' },
  breathless: { hi: 'सांस में तकलीफ़', mr: 'श्वासाचा त्रास', bn: 'শ্বাসকষ্ট', en: 'difficulty breathing' },
  vomiting: { hi: 'उल्टी हुई', mr: 'उलटी झाली', bn: 'বমি হয়েছে', en: 'vomited' },
  vomitBlood: { hi: 'उल्टी में खून', mr: 'उलटीत रक्त', bn: 'বমিতে রক্ত', en: 'blood in vomit' },
  seizure: { hi: 'झटके आए', mr: 'झटके आले', bn: 'খিঁচুনি হয়েছে', en: 'had fits' },
  fever: { hi: 'बुखार', mr: 'ताप', bn: 'জ্বর', en: 'fever' },
  pain: { hi: 'दर्द', mr: 'दुखणे', bn: 'ব্যথা', en: 'pain' },
  noPain: { hi: 'दर्द नहीं', mr: 'दुखणे नाही', bn: 'ব্যথা নেই', en: 'no pain' },
  bp: { hi: 'बीपी {n}', mr: 'बीपी {n}', bn: 'বিপি {n}', en: 'BP {n}' },
  sugar: { hi: 'शुगर {n}', mr: 'साखर {n}', bn: 'সুগার {n}', en: 'sugar {n}' },
  temp: { hi: 'बुखार {n}°F', mr: 'ताप {n}°F', bn: 'জ্বর {n}°F', en: 'temperature {n}°F' },
  spo2: { hi: 'ऑक्सीजन {n}%', mr: 'ऑक्सिजन {n}%', bn: 'অক্সিজেন {n}%', en: 'oxygen {n}%' },
  pulse: { hi: 'धड़कन {n}', mr: 'नाडी {n}', bn: 'নাড়ি {n}', en: 'pulse {n}' },
  heard: { hi: 'मैंने सुना: ', mr: 'मी ऐकले: ', bn: 'আমি শুনলাম: ', en: 'I heard: ' },
  isRight: { hi: 'क्या यह सही है?', mr: 'हे बरोबर आहे का?', bn: 'এটা কি ঠিক?', en: 'Is that right?' },
  notUnderstood: {
    hi: 'मुझे ठीक से समझ नहीं आया। कृपया खाना, पानी, दवाई या तबीयत के बारे में फिर से बोलिए।',
    mr: 'मला नीट समजले नाही. कृपया जेवण, पाणी, औषध किंवा तब्येतीबद्दल पुन्हा सांगा.',
    bn: 'আমি ঠিক বুঝতে পারিনি। খাবার, জল, ওষুধ বা শরীর কেমন আছে, আবার বলুন।',
    en: 'I did not catch that. Please say again how she ate, drank, her medicines or how she is.',
  },
};

const STOP = { hi: '।', mr: '.', bn: '।', en: '.' };

function t(entry, lang, n) {
  const s = entry[lang] || entry.en;
  return n === undefined ? s : s.replace('{n}', n);
}

// Each phrase comes with a category, used for the icon next to it.
export function phraseItems(f, lang = 'en') {
  const out = [];
  const add = (key, text) => out.push({ key, text });
  if (f.food && T.food[f.food]) add('food', t(T.food[f.food], lang));
  if (f.waterGlasses) add('water', f.waterGlasses === 1 ? t(T.glass1, lang) : t(T.glasses, lang, f.waterGlasses));
  else if (f.drank === false) add('water', t(T.drankNo, lang));
  else if (f.fluidsLow === true) add('water', t(T.fluidsLow, lang));
  else if (f.drank === true) add('water', t(T.drankYes, lang));
  if (f.medicines === 'given') add('meds', t(T.medsGiven, lang) + (f.medicineNote ? ` (${f.medicineNote})` : ''));
  if (f.medicines === 'missed') add('meds', t(T.medsMissed, lang) + (f.medicineNote ? ` (${f.medicineNote})` : ''));
  if (f.noUrineHours) add('toilet', t(T.urineHours, lang, f.noUrineHours));
  else if (f.urine === 'yes') add('toilet', t(T.urineYes, lang));
  else if (f.urine === 'no') add('toilet', t(T.urineNo, lang));
  if (f.noStoolDays) add('toilet', t(T.stoolDays, lang, f.noStoolDays));
  else if (f.stool === 'yes') add('toilet', t(T.stoolYes, lang));
  else if (f.stool === 'no') add('toilet', t(T.stoolNo, lang));
  if (f.blackStool) add('alert', t(T.blackStool, lang));
  if (f.sleep === 'good') add('sleep', t(T.sleepGood, lang));
  if (f.sleep === 'poor') add('sleep', t(T.sleepPoor, lang));
  if (f.mood === 'good') add('mood', t(T.moodGood, lang));
  if (f.mood === 'low') add('mood', t(T.moodLow, lang));
  const cats = { confusion: 'mood', drowsy: 'alert', agitated: 'mood', fall: 'fall', headInjury: 'fall', cannotGetUp: 'fall',
    skinRedness: 'skin', wound: 'skin', chestPain: 'alert', breathless: 'breath', vomiting: 'alert', vomitBlood: 'alert', seizure: 'alert' };
  for (const [k, cat] of Object.entries(cats)) if (f[k] === true) add(cat, t(T[k], lang));
  if (f.fever === true && f.tempF == null) add('vitals', t(T.fever, lang));
  if (f.pain === true) add('pain', t(T.pain, lang) + (f.painWhere && PLACE[f.painWhere] ? ` (${PLACE[f.painWhere][lang] || PLACE[f.painWhere].en})` : ''));
  if (f.pain === false) add('pain', t(T.noPain, lang));
  if (f.bpSys) add('vitals', t(T.bp, lang, f.bpDia ? `${f.bpSys}/${f.bpDia}` : f.bpSys));
  if (f.sugar) add('vitals', t(T.sugar, lang, f.sugar));
  if (f.tempF) add('vitals', t(T.temp, lang, f.tempF));
  if (f.spo2) add('vitals', t(T.spo2, lang, f.spo2));
  if (f.pulse) add('vitals', t(T.pulse, lang, f.pulse));
  return out;
}

export function phrases(f, lang = 'en') {
  return phraseItems(f, lang).map((x) => x.text);
}

export function readback(f, lang = 'hi') {
  const list = phrases(f, lang);
  if (!list.length) return t(T.notUnderstood, lang);
  return `${t(T.heard, lang)}${list.join(', ')}${STOP[lang]} ${t(T.isRight, lang)}`;
}

// ---------------------------------------------------------------------------
// Follow-up questions: at most two, only for safety-critical gaps that have
// not already been reported today.

const QUESTIONS = [
  {
    key: 'urine',
    // Ask if urine has not been recorded in the last 4 hours.
    missing: (f, today) => f.urine == null && f.noUrineHours == null
      && !today.some((u) => u.fields.urine === 'yes' && Date.now() - new Date(u.at).getTime() < 4 * 3600e3),
    text: { hi: 'क्या आज पेशाब हुआ?', mr: 'आज लघवी झाली का?', bn: 'আজ প্রস্রাব হয়েছে?', en: 'Has she passed urine today?' },
    apply: (f, yes) => ({ ...f, urine: yes ? 'yes' : 'no' }),
  },
  {
    key: 'medicines',
    missing: (f, today) => f.medicines == null
      && !today.some((u) => u.fields.medicines === 'given' && Date.now() - new Date(u.at).getTime() < 6 * 3600e3),
    text: { hi: 'क्या आज की दवाई दी?', mr: 'आजचे औषध दिले का?', bn: 'আজকের ওষুধ দেওয়া হয়েছে?', en: "Were today's medicines given?" },
    apply: (f, yes) => ({ ...f, medicines: yes ? 'given' : 'missed' }),
  },
  {
    key: 'water',
    missing: (f, today) => f.drank == null && f.waterGlasses == null && f.fluidsLow == null
      && !today.some((u) => u.fields.drank === true || u.fields.waterGlasses),
    text: { hi: 'क्या पानी पिया?', mr: 'पाणी प्यायल्या का?', bn: 'জল খেয়েছেন?', en: 'Did she drink water?' },
    apply: (f, yes) => ({ ...f, drank: !!yes, fluidsLow: yes ? f.fluidsLow : true }),
  },
];

export function followUps(f, todayUpdates = [], max = 2) {
  return QUESTIONS.filter((q) => q.missing(f, todayUpdates)).slice(0, max)
    .map((q) => ({ key: q.key, text: q.text }));
}

export function applyAnswer(f, key, answer) {
  const q = QUESTIONS.find((x) => x.key === key);
  if (!q || (answer !== 'yes' && answer !== 'no')) return f;
  return q.apply(f, answer === 'yes');
}

// ---------------------------------------------------------------------------
// Family summary for one day.

const LABEL = {
  food: { en: 'Food', hi: 'खाना', mr: 'जेवण', bn: 'খাবার' },
  water: { en: 'Water', hi: 'पानी', mr: 'पाणी', bn: 'জল' },
  medicines: { en: 'Medicines', hi: 'दवाई', mr: 'औषध', bn: 'ওষুধ' },
  toilet: { en: 'Urine / stool', hi: 'पेशाब / पॉटी', mr: 'लघवी / शी', bn: 'প্রস্রাব / পায়খানা' },
  sleep: { en: 'Sleep & mood', hi: 'नींद और मन', mr: 'झोप आणि मूड', bn: 'ঘুম ও মন' },
  readings: { en: 'Readings', hi: 'जाँच', mr: 'तपासणी', bn: 'পরীক্ষা' },
  notSaid: { en: 'not reported yet', hi: 'अभी तक नहीं बताया', mr: 'अजून सांगितले नाही', bn: 'এখনও জানানো হয়নি' },
  glassesTotal: { en: 'about {n} glasses so far', hi: 'अब तक लगभग {n} गिलास', mr: 'आतापर्यंत सुमारे {n} ग्लास', bn: 'এখন পর্যন্ত প্রায় {n} গ্লাস' },
  glassTotal1: { en: 'about 1 glass so far', hi: 'अब तक लगभग 1 गिलास', mr: 'आतापर्यंत सुमारे 1 ग्लास', bn: 'এখন পর্যন্ত প্রায় 1 গ্লাস' },
};

export function summarise(updates, lang = 'en', opts = {}) {
  const L = (k, n) => t(LABEL[k], lang, n);
  const sorted = [...updates].sort((a, b) => a.at.localeCompare(b.at));
  const pick = (fn) => sorted.map((u) => ({ u, v: fn(u.fields) })).filter((x) => x.v);

  const food = pick((f) => (f.food ? t(T.food[f.food], lang) : null)).map((x) => `${x.u.time} ${x.v}`);
  const glasses = sorted.reduce((s, u) => s + (u.fields.waterGlasses || 0), 0);
  const lowDrink = sorted.some((u) => u.fields.fluidsLow === true || u.fields.drank === false);
  const water = glasses ? (glasses === 1 ? L('glassTotal1') : L('glassesTotal', glasses)) + (lowDrink ? ` · ${t(T.fluidsLow, lang)}` : '')
    : lowDrink ? t(T.fluidsLow, lang) : sorted.some((u) => u.fields.drank) ? t(T.drankYes, lang) : null;
  const meds = pick((f) => (f.medicines === 'given' ? t(T.medsGiven, lang) + (f.medicineNote ? ` (${f.medicineNote})` : '')
    : f.medicines === 'missed' ? t(T.medsMissed, lang) : null)).map((x) => `${x.u.time} ${x.v}`);
  const lastOf = (fn) => { const hit = pick(fn); return hit.length ? hit[hit.length - 1] : null; };
  const urine = lastOf((f) => (f.noUrineHours ? t(T.urineHours, lang, f.noUrineHours)
    : f.urine === 'yes' ? t(T.urineYes, lang) : f.urine === 'no' ? t(T.urineNo, lang) : null));
  const stool = lastOf((f) => (f.noStoolDays ? t(T.stoolDays, lang, f.noStoolDays)
    : f.stool === 'yes' ? t(T.stoolYes, lang) : f.stool === 'no' ? t(T.stoolNo, lang) : null));
  const sleep = lastOf((f) => (f.sleep === 'good' ? t(T.sleepGood, lang) : f.sleep === 'poor' ? t(T.sleepPoor, lang) : null));
  const mood = lastOf((f) => (f.confusion ? t(T.confusion, lang) : f.agitated ? t(T.agitated, lang)
    : f.mood === 'good' ? t(T.moodGood, lang) : f.mood === 'low' ? t(T.moodLow, lang) : null));
  const readings = [];
  const latest = (k, entry, fmt) => { const hit = lastOf((f) => f[k]); if (hit) readings.push(`${t(entry, lang, fmt(hit.u.fields))} (${hit.u.time})`); };
  latest('bpSys', T.bp, (f) => (f.bpDia ? `${f.bpSys}/${f.bpDia}` : f.bpSys));
  latest('sugar', T.sugar, (f) => f.sugar);
  latest('tempF', T.temp, (f) => f.tempF);
  latest('spo2', T.spo2, (f) => f.spo2);
  latest('pulse', T.pulse, (f) => f.pulse);

  const notSaid = L('notSaid');
  return [
    { key: 'food', label: L('food'), value: food.length ? food.join(' · ') : notSaid, ok: !!food.length },
    { key: 'water', label: L('water'), value: water || notSaid, ok: !!water },
    { key: 'medicines', label: L('medicines'), value: opts.medicines || (meds.length ? meds.join(' · ') : notSaid), ok: !!(opts.medicines || meds.length) },
    { key: 'toilet', label: L('toilet'), value: [urine && `${urine.v} (${urine.u.time})`, stool && `${stool.v} (${stool.u.time})`].filter(Boolean).join(' · ') || notSaid, ok: !!(urine || stool) },
    { key: 'sleep', label: L('sleep'), value: [sleep && sleep.v, mood && mood.v].filter(Boolean).join(' · ') || notSaid, ok: !!(sleep || mood) },
    { key: 'readings', label: L('readings'), value: readings.length ? readings.join(' · ') : notSaid, ok: !!readings.length },
  ];
}

// Plain text for WhatsApp. English for the family, alerts first.
export function shareText({ patient, updates, dateLabel, alerts: given }) {
  const lines = [`Sunao · ${patient.name} · ${dateLabel}`];
  const alerts = given || updates.flatMap((u) => u.alerts.map((a) => ({ ...a, time: u.time })));
  const seen = new Set();
  for (const a of alerts) {
    if (seen.has(a.code)) continue;
    seen.add(a.code);
    lines.push(`${a.level === 'red' ? '🔴' : '🟠'} ${a.text.en.title} (${a.time}) — ${a.text.en.action}`);
  }
  if (!alerts.length) lines.push('✅ No warning signs reported today.');
  lines.push('');
  for (const row of summarise(updates, 'en')) lines.push(`• ${row.label}: ${row.value}`);
  const by = [...new Set(updates.map((u) => u.attendant).filter(Boolean))].join(', ');
  lines.push('');
  lines.push(`${updates.length} update${updates.length === 1 ? '' : 's'} today${by ? ` from ${by}` : ''}, spoken in her own words.`);
  return lines.join('\n');
}
