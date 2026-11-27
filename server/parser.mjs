// Sunao rule-based parser.
// Turns a spoken care update (Hindi in Devanagari or Roman script, Marathi,
// English, or any mix of them) into structured care fields.
// It needs no network and no API key, so the app always works.
// When a Gemini key is set, server/gemini.mjs is tried first and this parser
// becomes the safety net (vitals found here are always merged back in).

export const FIELD_DEFAULTS = Object.freeze({
  food: null,          // 'full' | 'half' | 'little' | 'none' | 'ate'
  waterGlasses: null,  // number
  drank: null,         // true | false
  fluidsLow: null,     // true when she drank only a little
  medicines: null,     // 'given' | 'missed'
  medicineNote: null,  // e.g. 'BP, sugar'
  urine: null,         // 'yes' | 'no'
  noUrineHours: null,  // number of hours without urine, if said
  stool: null,         // 'yes' | 'no'
  noStoolDays: null,   // number of days without stool, if said
  sleep: null,         // 'good' | 'poor'
  mood: null,          // 'good' | 'low'
  confusion: null,
  drowsy: null,
  agitated: null,
  fall: null,
  headInjury: null,
  cannotGetUp: null,
  skinRedness: null,
  wound: null,
  chestPain: null,
  breathless: null,
  vomiting: null,
  vomitBlood: null,
  blackStool: null,
  seizure: null,
  fever: null,
  pain: null,
  painWhere: null,
  bpSys: null,
  bpDia: null,
  sugar: null,
  tempF: null,
  spo2: null,
  pulse: null,
});

export const FIELD_KEYS = Object.keys(FIELD_DEFAULTS);

export function emptyFields() {
  return { ...FIELD_DEFAULTS };
}

// ---------------------------------------------------------------------------
// Vocabulary. A keyword matches a word that starts with it; a keyword that
// starts with '=' must match the whole word.

