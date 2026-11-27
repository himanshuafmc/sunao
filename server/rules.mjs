// Sunao safety rules.
// Fixed, readable rules decide every alert. The AI never decides severity.
// Alerts say who to call and what to do; they never name a diagnosis.
//   red   = call the family now, and the doctor or 108
//   amber = tell the family today

const PLACES = {
  head: { en: 'head', hi: 'सिर', mr: 'डोके', bn: 'মাথা' },
  stomach: { en: 'stomach', hi: 'पेट', mr: 'पोट', bn: 'পেট' },
  knee: { en: 'knee', hi: 'घुटना', mr: 'गुडघा', bn: 'হাঁটু' },
  back: { en: 'back', hi: 'कमर', mr: 'कंबर', bn: 'কোমর' },
  leg: { en: 'leg', hi: 'पैर', mr: 'पाय', bn: 'পা' },
  arm: { en: 'arm', hi: 'हाथ', mr: 'हात', bn: 'হাত' },
};

// Each rule: when(fields) -> value or false. The value fills {v} in the text.
export const RULES = [
  // ---------------- red ----------------
  {
    code: 'fall-serious', level: 'red',
    when: (f) => f.fall === true && (f.headInjury === true || f.cannotGetUp === true),
    bn: ['পড়ে গেছেন: মাথায় চোট বা উঠতে পারছেন না', 'একা তুলবেন না। এখনই 108 আর পরিবারকে ফোন করুন।'],
    en: ['Fall: head injury or cannot get up', 'Do not lift her alone. Call 108 and the family now.'],
    hi: ['गिरीं: सिर में चोट या उठ नहीं पा रहीं', 'अकेले मत उठाइए। अभी 108 और परिवार को फ़ोन कीजिए।'],
    mr: ['पडल्या: डोक्याला मार किंवा उठता येत नाही', 'एकट्याने उचलू नका. आत्ता 108 आणि कुटुंबाला फोन करा.'],
  },
  {
    code: 'chest-pain', level: 'red',
    when: (f) => f.chestPain === true,
    bn: ['বুকে ব্যথা', 'এখনই 108-এ ফোন করুন। ওঁকে বসিয়ে শান্ত রাখুন।'],
    en: ['Chest pain', 'Call 108 now. Keep her sitting up and calm.'],
    hi: ['छाती में दर्द', 'अभी 108 पर फ़ोन कीजिए। उन्हें बैठाकर शांत रखिए।'],
    mr: ['छातीत दुखणे', 'आत्ता 108 ला फोन करा. त्यांना बसवून शांत ठेवा.'],
  },
  {
    code: 'breathless', level: 'red',
    when: (f) => f.breathless === true,
    bn: ['শ্বাসকষ্ট', 'সোজা করে বসান। এখনই ডাক্তার বা 108-এ ফোন করুন।'],
    en: ['Difficulty breathing', 'Sit her upright. Call the doctor or 108 now.'],
    hi: ['सांस लेने में तकलीफ़', 'उन्हें सीधा बैठाइए। अभी डॉक्टर या 108 को फ़ोन कीजिए।'],
    mr: ['श्वास घ्यायला त्रास', 'त्यांना सरळ बसवा. आत्ता डॉक्टर किंवा 108 ला फोन करा.'],
  },
  {
    code: 'drowsy', level: 'red',
    when: (f) => f.drowsy === true,
    bn: ['খুব ঝিমিয়ে আছেন বা সাড়া দিচ্ছেন না', 'এখনই 108 আর পরিবারকে ফোন করুন। পারলে সুগার দেখুন।'],
    en: ['Very drowsy or not responding', 'Call 108 and the family now. Check her sugar if you can.'],
    hi: ['बहुत सुस्त या जवाब नहीं दे रहीं', 'अभी 108 और परिवार को फ़ोन कीजिए। हो सके तो शुगर जाँचिए।'],
    mr: ['खूप सुस्त किंवा प्रतिसाद देत नाहीत', 'आत्ता 108 आणि कुटुंबाला फोन करा. शक्य असल्यास साखर तपासा.'],
  },
  {
    code: 'confusion', level: 'red',
    when: (f) => f.confusion === true,
    bn: ['হঠাৎ বিভ্রান্তি', 'এখনই পরিবার আর ডাক্তারকে ফোন করুন। পারলে সুগার দেখুন।'],
    en: ['New confusion', 'Call the family and the doctor now. Check her sugar if you can.'],
    hi: ['नई उलझन या भूलना', 'अभी परिवार और डॉक्टर को फ़ोन कीजिए। हो सके तो शुगर जाँचिए।'],
    mr: ['नवीन गोंधळ किंवा विसरणे', 'आत्ता कुटुंब आणि डॉक्टरांना फोन करा. शक्य असल्यास साखर तपासा.'],
  },
  {
    code: 'sugar-low', level: 'red',
    when: (f) => f.sugar != null && f.sugar < 70 && f.sugar,
    bn: ['সুগার খুব কম ({v})', 'গিলতে পারলে এখনই চিনি বা জুস দিন। পরিবার আর ডাক্তারকে ফোন করুন।'],
    en: ['Very low sugar ({v})', 'If she can swallow, give sugar or juice now. Call the family and the doctor.'],
    hi: ['शुगर बहुत कम ({v})', 'अगर निगल सकती हैं तो अभी चीनी या जूस दीजिए। परिवार और डॉक्टर को फ़ोन कीजिए।'],
    mr: ['साखर खूप कमी ({v})', 'गिळता येत असेल तर आत्ता साखर किंवा ज्यूस द्या. कुटुंब आणि डॉक्टरांना फोन करा.'],
  },
  {
    code: 'sugar-high', level: 'red',
    when: (f) => f.sugar != null && f.sugar > 300 && f.sugar,
    bn: ['সুগার খুব বেশি ({v})', 'এখনই ডাক্তারকে ফোন করুন। খেতে পারলে জল দিন।'],
    en: ['Very high sugar ({v})', 'Call the doctor now. Give water if she can drink.'],
    hi: ['शुगर बहुत ज़्यादा ({v})', 'अभी डॉक्टर को फ़ोन कीजिए। पी सकें तो पानी दीजिए।'],
    mr: ['साखर खूप जास्त ({v})', 'आत्ता डॉक्टरांना फोन करा. पिता येत असेल तर पाणी द्या.'],
  },
  {
    code: 'oxygen-low', level: 'red',
    when: (f) => f.spo2 != null && f.spo2 < 92 && `${f.spo2}%`,
    bn: ['অক্সিজেন কম ({v})', 'সোজা করে বসান। এখনই ডাক্তার বা 108-এ ফোন করুন।'],
    en: ['Low oxygen ({v})', 'Sit her upright. Call the doctor or 108 now.'],
    hi: ['ऑक्सीजन कम ({v})', 'उन्हें सीधा बैठाइए। अभी डॉक्टर या 108 को फ़ोन कीजिए।'],
    mr: ['ऑक्सिजन कमी ({v})', 'त्यांना सरळ बसवा. आत्ता डॉक्टर किंवा 108 ला फोन करा.'],
  },
  {
    code: 'bp-high', level: 'red',
    when: (f) => f.bpSys != null && f.bpSys > 180 && bpText(f),
    bn: ['বিপি খুব বেশি ({v})', '10 মিনিট বিশ্রাম দিয়ে আবার মাপুন। তখনও বেশি হলে এখনই ডাক্তারকে ফোন করুন।'],
    en: ['Very high BP ({v})', 'Let her rest 10 minutes and check again. If still high, call the doctor now.'],
    hi: ['बीपी बहुत ज़्यादा ({v})', '10 मिनट आराम कराके फिर नापिए। फिर भी ज़्यादा हो तो अभी डॉक्टर को फ़ोन कीजिए।'],
    mr: ['बीपी खूप जास्त ({v})', '10 मिनिटे विश्रांती देऊन पुन्हा तपासा. तरीही जास्त असेल तर आत्ता डॉक्टरांना फोन करा.'],
  },
  {
    code: 'bp-low', level: 'red',
    when: (f) => f.bpSys != null && f.bpSys < 90 && bpText(f),
    bn: ['বিপি খুব কম ({v})', 'শুইয়ে পা একটু উঁচু করে দিন। এখনই ডাক্তারকে ফোন করুন।'],
    en: ['Very low BP ({v})', 'Lay her flat and raise her legs. Call the doctor now.'],
    hi: ['बीपी बहुत कम ({v})', 'उन्हें लिटाकर पैर ऊपर रखिए। अभी डॉक्टर को फ़ोन कीजिए।'],
    mr: ['बीपी खूप कमी ({v})', 'त्यांना झोपवून पाय वर ठेवा. आत्ता डॉक्टरांना फोन करा.'],
  },
  {
    code: 'pulse', level: 'red',
    when: (f) => f.pulse != null && (f.pulse < 50 || f.pulse > 120) && f.pulse,
    bn: ['নাড়ি অস্বাভাবিক ({v})', 'এখনই ডাক্তারকে ফোন করুন।'],
    en: ['Unusual pulse ({v})', 'Call the doctor now.'],
    hi: ['धड़कन असामान्य ({v})', 'अभी डॉक्टर को फ़ोन कीजिए।'],
    mr: ['नाडी असामान्य ({v})', 'आत्ता डॉक्टरांना फोन करा.'],
  },
  {
    code: 'vomit-blood', level: 'red',
    when: (f) => f.vomitBlood === true,
    bn: ['বমিতে রক্ত', 'এখনই 108-এ ফোন করুন।'],
    en: ['Blood in vomit', 'Call 108 now.'],
    hi: ['उल्टी में खून', 'अभी 108 पर फ़ोन कीजिए।'],
    mr: ['उलटीत रक्त', 'आत्ता 108 ला फोन करा.'],
  },
  {
    code: 'black-stool', level: 'red',
    when: (f) => f.blackStool === true,
    bn: ['কালো পায়খানা', 'আজই ডাক্তারকে ফোন করুন। অপেক্ষা করবেন না।'],
    en: ['Black stool', 'Call the doctor today. Do not wait.'],
    hi: ['काली पॉटी', 'आज ही डॉक्टर को फ़ोन कीजिए, इंतज़ार मत कीजिए।'],
    mr: ['काळी शी', 'आजच डॉक्टरांना फोन करा, थांबू नका.'],
  },
  {
    code: 'no-urine-8h', level: 'red',
    when: (f) => f.noUrineHours != null && f.noUrineHours >= 8 && f.noUrineHours,
    bn: ['{v} ঘণ্টা প্রস্রাব হয়নি', 'খেতে পারলে জল দিন। এখনই ডাক্তারকে ফোন করুন।'],
    en: ['No urine for {v} hours', 'Offer water if she can drink. Call the doctor now.'],
    hi: ['{v} घंटे से पेशाब नहीं', 'पी सकें तो पानी दीजिए। अभी डॉक्टर को फ़ोन कीजिए।'],
    mr: ['{v} तास लघवी नाही', 'पिता येत असेल तर पाणी द्या. आत्ता डॉक्टरांना फोन करा.'],
  },
  {
    code: 'seizure', level: 'red',
    when: (f) => f.seizure === true,
    bn: ['খিঁচুনি', 'পাশ ফিরিয়ে শোয়ান। মুখে কিছু দেবেন না। এখনই 108-এ ফোন করুন।'],
    en: ['Fits or seizure', 'Turn her on her side. Put nothing in her mouth. Call 108 now.'],
    hi: ['दौरा या झटके', 'करवट पर लिटाइए, मुँह में कुछ मत डालिए। अभी 108 पर फ़ोन कीजिए।'],
    mr: ['झटके किंवा आकडी', 'कुशीवर झोपवा, तोंडात काहीही घालू नका. आत्ता 108 ला फोन करा.'],
  },
  {
    code: 'fever-high', level: 'red',
    when: (f) => f.tempF != null && f.tempF >= 103 && `${f.tempF}°F`,
    bn: ['বেশি জ্বর ({v})', 'এখনই ডাক্তারকে ফোন করুন। কুসুম গরম জলে গা মুছিয়ে দিন।'],
    en: ['High fever ({v})', 'Call the doctor now. Sponge her with lukewarm water.'],
    hi: ['तेज़ बुखार ({v})', 'अभी डॉक्टर को फ़ोन कीजिए। गुनगुने पानी से पोंछिए।'],
    mr: ['जास्त ताप ({v})', 'आत्ता डॉक्टरांना फोन करा. कोमट पाण्याने अंग पुसा.'],
  },
  // ---------------- amber ----------------
  {
    code: 'fall', level: 'amber',
    when: (f) => f.fall === true && f.headInjury !== true && f.cannotGetUp !== true,
    bn: ['পড়ে গিয়েছিলেন', 'ব্যথা বা ফোলা আছে কি না দেখুন। আজ পরিবারকে জানান।'],
    en: ['She had a fall', 'Check for pain or swelling. Tell the family today.'],
    hi: ['गिर गईं', 'दर्द या सूजन देखिए। आज परिवार को बताइए।'],
    mr: ['पडल्या', 'दुखणे किंवा सूज आहे का ते पहा. आज कुटुंबाला सांगा.'],
  },
  {
    code: 'ate-little', level: 'amber',
    when: (f) => f.food === 'none' || f.food === 'little',
    bn: ['খুব কম খেয়েছেন', 'অল্প অল্প নরম খাবার দিন। আজ পরিবারকে জানান।'],
    en: ['Ate very little', 'Offer small, soft meals. Tell the family today.'],
    hi: ['बहुत कम खाया', 'थोड़ा-थोड़ा नरम खाना दीजिए। आज परिवार को बताइए।'],
    mr: ['खूप कमी खाल्ले', 'थोडे-थोडे मऊ अन्न द्या. आज कुटुंबाला सांगा.'],
  },
  {
    code: 'drank-little', level: 'amber',
    when: (f) => f.fluidsLow === true || f.drank === false,
    bn: ['খুব কম জল খেয়েছেন', 'প্রতি ঘণ্টায় কয়েক চুমুক জল দিন। আজ পরিবারকে জানান।'],
    en: ['Drank very little', 'Offer a few sips every hour. Tell the family today.'],
    hi: ['पानी बहुत कम पिया', 'हर घंटे कुछ घूँट पानी दीजिए। आज परिवार को बताइए।'],
    mr: ['पाणी खूप कमी प्यायल्या', 'दर तासाला काही घोट पाणी द्या. आज कुटुंबाला सांगा.'],
  },
  {
    code: 'fever', level: 'amber',
    when: (f) => (f.tempF != null ? f.tempF >= 100 && f.tempF < 103 && `${f.tempF}°F` : f.fever === true && '—'),
    bn: ['জ্বর ({v})', 'কুসুম গরম জলে গা মুছিয়ে জল দিন। আজ পরিবারকে জানান; জ্বর না কমলে ডাক্তারকে ফোন করুন।'],
    en: ['Fever ({v})', 'Sponge with lukewarm water and give fluids. Tell the family today; call the doctor if it stays.'],
    hi: ['बुखार ({v})', 'गुनगुने पानी से पोंछिए, पानी दीजिए। आज परिवार को बताइए; न उतरे तो डॉक्टर को फ़ोन कीजिए।'],
    mr: ['ताप ({v})', 'कोमट पाण्याने अंग पुसा, पाणी द्या. आज कुटुंबाला सांगा; उतरला नाही तर डॉक्टरांना फोन करा.'],
  },
  {
    code: 'skin', level: 'amber',
    when: (f) => f.skinRedness === true || f.wound === true,
    bn: ['চামড়ায় লালচে ভাব বা ঘা', 'প্রতি 2 ঘণ্টায় পাশ বদলে দিন। জায়গাটা পরিষ্কার ও শুকনো রাখুন। আজ পরিবারকে জানান।'],
    en: ['Redness or sore on the skin', 'Change her position every 2 hours. Keep the area clean and dry. Tell the family today.'],
    hi: ['त्वचा पर लाली या घाव', 'हर 2 घंटे करवट बदलिए, जगह साफ़ और सूखी रखिए। आज परिवार को बताइए।'],
    mr: ['त्वचेवर लालसरपणा किंवा जखम', 'दर 2 तासांनी कूस बदला, जागा स्वच्छ आणि कोरडी ठेवा. आज कुटुंबाला सांगा.'],
  },
  {
    code: 'missed-medicine', level: 'amber',
    when: (f) => f.medicines === 'missed',
    bn: ['ওষুধ বাদ পড়েছে', 'দ্বিগুণ ডোজ দেবেন না। কী করবেন, পরিবার বা ডাক্তারকে জিজ্ঞেস করুন।'],
    en: ['A medicine was missed', 'Do not give a double dose. Ask the family or the doctor what to do.'],
    hi: ['दवाई छूट गई', 'दो खुराक एक साथ मत दीजिए। परिवार या डॉक्टर से पूछिए।'],
    mr: ['औषध राहिले', 'दोन डोस एकत्र देऊ नका. कुटुंब किंवा डॉक्टरांना विचारा.'],
  },
  {
    code: 'no-stool', level: 'amber',
    when: (f) => f.noStoolDays != null && f.noStoolDays >= 3 && f.noStoolDays,
    bn: ['{v} দিন পায়খানা হয়নি', 'জল আর আঁশযুক্ত খাবার দিন। আজ পরিবারকে জানান।'],
    en: ['No stool for {v} days', 'Give water and fibre. Tell the family today.'],
    hi: ['{v} दिन से पॉटी नहीं', 'पानी और रेशेदार खाना दीजिए। आज परिवार को बताइए।'],
    mr: ['{v} दिवस शी नाही', 'पाणी आणि तंतुमय अन्न द्या. आज कुटुंबाला सांगा.'],
  },
  {
    code: 'sleep-poor', level: 'amber',
    when: (f) => f.sleep === 'poor',
    bn: ['ঘুম ভালো হয়নি', 'আজ পরিবারকে জানান।'],
    en: ['Did not sleep well', 'Tell the family today.'],
    hi: ['नींद ठीक नहीं आई', 'आज परिवार को बताइए।'],
    mr: ['झोप नीट लागली नाही', 'आज कुटुंबाला सांगा.'],
  },
  {
    code: 'vomiting', level: 'amber',
    when: (f) => f.vomiting === true && f.vomitBlood !== true,
    bn: ['বমি', 'অল্প অল্প চুমুকে জল দিন। আজ পরিবারকে জানান; আবার বমি হলে ডাক্তারকে ফোন করুন।'],
    en: ['Vomiting', 'Give small sips of water. Tell the family today; call the doctor if it happens again.'],
    hi: ['उल्टी', 'थोड़े-थोड़े घूँट पानी दीजिए। आज परिवार को बताइए; फिर हो तो डॉक्टर को फ़ोन कीजिए।'],
    mr: ['उलटी', 'थोडे-थोडे घोट पाणी द्या. आज कुटुंबाला सांगा; पुन्हा झाली तर डॉक्टरांना फोन करा.'],
  },
  {
    code: 'no-urine-yet', level: 'amber',
    when: (f) => f.urine === 'no' && !(f.noUrineHours >= 8),
    bn: ['এখনও প্রস্রাব হয়নি', 'জল দিন। 8 ঘণ্টা প্রস্রাব না হলে ডাক্তারকে ফোন করুন।'],
    en: ['No urine passed yet', 'Offer water. If there is no urine for 8 hours, call the doctor.'],
    hi: ['अभी तक पेशाब नहीं', 'पानी दीजिए। 8 घंटे तक पेशाब न हो तो डॉक्टर को फ़ोन कीजिए।'],
    mr: ['अजून लघवी नाही', 'पाणी द्या. 8 तास लघवी झाली नाही तर डॉक्टरांना फोन करा.'],
  },
  {
    code: 'agitated', level: 'amber',
    when: (f) => f.agitated === true,
    bn: ['অস্থির বা মন খারাপ', 'ঘর শান্ত রাখুন। আজ পরিবারকে জানান।'],
    en: ['Restless or upset', 'Keep the room calm. Tell the family today.'],
    hi: ['बेचैन या परेशान', 'कमरा शांत रखिए। आज परिवार को बताइए।'],
    mr: ['अस्वस्थ किंवा चिडचिडे', 'खोली शांत ठेवा. आज कुटुंबाला सांगा.'],
  },
  {
    code: 'pain', level: 'amber',
    when: (f) => f.pain === true && (f.painWhere || '—'),
    bn: ['ব্যথা ({v})', 'আজ পরিবারকে জানান। ডাক্তারকে না জিজ্ঞেস করে নতুন ব্যথার ওষুধ দেবেন না।'],
    en: ['Pain ({v})', 'Tell the family today. Do not give a new painkiller without asking the doctor.'],
    hi: ['दर्द ({v})', 'आज परिवार को बताइए। डॉक्टर से पूछे बिना नई दर्द की दवा मत दीजिए।'],
    mr: ['दुखणे ({v})', 'आज कुटुंबाला सांगा. डॉक्टरांना विचारल्याशिवाय नवीन वेदनाशामक देऊ नका.'],
  },
];

