// Whole-day view: alerts that only show up across several updates (hours since
// urine, water so far), the medicine schedule, the headline line, the 7-day
// trends and the answers to family questions.

import { dayKey, timeLabel, TZ } from './store.mjs';
import { summarise } from './describe.mjs';
import { bnFix } from './numbers.mjs';

export function localHour(date = new Date()) {
  const h = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(date);
  return Number(h) % 24;
}

const H = 3600e3;

function alert(code, level, text, time) {
  return { code, level, text, time, day: true };
}

// Alerts from the day as a whole. `updates` are today's updates, oldest first.
export function evaluateDay(updates, now = new Date()) {
  const out = [];
  if (!updates.length) return out;
  const hour = localHour(now);

  // Hours since urine was last recorded (or since 6 am if not at all today).
  const lastUrine = [...updates].reverse().find((u) => u.fields.urine === 'yes');
  const spokenGap = updates.some((u) => u.fields.noUrineHours >= 8);
  if (!spokenGap && hour >= 6) {
    const from = lastUrine ? new Date(lastUrine.at) : null;
    const hours = from ? Math.floor((now - from) / H) : hour - 6;
    if (hours >= 8) {
      const since = from ? timeLabel(lastUrine.at) : '6 am';
      out.push(alert('urine-gap', 'red', {
        en: { title: `No urine recorded for ${hours} hours (since ${since})`, action: 'Ask the attendant. If she really has not passed urine, offer water and call the doctor now.' },
        hi: { title: `${hours} घंटे से पेशाब दर्ज नहीं (${since} से)`, action: 'अटेंडेंट से पूछिए। अगर सच में पेशाब नहीं हुआ, तो पानी दीजिए और अभी डॉक्टर को फ़ोन कीजिए।' },
        mr: { title: `${hours} तास लघवीची नोंद नाही (${since} पासून)`, action: 'अटेंडंटला विचारा. खरंच लघवी झाली नसेल तर पाणी द्या आणि आत्ता डॉक्टरांना फोन करा.' },
        bn: { title: `${hours} ঘণ্টা প্রস্রাবের কোনো খবর নেই (${since} থেকে)`, action: 'অ্যাটেনড্যান্টকে জিজ্ঞেস করুন। সত্যিই প্রস্রাব না হলে জল দিন আর এখনই ডাক্তারকে ফোন করুন।' },
      }, timeLabel(now.toISOString())));
    }
  }

  // Water so far, checked from 4 pm.
  const glasses = updates.reduce((s, u) => s + (u.fields.waterGlasses || 0), 0);
  if (hour >= 16 && glasses < 4) {
    out.push(alert('water-low-day', 'amber', {
      en: { title: `Only ${glasses} glass${glasses === 1 ? '' : 'es'} of water so far today`, action: 'Offer a few sips every hour. Tell the family today.' },
      hi: { title: `आज अब तक सिर्फ़ ${glasses} गिलास पानी`, action: 'हर घंटे कुछ घूँट पानी दीजिए। आज परिवार को बताइए।' },
      mr: { title: `आज आतापर्यंत फक्त ${glasses} ग्लास पाणी`, action: 'दर तासाला काही घोट पाणी द्या. आज कुटुंबाला सांगा.' },
      bn: { title: `আজ এখনও পর্যন্ত মাত্র ${glasses} গ্লাস জল`, action: 'প্রতি ঘণ্টায় কয়েক চুমুক জল দিন। আজ পরিবারকে জানান।' },
    }, timeLabel(now.toISOString())));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Medicine schedule: which doses are due by now and whether a "given" was
// reported around that time.

const SLOT_TEXT = {
  morning: { en: 'Morning', hi: 'सुबह', mr: 'सकाळ', bn: 'সকাল' },
  afternoon: { en: 'Afternoon', hi: 'दोपहर', mr: 'दुपार', bn: 'দুপুর' },
  night: { en: 'Night', hi: 'रात', mr: 'रात्र', bn: 'রাত' },
};
const STATUS_TEXT = {
  given: { en: 'given', hi: 'दी गई', mr: 'दिले', bn: 'দেওয়া হয়েছে' },
  missed: { en: 'missed', hi: 'छूट गई', mr: 'राहिले', bn: 'বাদ পড়েছে' },
  open: { en: 'not reported yet', hi: 'अभी तक नहीं बताया', mr: 'अजून सांगितले नाही', bn: 'এখনও জানানো হয়নি' },
  later: { en: 'due at', hi: 'बाकी', mr: 'बाकी', bn: 'বাকি' },
};

const SLOT_WORDS = [
  ['morning', /(subah|सुबह|सवेरे|morning|सकाळ|সকাল|breakfast|नाश्ते)/i],
  ['afternoon', /(dopahar|दोपहर|afternoon|lunch|दुपार|দুপুর)/i],
  ['night', /(raat|रात|night|dinner|रात्री|রাত)/i],
];
function namedSlot(text) {
  const t = bnFix(String(text || ''));
  const hits = SLOT_WORDS.filter(([, re]) => re.test(t)).map(([slot]) => slot);
  return hits.length === 1 ? hits[0] : null; // two slots named: fall back to the time
}

export function medicineSchedule(patient, updates, now = new Date()) {
  const hour = localHour(now);
  const slots = [];
  for (const [slot, at] of Object.entries(patient.slots || {})) {
    const meds = patient.medicines.filter((m) => m.slots.includes(slot)).map((m) => m.name);
    if (!meds.length) continue;
    // A dose belongs to a slot if she names the slot ("सुबह की दवाई दी"),
    // otherwise by the time of the update.
    const inWindow = updates.filter((u) => {
      const named = namedSlot(u.text);
      if (named) return named === slot;
      const h = localHour(new Date(u.at));
      return h >= at - 2 && h <= at + 4;
    });
    let status = 'later';
    if (inWindow.some((u) => u.fields.medicines === 'given')) status = 'given';
    else if (inWindow.some((u) => u.fields.medicines === 'missed')) status = 'missed';
    else if (hour >= at) status = 'open';
    slots.push({ slot, hour: at, meds, status });
  }
  return slots;
}

function hourLabel(h) {
  const suffix = h >= 12 ? 'pm' : 'am';
  return `${((h + 11) % 12) + 1} ${suffix}`;
}

export function medicineLine(slots, lang) {
  return slots.map((s) => {
    const name = SLOT_TEXT[s.slot][lang] || SLOT_TEXT[s.slot].en;
    const st = s.status === 'later' ? `${STATUS_TEXT.later[lang] || STATUS_TEXT.later.en} ${hourLabel(s.hour)}`
      : (STATUS_TEXT[s.status][lang] || STATUS_TEXT[s.status].en);
    const mark = s.status === 'given' ? '✓' : s.status === 'missed' ? '✗' : s.status === 'open' ? '○' : '◷';
    return `${mark} ${name}: ${st}`;
  }).join(' · ');
}

// ---------------------------------------------------------------------------
// The one-line headline at the top of the family view.

export function headline(alerts, updates, lang) {
  const red = alerts.filter((a) => a.level === 'red').length;
  const amber = alerts.length - red;
  const last = updates.length ? updates[updates.length - 1].time : null;
  const n = updates.length;
  const ALL = {
    en: { red: `${red} thing${red === 1 ? '' : 's'} need${red === 1 ? 's' : ''} attention now`, amber: `${amber} thing${amber === 1 ? '' : 's'} to watch today`, ok: 'All well so far today', ups: `${n} update${n === 1 ? '' : 's'}`, last: 'last at' },
    hi: { red: `${red} बात पर अभी ध्यान दें`, amber: `आज ${amber} बात पर नज़र रखें`, ok: 'आज अब तक सब ठीक', ups: `${n} अपडेट`, last: 'आख़िरी' },
    mr: { red: `${red} गोष्टीकडे आत्ता लक्ष द्या`, amber: `आज ${amber} गोष्टीवर लक्ष ठेवा`, ok: 'आज आतापर्यंत सर्व ठीक', ups: `${n} अपडेट`, last: 'शेवटचा' },
    bn: { red: `${red}টি বিষয়ে এখনই নজর দিন`, amber: `আজ ${amber}টি বিষয়ে খেয়াল রাখুন`, ok: 'আজ এখনও পর্যন্ত সব ঠিক', ups: `${n}টি আপডেট`, last: 'শেষ' },
  };
  const T = ALL[lang] || ALL.en;
  return {
    level: red ? 'red' : amber ? 'amber' : 'ok',
    main: red ? T.red : amber ? T.amber : T.ok,
    sub: last ? `${T.ups} · ${T.last} ${last}` : T.ups,
  };
}

// ---------------------------------------------------------------------------
// Seven-day trends: last sugar, last BP (top number) and total water per day.

export function trends(allUpdates, now = new Date(), days = 7) {
  const out = [];
  for (let d = days - 1; d >= 0; d -= 1) {
    const date = new Date(now.getTime() - d * 24 * H);
    const key = dayKey(date);
    const list = allUpdates.filter((u) => dayKey(new Date(u.at)) === key).sort((a, b) => a.at.localeCompare(b.at));
    const last = (k) => { const hit = [...list].reverse().find((u) => u.fields[k] != null); return hit ? hit.fields[k] : null; };
    out.push({
      date: key,
      label: new Intl.DateTimeFormat('en-IN', { timeZone: TZ, weekday: 'short' }).format(date),
      sugar: last('sugar'),
      bpSys: last('bpSys'),
      water: list.length ? list.reduce((s, u) => s + (u.fields.waterGlasses || 0), 0) : null,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Family questions ("Did Amma eat lunch?") answered from today's record.

const INTENTS_RAW = [
  ['food', /(khana|khaya|kha |eat|ate|food|lunch|breakfast|dinner|nashta|meal|खाना|खाया|खाई|नाश्ता|जेवण|जेवल|खाल्ल|খাবার|খেয়েছে|খেয়েছেন|খেতে|খাওয়া|ভাত)/],
  ['water', /(paani|pani|water|drink|drank|glass|पानी|पाणी|पिया|জল|পানি)/],
  ['medicines', /(dawai|dawa|medicine|tablet|goli|pill|insulin|दवा|दवाई|गोली|औषध|गोळी|ওষুধ|ঔষধ)/],
  ['toilet', /(peshab|urine|toilet|potty|stool|bathroom|पेशाब|पॉटी|लघवी|शौच|প্রস্রাব|পায়খানা|পেচ্ছাপ|বাথরুম)/],
  ['sleep', /(neend|sleep|slept|mood|नींद|झोप|मूड|मन|ঘুম|মেজাজ)/],
  ['readings', /(sugar|bp|pressure|oxygen|temperature|fever|bukhar|pulse|शुगर|बीपी|ऑक्सीजन|बुखार|साखर|ताप|সুগার|জ্বর|বিপি|প্রেশার|অক্সিজেন)/],
];
const INTENTS = INTENTS_RAW.map(([k, re]) => [k, new RegExp(bnFix(re.source))]);

const ASK_TEXT = {
  overall: { en: 'Overall:', hi: 'कुल मिलाकर:', mr: 'एकूण:', bn: 'সব মিলিয়ে:' },
  watch: { en: 'Watch:', hi: 'ध्यान दें:', mr: 'लक्ष द्या:', bn: 'খেয়াল রাখুন:' },
  help: {
    en: 'I can tell you about food, water, medicines, urine and stool, sleep and mood, readings, or how she is overall.',
    hi: 'मैं खाना, पानी, दवाई, पेशाब-पॉटी, नींद और मन, जाँच, या कुल हाल बता सकता हूँ।',
    mr: 'मी जेवण, पाणी, औषध, लघवी-शी, झोप आणि मूड, तपासणी किंवा एकूण तब्येत सांगू शकतो.',
    bn: 'আমি খাবার, জল, ওষুধ, প্রস্রাব-পায়খানা, ঘুম ও মেজাজ, রিডিং বা সব মিলিয়ে কেমন আছেন বলতে পারি।',
  },
};

export function answerQuestion(question, { updates, alerts, lang }) {
  const q = bnFix(String(question || '').toLowerCase());
  const rows = summarise(updates, lang);
  const hits = INTENTS.filter(([, re]) => re.test(q)).map(([k]) => k);
  if (hits.length) {
    return hits.map((k) => {
      const row = rows.find((r) => r.key === k);
      return row ? `${row.label}: ${row.value}.` : '';
    }).join(' ');
  }
  const h = headline(alerts, updates, lang);
  const watch = alerts.slice(0, 3).map((a) => (a.text[lang] || a.text.en).title).join('; ');
  if (/(kaisi|kaise|how|कैसी|कैसे|हाल|ठीक|कशी|कसे|কেমন|ok|okay|overall|today|आज)/.test(q)) {
    return `${t(ASK_TEXT.overall, lang)} ${h.main}. ${watch ? `${t(ASK_TEXT.watch, lang)} ${watch}.` : ''}`.trim();
  }
  return t(ASK_TEXT.help, lang);
}

function t(entry, lang) {
  return entry[lang] || entry.en;
}