const CATEGORIES = {
  food: ['khana', 'khaana', 'khaya', 'khaaya', 'khayi', 'khaayi', 'nashta', 'nashte', 'naashta', 'breakfast',
    'lunch', 'dinner', 'meal', '=ate', '=eat', 'eaten', 'eating', 'food', 'roti', 'paratha', 'parantha', 'chawal',
    'rice', '=dal', '=daal', 'khichdi', 'khichadi', 'daliya', 'dalia', 'soup', 'idli', 'upma', 'poha', 'fruit',
    '=phal', 'biscuit', 'खाना', 'खाया', 'खायी', 'खाई', 'खाए', 'खाये', 'नाश्ता', 'नाश्ते', 'रोटी', 'पराठा',
    'परांठा', 'चावल', '=दाल', 'खिचड़ी', 'खिचडी', 'दलिया', 'सूप', 'पोहा', 'उपमा', '=फल', 'बिस्किट', 'जेवण',
    'जेवल', 'खाल्ल', '=भात', 'पोळी', 'भाकरी', 'भोजन'],
  water: ['paani', '=pani', 'water', 'juice', '=chai', '=tea', 'doodh', 'milk', 'fluid', 'liquid', 'drank',
    '=drink', 'piya', 'piyi', 'पानी', 'पाणी', 'जूस', '=चाय', 'दूध', 'पिया', 'पियी', 'प्यायल', 'प्याय'],
  meds: ['goli', 'dawai', 'dawa', 'davai', '=dava', 'medicine', 'tablet', 'insulin', 'injection', 'capsule',
    'गोली', 'गोलियां', 'गोलियाँ', 'दवाई', '=दवा', 'दवाइ', 'दवाए', 'इंसुलिन', 'इन्सुलिन', 'इंजेक्शन', 'गोळी',
    'गोळ्या', 'औषध'],
  urine: ['peshab', 'pishab', 'pesaab', '=susu', 'urine', 'urinat', '=pee', '=peed', 'पेशाब', 'पेसाब', 'पिशाब',
    'सुसु', 'लघवी', 'मूत्र'],
  stool: ['potty', 'latrine', 'latrin', 'stool', '=motion', 'motions', 'shauch', 'sandas', 'पॉटी', 'पोटी',
    'लैट्रिन', 'लेट्रिन', 'शौच', '=मल', 'संडास', '=शी'],
  sleep: ['neend', 'nind', 'sleep', 'slept', 'soyi', 'soye', 'नींद', 'नीन्द', 'झोप', 'सोई', 'सोयी', 'सोए',
    'सोये', 'jagi', 'jaagi', 'जागी', 'जागत', 'जाग'],
  confusion: ['uljhan', 'uljhi', 'confus', 'disorient', 'gondhal', 'behki', 'bahki', 'ajeeb', 'bhram',
    'उलझन', 'उलझी', 'उलझे', 'गोंधळ', 'बहकी', 'बहक', 'अजीब', 'भ्रम'],
  recognise: ['pehchan', 'pehchaan', 'pahchan', 'pahchaan', 'recogni', 'पहचान', 'पहचाना', 'ओळख'],
  drowsy: ['drowsy', 'unresponsive', 'unconscious', 'behosh', '=sust', 'lethargic', 'बेहोश', 'सुस्त', 'ऊंघ',
    'उनींद', 'बेशुद्ध', 'ग्लानी', 'गुंगी'],
  responds: ['jawab', 'react', 'respond', 'होश', 'जवाब', 'प्रतिसाद'],
  agitated: ['gussa', 'gusse', 'chidchid', 'agitat', 'restless', 'bechain', 'ghabra', 'चिड़चिड', 'चिडचिड',
    'गुस्सा', 'गुस्से', 'बेचैन', 'घबरा', 'अस्वस्थ'],
  moodGood: ['khush', 'happy', 'cheerful', 'muskura', 'hans', 'खुश', 'हंस', 'हँस', 'मुस्कुरा', 'प्रसन्न',
    'आनंद', 'हसत', 'मजेत'],
  moodLow: ['udaas', 'udas', '=sad', 'dukhi', 'उदास', 'दुखी', 'रोई', 'रडल'],
  fall: ['=gir', 'giri', 'gire', 'gir gayi', '=fell', '=fall', 'fallen', 'slipped', 'phisal', 'गिर', 'गिरी',
    'गिरे', 'फिसल', 'पडल', 'घसरल'],
  skin: ['laali', '=lali', 'redness', 'chhala', 'chaala', 'ghaav', '=ghav', 'sore', 'wound', 'bedsore', 'लाली',
    'लालसर', 'छाला', 'छाले', 'घाव', 'जखम', 'फोड'],
  chest: ['seena', 'seene', '=sina', 'chhati', 'chest', 'छाती', 'सीना', 'सीने'],
  pain: ['dard', 'pain', 'dukh', '=ache', 'aching', 'दर्द', 'दुख', 'वेदना'],
  breath: ['saans', '=sans', '=saas', 'breath', 'श्वास', 'सांस', 'साँस', 'धाप', 'हांफ', 'हाँफ', 'haanf'],
  vomit: ['ulti', 'ultee', 'vomit', 'उल्टी', 'उलटी', 'ओकारी', 'okari'],
  seizure: ['daura', 'fits', 'seizure', 'convuls', 'jhatke', 'jhatka', 'mirgi', 'झटके', 'झटका', 'दौरा', 'आकडी',
    'मिर्गी'],
  fever: ['bukhar', 'bukhaar', 'fever', 'temperature', '=temp', 'tapman', '=ताप', 'बुखार', 'बुख़ार', 'तापमान'],
};

