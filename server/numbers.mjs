// Spoken numbers to digits, for Hindi, Marathi, Bengali and English.
// Speech recognisers often write "शुगर दो सौ चालीस" or "BP one sixty by ninety"
// instead of digits. This turns such word runs into "240" and "160 by 90".

const HI = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस',
  'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस', 'बीस',
  'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस',
  'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस',
  'इकतालीस', 'बयालीस', 'तैंतालीस', 'चौवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास',
  'इक्यावन', 'बावन', 'तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ', 'साठ',
  'इकसठ', 'बासठ', 'तिरेसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर',
  'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी', 'अस्सी',
  'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी', 'नब्बे',
  'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

const MR = [
  'शून्य', 'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ', 'दहा',
  'अकरा', 'बारा', 'तेरा', 'चौदा', 'पंधरा', 'सोळा', 'सतरा', 'अठरा', 'एकोणीस', 'वीस',
  'एकवीस', 'बावीस', 'तेवीस', 'चोवीस', 'पंचवीस', 'सव्वीस', 'सत्तावीस', 'अठ्ठावीस', 'एकोणतीस', 'तीस',
  'एकतीस', 'बत्तीस', 'तेहेतीस', 'चौतीस', 'पस्तीस', 'छत्तीस', 'सदतीस', 'अडतीस', 'एकोणचाळीस', 'चाळीस',
  'एक्केचाळीस', 'बेचाळीस', 'त्रेचाळीस', 'चव्वेचाळीस', 'पंचेचाळीस', 'सेहेचाळीस', 'सत्तेचाळीस', 'अठ्ठेचाळीस', 'एकोणपन्नास', 'पन्नास',
  'एक्कावन्न', 'बावन्न', 'त्रेपन्न', 'चोपन्न', 'पंचावन्न', 'छप्पन्न', 'सत्तावन्न', 'अठ्ठावन्न', 'एकोणसाठ', 'साठ',
  'एकसष्ट', 'बासष्ट', 'त्रेसष्ट', 'चौसष्ट', 'पासष्ट', 'सहासष्ट', 'सदुसष्ट', 'अडुसष्ट', 'एकोणसत्तर', 'सत्तर',
  'एक्काहत्तर', 'बाहत्तर', 'त्र्याहत्तर', 'चौऱ्याहत्तर', 'पंच्याहत्तर', 'शहात्तर', 'सत्याहत्तर', 'अठ्ठ्याहत्तर', 'एकोणऐंशी', 'ऐंशी',
  'एक्याऐंशी', 'ब्याऐंशी', 'त्र्याऐंशी', 'चौऱ्याऐंशी', 'पंच्याऐंशी', 'शहाऐंशी', 'सत्त्याऐंशी', 'अठ्ठ्याऐंशी', 'एकोणनव्वद', 'नव्वद',
  'एक्याण्णव', 'ब्याण्णव', 'त्र्याण्णव', 'चौऱ्याण्णव', 'पंच्याण्णव', 'शहाण्णव', 'सत्त्याण्णव', 'अठ्ठ्याण्णव', 'नव्व्याण्णव',
];

// Bengali 0-99.
const BN = [
  'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', null, 'দশ',
  'এগারো', 'বারো', 'তেরো', 'চোদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ', 'কুড়ি',
  'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ', 'তিরিশ',
  'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ', 'চল্লিশ',
  'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ', 'পঞ্চাশ',
  'একান্ন', 'বাহান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট', 'ষাট',
  'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর', 'সত্তর',
  'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি', 'আশি',
  'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'অষ্টাশি', 'ঊননব্বই', 'নব্বই',
  'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই',
];
// (9, "নয়", is left out on purpose: it also means "is not".)

// Bengali letters with a nukta have two Unicode spellings (য় as one code point
// or as য + ়). Text and word lists are brought to the same spelling.
export function bnFix(text) {
  return String(text).replace(/\u09DF/g, '\u09AF\u09BC').replace(/\u09DC/g, '\u09A1\u09BC').replace(/\u09DD/g, '\u09A2\u09BC');
}

const EN_SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

// Hindi as written in Roman script (Hinglish speech recognition).
const ROMAN = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chah: 6, saat: 7, aath: 8, nau: 9,
  das: 10, gyarah: 11, barah: 12, baarah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17,
  atharah: 18, unnis: 19, bees: 20, pachees: 25, tees: 30, paintis: 35, chalis: 40, chaalis: 40,
  paintalis: 45, pachas: 50, pachaas: 50, pachpan: 55, saath: 60, painsath: 65, sattar: 70, pachhattar: 75,
  assi: 80, pachasi: 85, nabbe: 90, nabbey: 90, pachanve: 95,
};