function bpText(f) {
  return f.bpDia ? `${f.bpSys}/${f.bpDia}` : String(f.bpSys);
}

function fill(template, value, lang) {
  if (value === true || value === '—') return template.replace(/\s*\(\{v\}\)/, '');
  const shown = PLACES[value] ? PLACES[value][lang] : value;
  return template.replace('{v}', shown);
}

// Returns alerts, red first. Each alert carries its text in all three languages.
export function evaluate(fields) {
  const alerts = [];
  for (const rule of RULES) {
    let value;
    try {
      value = rule.when(fields);
    } catch {
      value = false;
    }
    if (value === false || value === null || value === undefined || value === 0) continue;
    const text = {};
    for (const lang of ['en', 'hi', 'mr', 'bn']) {
      text[lang] = { title: fill(rule[lang][0], value, lang), action: fill(rule[lang][1], value, lang) };
    }
    alerts.push({ code: rule.code, level: rule.level, text });
  }
  return alerts.sort((a, b) => (a.level === b.level ? 0 : a.level === 'red' ? -1 : 1));
}

// What sets off each rule, in plain words, for the README and the in-app
// "Safety rules" panel.
const TRIGGERS = {
  'fall-serious': 'A fall with a head injury, or she cannot get up',
  'chest-pain': 'Chest pain',
  breathless: 'Difficulty breathing',
  drowsy: 'Very drowsy, hard to wake or not responding',
  confusion: 'New confusion or not recognising people',
  'sugar-low': 'Sugar below 70 mg/dL',
  'sugar-high': 'Sugar above 300 mg/dL',
  'oxygen-low': 'Oxygen (SpO2) below 92%',
  'bp-high': 'Systolic BP above 180',
  'bp-low': 'Systolic BP below 90',
  pulse: 'Pulse below 50 or above 120',
  'vomit-blood': 'Blood in vomit',
  'black-stool': 'Black stool',
  'no-urine-8h': 'No urine for 8 hours or more',
  seizure: 'Fits or seizure',
  'fever-high': 'Temperature 103°F or above',
  fall: 'A fall without head injury',
  'ate-little': 'Ate little or nothing',
  'drank-little': 'Drank little or nothing',
  fever: 'Temperature 100–102.9°F, or fever without a reading',
  skin: 'Redness on the back or hips, or a sore',
  'missed-medicine': 'A medicine was missed',
  'no-stool': 'No stool for 3 days or more',
  'sleep-poor': 'Did not sleep well',
  vomiting: 'Vomiting',
  'no-urine-yet': 'No urine passed yet',
  agitated: 'Restless or upset',
  pain: 'Pain',
};

export function describeRules() {
  return RULES.map((r) => ({ code: r.code, level: r.level, trigger: TRIGGERS[r.code] || r.code, action: r.en[1] }));
}