const MOD = {
  neg: ['=nahi', '=nahin', '=nai', '=nhi', '=no', '=not', '=never', '=didnt', "=didn't", '=dont', "=don't",
    '=hasnt', "=hasn't", '=नहीं', '=नही', '=नाही', '=मत', '=नको', '=नाहीत', '=without', '=bina', '=बिना'],
  full: ['=poora', '=pura', '=full', '=all', '=sab', '=सब', '=पूरा', '=पूर्ण', '=सगळं', '=सगळे', '=संपूर्ण',
    '=properly', '=well', '=व्यवस्थित'],
  half: ['aadha', '=adha', 'aadhi', '=adhi', '=half', 'आधा', 'आधी', 'अर्ध'],
  little: ['thoda', 'thodi', '=little', '=bit', '=kam', '=less', 'थोड़', 'थोड', '=कम', '=जरा', '=jara'],
  refuse: ['=mana', 'refus', '=मना', 'इनकार', 'inkaar'],
  missed: ['miss', 'bhool', 'bhul', 'forgot', 'forget', 'chhoot', 'chhut', 'skip', 'भूल', 'छूट', 'विसर', 'राहिल',
    'राहून'],
  sleepGood: ['achhi', 'acchi', 'achchi', '=good', '=well', 'theek', '=thik', 'gehri', 'aaram', 'अच्छी', 'अच्छे',
    'ठीक', 'चांगली', 'चांगली', 'शांत', 'गहरी', 'आराम'],
  sleepPoor: ['=kam', 'thodi', 'bechain', '=poor', 'badly', 'disturb', 'kharab', 'jagi', 'jaagi', '=कम', 'थोड़',
    'बेचैन', 'खराब', 'जागी', 'जागत', 'जाग'],
  glass: ['glass', 'gilas', '=cup', 'cups', 'ग्लास', 'गिलास', '=कप'],
  litre: ['litre', 'liter', 'लीटर', 'लिटर'],
  hours: ['ghant', 'hour', '=hrs', '=hr', 'घंट', '=तास', 'तासा'],
  days: ['=din', 'dino', '=days', '=day', '=दिन', 'दिनों', 'दिवस'],
  black: ['=kali', '=kaali', '=kala', '=kaala', 'black', 'काली', 'काला', 'काळी', 'काळा'],
  blood: ['khoon', 'blood', 'खून', 'रक्त', '=rakt'],
  head: ['=sir', '=sar', '=head', 'डोक', '=सिर', '=सर', 'माथ', 'matha', 'forehead'],
  injury: ['=chot', 'injur', 'bleed', 'khoon', 'चोट', '=मार', 'लागल', 'जखम', 'खून', 'sujan', 'सूजन'],
  red: ['=laal', '=lal', '=red', 'लाल', 'लालसर'],
  back: ['peeth', 'peet', 'kamar', '=back', '=hip', 'hips', 'koolh', 'heel', 'edi', 'पीठ', 'कमर', 'कूल्ह', 'पाठ',
    'एड़ी', 'एडी', 'नितंब'],
  breathTrouble: ['phool', 'takleef', 'taklif', 'dikkat', 'problem', 'difficult', 'short', '=fast', '=tez',
    'tezz', 'ukhad', 'तकलीफ', 'दिक्कत', 'फूल', '=फुल', 'त्रास', 'तेज', 'उखड'],
  chestHeavy: ['dabav', 'heavy', 'tight', 'दबाव', 'भारी', 'जकड'],
};

const MEDICINE_TAGS = [
  [['=bp', 'बीपी', 'pressure', 'प्रेशर', 'रक्तदाब'], 'BP'],
  [['sugar', 'shugar', 'शुगर', 'शूगर', 'साखर', 'diabet', 'मधुमेह', 'metformin'], 'sugar'],
  [['insulin', 'इंसुलिन', 'इन्सुलिन'], 'insulin'],
  [['thyroid', 'थायराइड'], 'thyroid'],
  [['neend', 'नींद', 'झोप', 'sleep'], 'sleep'],
  [['dard', 'दर्द', 'pain'], 'pain'],
];

const PAIN_PLACES = [
  [['=sir', '=sar', '=head', 'सिर', 'डोक'], 'head'],
  [['=pet', 'stomach', 'tummy', 'पेट', 'पोट'], 'stomach'],
  [['ghutn', 'knee', 'घुटन', 'गुडघ'], 'knee'],
  [['kamar', '=back', 'peeth', 'कमर', 'पीठ', 'पाठ'], 'back'],
  [['=pair', '=leg', 'legs', '=टांग', 'पैर', 'पाय'], 'leg'],
  [['haath', '=hath', '=arm', '=hand', 'हाथ', 'हात'], 'arm'],
];

const BARRIERS = new Set(['|', 'aur', 'और', 'आणि', 'and', 'then', 'phir', 'fir', 'फिर', 'lekin', 'लेकिन',
  'but', 'पण', 'magar', 'मगर', 'also', 'तथा', 'तसेच', 'पर']);

const NUMBER_WORDS = {
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
  'दस': 10, 'बारह': 12, 'दोन': 2, 'पाच': 5, 'सहा': 6, 'नऊ': 9, 'दहा': 10, 'बारा': 12, 'डेढ़': 1.5, 'डेढ': 1.5,
  'ढाई': 2.5, 'दीड': 1.5, 'अडीच': 2.5,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  barah: 12, dedh: 1.5, dhai: 2.5, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, twelve: 12, half: 0.5,
};