const WORDS = new Map();
HI.forEach((w, i) => WORDS.set(w, i));
MR.forEach((w, i) => { if (!WORDS.has(w)) WORDS.set(w, i); });
BN.forEach((w, i) => { if (w) WORDS.set(bnFix(w), i); });
EN_SMALL.forEach((w, i) => WORDS.set(w, i));
for (const [w, n] of Object.entries(EN_TENS)) WORDS.set(w, n);
for (const [w, n] of Object.entries(ROMAN)) WORDS.set(w, n);
// Common spelling variants.
for (const [w, n] of Object.entries({
  'पांच': 5, 'छः': 6, 'छे': 6, 'पन्द्रह': 15, 'चवालीस': 44, 'सड़सठ': 67, 'अठासी': 88, 'अट्ठासी': 88, 'नब्बें': 90,
  'दोनशे': 200, 'तीनशे': 300, 'चारशे': 400, 'पाचशे': 500,
  'দু': 2, 'ছ': 6, 'বিশ': 20, 'ত্রিশ': 30, 'উনিশ': 19, 'উনত্রিশ': 29, 'উনচল্লিশ': 39, 'উনপঞ্চাশ': 49, 'উনষাট': 59,
  'উনসত্তর': 69, 'উনআশি': 79, 'উননব্বই': 89,
  'একশো': 100, 'একশ': 100, 'দুশো': 200, 'দুইশো': 200, 'তিনশো': 300, 'চারশো': 400, 'পাঁচশো': 500,
  'দেড়শো': 150, 'আড়াইশো': 250,
})) WORDS.set(bnFix(w), n);

const HUNDRED = new Set(['सौ', 'sau', 'so', 'hundred', 'शंभर', 'शे', 'শো', 'শ']);
const FRACTION_HUNDREDS = { 'डेढ़': 150, 'डेढ': 150, dedh: 150, 'ढाई': 250, dhai: 250, 'दीडशे': 150, 'अडीचशे': 250 };

function valueOf(word) {
  return WORDS.has(word) ? WORDS.get(word) : null;
}

// Converts runs of number words inside a token list. Returns a new list.
export function wordsToDigits(tokens) {
  const out = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    // "डेढ़ सौ" = 150, "ढाई सौ" = 250, and the Marathi one-word forms.
    if (t in FRACTION_HUNDREDS && (HUNDRED.has(tokens[i + 1]) || t.endsWith('शे'))) {
      out.push(String(FRACTION_HUNDREDS[t]));
      i += t.endsWith('शे') ? 1 : 2;
      continue;
    }
    const first = valueOf(t);
    const startsRun = first !== null || (HUNDRED.has(t) && t !== 'so' && t !== 'शे');
    if (!startsRun) { out.push(t); i += 1; continue; }

    let total = 0;
    let current = 0;
    let used = 0;
    let lastSmall = null; // for "one sixty" = 160
    while (i + used < tokens.length) {
      const w = tokens[i + used];
      const v = valueOf(w);
      if (HUNDRED.has(w) && (used > 0 || (w !== 'so' && w !== 'शे'))) {
        current = (current || 1) * 100;
        total += current;
        current = 0;
        lastSmall = null;
        used += 1;
      } else if (v !== null) {
        if (lastSmall !== null && lastSmall < 10 && v >= 10 && v < 100 && total === 0) {
          // "one sixty" / "two forty": spoken short form of 160 / 240
          current = lastSmall * 100 + v;
          lastSmall = null;
        } else if (current >= 100 && (current % 100 === 0 ? v < 100 : current % 50 === 0 && v < 50)) {
          current += v; // "दोनशे चाळीस", "দুশো চল্লিশ" = 240
        } else if (current && current < 10 && v < 10) {
          break; // "two three" is two numbers, not 23
        } else if (current % 100 >= 20 && current % 10 === 0 && v < 10) {
          current += v; // "forty two"
        } else if (current) {
          break;
        } else {
          current = v;
          lastSmall = v < 10 ? v : null;
        }
        used += 1;
      } else if ((w === 'and' || w === 'और') && total && valueOf(tokens[i + used + 1]) !== null) {
        used += 1; // "one hundred and sixty"
      } else {
        break;
      }
    }
    const value = total + current;
    if (used === 0) { out.push(t); i += 1; continue; }
    out.push(String(value));
    i += used;
  }
  return out;
}