// ---------------------------------------------------------------------------
// Helpers

function matchWord(token, keyword) {
  if (keyword.startsWith('=')) return token === keyword.slice(1);
  if (keyword.includes(' ')) return false;
  return token.startsWith(keyword);
}

function matchesAny(token, list) {
  return list.some((k) => matchWord(token, k));
}

export function normalise(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String('०१२३४५६७८९'.indexOf(d)))
    .replace(/(\d+)\s*(?:point|पॉइंट|प्वाइंट|दशमलव)\s*(\d)/g, '$1.$2')
    .replace(/[“”"'`]/g, (c) => (c === "'" ? "'" : ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenise(text) {
  const marked = normalise(text).replace(/[.,;:!?।|\n]+/g, ' | ');
  const raw = marked.split(/[\s()\-–—/]+/).filter(Boolean);
  // Number words become digits only when a unit follows (do glass -> 2 glass),
  // so that words like "do" (give) are left alone.
  const units = [...MOD.glass, ...MOD.litre, ...MOD.hours, ...MOD.days];
  return raw.map((tok, i) => {
    if (tok in NUMBER_WORDS && raw[i + 1] && matchesAny(raw[i + 1], units)) return String(NUMBER_WORDS[tok]);
    return tok;
  });
}

function numberIn(tokens) {
  for (const t of tokens) {
    const m = /^(\d+(?:\.\d+)?)$/.exec(t);
    if (m) return Number(m[1]);
  }
  return null;
}

function numberBefore(tokens, unitList) {
  for (let i = 1; i < tokens.length; i += 1) {
    if (matchesAny(tokens[i], unitList) && /^\d+(?:\.\d+)?$/.test(tokens[i - 1])) return Number(tokens[i - 1]);
  }
  return null;
}

function findHits(tokens) {
  const hits = [];
  tokens.forEach((tok, i) => {
    for (const [cat, list] of Object.entries(CATEGORIES)) {
      if (matchesAny(tok, list)) hits.push({ cat, i });
    }
  });
  return hits;
}

// Tokens around a hit, stopping at sentence breaks, joining words, or a word of
// another category so that "pani piya peshab nahi hua" keeps the "nahi" with
// urine and not with water.
function windowFor(tokens, hits, hit, back = 3, fwd = 4) {
  const otherAt = new Set(hits.filter((h) => h.cat !== hit.cat).map((h) => h.i));
  const out = [];
  for (let j = hit.i - 1, n = 0; j >= 0 && n < back; j -= 1, n += 1) {
    if (BARRIERS.has(tokens[j]) || otherAt.has(j)) break;
    out.unshift(tokens[j]);
  }
  out.push(tokens[hit.i]);
  for (let j = hit.i + 1, n = 0; j < tokens.length && n < fwd; j += 1, n += 1) {
    if (BARRIERS.has(tokens[j]) || otherAt.has(j)) break;
    out.push(tokens[j]);
  }
  return out;
}

// A wider window that ignores other categories (used for pairs such as
// chest + pain, fall + head injury).
function wideWindow(tokens, i, span = 4) {
  const out = [];
  for (let j = Math.max(0, i - span); j <= Math.min(tokens.length - 1, i + span); j += 1) {
    if (tokens[j] === '|') {
      if (j < i) out.length = 0; else break;
    } else {
      out.push(tokens[j]);
    }
  }
  return out;
}

const has = (win, list) => win.some((t) => matchesAny(t, list));

const FOOD_RANK = { none: 0, little: 1, half: 2, full: 3 };

// ---------------------------------------------------------------------------
// Vital signs are read from the whole sentence with patterns, because speech
// recognisers usually return them as digits.

// Words that must not sit between a vital's name and its number; otherwise
// "BP ki goli di, sugar 240" would read as a BP of 240.
const GAP_BLOCKERS = /goli|गोली|गोळी|tablet|dawa|दवा|medicine|औषध|sugar|shugar|शुगर|साखर|glucose|oxygen|ऑक्सी|spo2|pulse|पल्स|bukhar|बुखार|ताप|temp|\bbp\b|बीपी/;

function vital(s, nameRe, valueRe = '(\\d{2,3}(?:\\.\\d)?)') {
  const re = new RegExp(`(?:${nameRe})(\\D{0,16}?)${valueRe}`, 'g');
  let m;
  while ((m = re.exec(s))) {
    if (!GAP_BLOCKERS.test(m[1])) return m;
  }
  return null;
}

function readVitals(text, f) {
  const s = normalise(text);
  const bp = vital(s, '\\bbp\\b|बीपी|बी पी|blood pressure|ब्लड प्रेशर|रक्तदाब',
    '(\\d{2,3})(?:\\s*(?:\\/|by|बाय|over|पर|ऑन|on)\\s*(\\d{2,3}))?');
  const loose = /(\d{2,3})\s*(?:\/|\bby\b|बाय|\bover\b)\s*(\d{2,3})/.exec(s);
  if (bp) {
    const sys = Number(bp[2]);
    const dia = bp[3] ? Number(bp[3]) : null;
    if (sys >= 60 && sys <= 260) {
      f.bpSys = sys;
      if (dia && dia >= 30 && dia <= 160) f.bpDia = dia;
    }
  } else if (loose && Number(loose[1]) >= 70 && Number(loose[1]) <= 260
    && Number(loose[2]) >= 30 && Number(loose[2]) <= 160) {
    f.bpSys = Number(loose[1]);
    f.bpDia = Number(loose[2]);
  }
  const sugar = vital(s, 'sugar|shugar|शुगर|शूगर|साखर|glucose|ग्लूकोज|ग्लुकोज');
  if (sugar) {
    const v = Number(sugar[2]);
    if (v >= 20 && v <= 700) f.sugar = v;
  }
  const spo2 = vital(s, 'oxygen|ऑक्सीजन|ऑक्सिजन|spo2|sp o2|saturation|सैचुरेशन|सॅच्युरेशन');
  if (spo2) {
    const v = Number(spo2[2]);
    if (v >= 50 && v <= 100) f.spo2 = v;
  }
  const pulse = vital(s, 'pulse|पल्स|नाड़ी|नाडी|धड़कन|धडकन|heart rate|हार्ट रेट');
  if (pulse) {
    const v = Number(pulse[2]);
    if (v >= 25 && v <= 220) f.pulse = v;
  }
  const temp = vital(s, 'bukhar|bukhaar|fever|temperature|\\btemp\\b|tapman|बुखार|बुख़ार|तापमान|ताप');
  if (temp) {
    const v = Number(temp[2]);
    if (v >= 30 && v <= 45) f.tempF = Math.round((v * 9 / 5 + 32) * 10) / 10;
    else if (v >= 90 && v <= 110) f.tempF = v;
  }
}

// ---------------------------------------------------------------------------

export function parseUpdate(text) {
  const f = emptyFields();
  const tokens = tokenise(text);
  const hits = findHits(tokens);
  const foodSeen = [];
  let foodMentioned = false;
  const medTags = new Set();
  const chestHits = new Set();

  for (const hit of hits.filter((h) => h.cat === 'chest')) {
    const wide = wideWindow(tokens, hit.i, 3);
    if (has(wide, CATEGORIES.pain) || has(wide, MOD.chestHeavy)) {
      f.chestPain = !has(wide, MOD.neg);
      tokens.forEach((t, j) => { if (Math.abs(j - hit.i) <= 3 && matchesAny(t, CATEGORIES.pain)) chestHits.add(j); });
    }
  }

  for (const hit of hits) {
    const win = windowFor(tokens, hits, hit);
    const neg = has(win, MOD.neg);
    switch (hit.cat) {
      case 'food': {
        foodMentioned = true;
        if (neg || has(win, MOD.refuse)) foodSeen.push('none');
        else if (has(win, MOD.half)) foodSeen.push('half');
        else if (has(win, MOD.little)) foodSeen.push('little');
        else if (has(win, MOD.full)) foodSeen.push('full');
        break;
      }
      case 'water': {
        const n = numberBefore(win, MOD.glass);
        const litres = numberBefore(win, MOD.litre);
        if (neg) { f.drank = false; f.fluidsLow = true; break; }
        f.drank = true;
        if (n != null && n > 0 && n <= 20) f.waterGlasses = Math.max(f.waterGlasses || 0, n);
        else if (litres != null && litres > 0 && litres <= 5) f.waterGlasses = Math.max(f.waterGlasses || 0, Math.round(litres * 4));
        if (has(win, MOD.little)) f.fluidsLow = true;
        break;
      }
      case 'meds': {
        // Which medicine: "BP ki goli", "sugar ki dawai", "insulin ka injection".
        const before = tokens.slice(Math.max(0, hit.i - 3), hit.i + 1).filter((t) => t !== '|');
        for (const [list, tag] of MEDICINE_TAGS) if (has(before, list)) medTags.add(tag);
        if (neg || has(win, MOD.missed)) f.medicines = 'missed';
        else if (f.medicines !== 'missed') f.medicines = 'given';
        break;
      }
      case 'urine': {
        if (neg) {
          f.urine = 'no';
          const h = numberBefore(wideWindow(tokens, hit.i, 5), MOD.hours);
          if (h != null) f.noUrineHours = h;
        } else if (f.urine !== 'no') {
          f.urine = 'yes';
        }
        break;
      }
      case 'stool': {
        const wide = wideWindow(tokens, hit.i, 4);
        if (has(wide, MOD.black)) f.blackStool = true;
        if (neg) {
          f.stool = 'no';
          const d = numberBefore(wide, MOD.days);
          if (d != null) f.noStoolDays = d;
        } else if (f.stool !== 'no') {
          f.stool = 'yes';
        }
        break;
      }
      case 'sleep': {
        const awake = matchesAny(tokens[hit.i], ['jagi', 'jaagi', 'जागी', 'जागत', 'जाग']);
        if (awake || neg || has(win, MOD.sleepPoor)) f.sleep = 'poor';
        else if (has(win, MOD.sleepGood) && f.sleep !== 'poor') f.sleep = 'good';
        break;
      }
      case 'confusion':
        f.confusion = !neg;
        break;
      case 'recognise':
        if (neg) f.confusion = true;
        break;
      case 'drowsy':
        f.drowsy = !neg;
        break;
      case 'responds':
        if (neg) f.drowsy = true;
        break;
      case 'agitated':
        if (!neg) f.agitated = true;
        break;
      case 'moodGood':
        if (!neg) f.mood = 'good';
        break;
      case 'moodLow':
        if (!neg) f.mood = 'low';
        break;
      case 'fall': {
        if (neg) { if (f.fall !== true) f.fall = false; break; }
        f.fall = true;
        const wide = wideWindow(tokens, hit.i, 5);
        if (has(wide, MOD.head) && (has(wide, MOD.injury) || has(wide, CATEGORIES.pain))) f.headInjury = true;
        break;
      }
      case 'skin': {
        if (neg) { if (f.skinRedness !== true) f.skinRedness = false; break; }
        const tok = tokens[hit.i];
        if (matchesAny(tok, ['laali', '=lali', 'redness', 'लाली', 'लालसर'])) f.skinRedness = true;
        else f.wound = true;
        break;
      }
      case 'pain': {
        if (chestHits.has(hit.i)) break;
        if (neg) { if (f.pain !== true) f.pain = false; break; }
        f.pain = true;
        const wide = wideWindow(tokens, hit.i, 3);
        for (const [list, place] of PAIN_PLACES) if (has(wide, list)) { f.painWhere = place; break; }
        break;
      }
      case 'breath': {
        const strong = matchesAny(tokens[hit.i], ['धाप', 'हांफ', 'हाँफ', 'haanf', 'breathless']);
        if (neg) { f.breathless = false; break; }
        if (strong || has(wideWindow(tokens, hit.i, 3), MOD.breathTrouble)) f.breathless = true;
        break;
      }
      case 'vomit': {
        if (neg) { if (f.vomiting !== true) f.vomiting = false; break; }
        f.vomiting = true;
        if (has(wideWindow(tokens, hit.i, 4), MOD.blood)) f.vomitBlood = true;
        break;
      }
      case 'seizure':
        f.seizure = !neg;
        break;
      case 'fever':
        f.fever = !neg;
        break;
      default:
        break;
    }
  }

  if (foodMentioned) {
    f.food = foodSeen.length
      ? foodSeen.reduce((a, b) => (FOOD_RANK[a] <= FOOD_RANK[b] ? a : b))
      : 'ate';
  }
  if (medTags.size) f.medicineNote = [...medTags].join(', ');

  // Skin redness said as "red" next to the back or hips.
  tokens.forEach((t, i) => {
    if (matchesAny(t, MOD.red) && has(wideWindow(tokens, i, 3), MOD.back)) f.skinRedness = true;
  });

  const s = normalise(text);
  if (/(uth nahi|uth nahin|उठ नहीं|उठ नही|उठता येत नाही|उठू शकत नाही|can'?t get up|cannot get up|unable to get up|could not get up)/.test(s)) {
    f.cannotGetUp = true;
  }
  if (/(saans (?:theek|thik)|सांस ठीक|साँस ठीक|breathing (?:is )?(?:fine|normal|ok))/.test(s) && f.breathless !== true) {
    f.breathless = false;
  }

  readVitals(text, f);
  if (f.tempF != null && f.tempF >= 100) f.fever = true;
  return f;
}

// Merge a correction into an existing draft: anything the correction mentions
// replaces the old value, everything else is kept.
export function mergeFields(base, patch) {
  const out = { ...emptyFields(), ...base };
  for (const k of FIELD_KEYS) {
    if (patch[k] !== null && patch[k] !== undefined) out[k] = patch[k];
  }
  return out;
}

const YES = ['haan', '=han', '=ha', '=haa', 'haanji', '=yes', '=yeah', '=yep', '=ok', '=okay', 'theek', '=thik',
  'sahi', 'correct', '=right', '=ho', '=hoy', 'होय', '=हो', 'हाँ', 'हां', '=हा', '=जी', 'ठीक', 'सही', 'बरोबर',
  'barobar', 'hua', 'हुआ', 'हुई', 'झाली', 'झाला', '=di', '=दी', 'दिली', 'दिया', 'piya', 'पिया', 'प्यायल', 'done'];
const NO = [...MOD.neg, 'galat', 'गलत', 'wrong', 'चूक', 'नहीं'];

// 'yes' | 'no' | null
export function parseYesNo(text) {
  const tokens = tokenise(text).filter((t) => t !== '|');
  if (!tokens.length) return null;
  if (tokens.some((t) => matchesAny(t, NO))) return 'no';
  if (tokens.some((t) => matchesAny(t, YES))) return 'yes';
  return null;
}

// Counts how many fields were filled; used to tell "nothing understood" apart
// from a real update.
export function filledCount(fields) {
  return FIELD_KEYS.filter((k) => fields[k] !== null && fields[k] !== undefined).length;
}

// ---------------------------------------------------------------------------
// Validation for fields that come from the AI or from the browser: unknown
// keys are dropped, wrong types and out-of-range numbers become null.

const ENUMS = {
  food: ['full', 'half', 'little', 'none', 'ate'],
  medicines: ['given', 'missed'],
  urine: ['yes', 'no'],
  stool: ['yes', 'no'],
  sleep: ['good', 'poor'],
  mood: ['good', 'low'],
  painWhere: ['head', 'stomach', 'knee', 'back', 'leg', 'arm'],
};
const RANGES = {
  waterGlasses: [0, 30], noUrineHours: [1, 72], noStoolDays: [1, 30], bpSys: [50, 280], bpDia: [20, 180],
  sugar: [15, 800], tempF: [90, 110], spo2: [40, 100], pulse: [20, 250],
};

export function sanitizeFields(input) {
  const out = emptyFields();
  if (!input || typeof input !== 'object') return out;
  for (const k of FIELD_KEYS) {
    const v = input[k];
    if (v === null || v === undefined || v === '') continue;
    if (ENUMS[k]) {
      if (typeof v === 'string' && ENUMS[k].includes(v)) out[k] = v;
    } else if (RANGES[k]) {
      const n = typeof v === 'number' ? v : Number(v);
      if (Number.isFinite(n) && n >= RANGES[k][0] && n <= RANGES[k][1]) out[k] = Math.round(n * 10) / 10;
    } else if (k === 'medicineNote') {
      if (typeof v === 'string') out[k] = v.slice(0, 60);
    } else if (typeof v === 'boolean') {
      out[k] = v;
    }
  }
  return out;
}

export const FIELD_SPEC = { ENUMS, RANGES };
