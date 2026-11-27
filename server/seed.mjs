// Demo data. Every person here is fictional; no real patient data is used.

export const PATIENT = {
  id: 'ammaji',
  name: 'Ammaji',
  fullName: 'Kamla Devi (Ammaji)',
  age: 82,
  about: {
    en: 'Bedridden since a stroke in 2024. Diabetes and high BP.',
    hi: '2024 में लकवे के बाद से बिस्तर पर। शुगर और बीपी।',
    mr: '2024 मधील पक्षाघातानंतर अंथरुणावर. मधुमेह आणि बीपी.',
    bn: '২০২৪-এ স্ট্রোকের পর থেকে শয্যাশায়ী। ডায়াবেটিস আর বিপি।',
  },
  // Dose times (24-hour clock) used for the medicine schedule.
  slots: { morning: 8, afternoon: 14, night: 21 },
  medicines: [
    { name: 'Metformin 500 mg (sugar)', slots: ['morning', 'night'], when: { en: 'morning and night', hi: 'सुबह और रात', mr: 'सकाळी आणि रात्री', bn: 'সকালে ও রাতে' } },
    { name: 'Amlodipine 5 mg (BP)', slots: ['morning'], when: { en: 'morning', hi: 'सुबह', mr: 'सकाळी', bn: 'সকালে' } },
    { name: 'Aspirin 75 mg', slots: ['afternoon'], when: { en: 'after lunch', hi: 'दोपहर के खाने के बाद', mr: 'दुपारच्या जेवणानंतर', bn: 'দুপুরের খাবারের পরে' } },
  ],
  attendant: 'Sunita',
  family: { name: 'Rahul (son)' },
};

// Ready-made updates for the "Try a sample" button, so the app can be tried
// without a microphone.
export const SAMPLES = {
  hi: [
    'अम्मा जी ने नाश्ते में आधा पराठा खाया, दो गिलास पानी पिया, बीपी की गोली दी, शुगर 240 आया, पीठ पर लाली है, आज थोड़ी उलझन में हैं',
    'दोपहर का खाना पूरा खाया, दो गिलास पानी पिया, पेशाब हुआ, एक घंटा अच्छी नींद आई, मन अच्छा था',
    'बाथरूम में फिसल कर गिर गईं, सिर पर चोट लगी है, उठ नहीं पा रहीं',
  ],
  mr: [
    'आजींनी अर्धा नाश्ता खाल्ला, दोन ग्लास पाणी प्यायल्या, बीपीची गोळी दिली, पाठीवर लालसरपणा आहे',
    'दुपारचे जेवण पूर्ण केले, लघवी झाली, साखर 180 आली, झोप चांगली लागली',
  ],
  bn: [
    'মা সকালে অর্ধেক রুটি খেয়েছেন, দুই গ্লাস জল খেয়েছেন, প্রেশারের ওষুধ দেওয়া হয়েছে, সুগার দুশো চল্লিশ, পিঠে লালচে দাগ',
    'দুপুরে পুরো ভাত খেয়েছেন, প্রস্রাব হয়েছে, ভালো ঘুম হয়েছে, মন ভালো আছে',
  ],
  en: [
    'She ate half her breakfast, drank two glasses of water, I gave the BP tablet, sugar was 240, there is redness on her back, and today she seems a little confused',
    'Lunch fully eaten, passed urine, slept well for an hour, BP 130 by 80',
  ],
};

// Earlier updates from "today", so the family view is never empty when
// someone opens the app for the first time. `clock` is the local time of day;
// before the last clock time has passed, `hoursAgo` is used instead.
export const HISTORY = [
  { clock: '07:40', hoursAgo: 6, lang: 'hi', text: 'रात को नींद अच्छी आई, सुबह चाय और दो गिलास पानी पिया, पेशाब हुआ' },
  { clock: '09:15', hoursAgo: 4.5, lang: 'hi', text: 'सुबह की दवाई दी, बीपी 138 बाय 84' },
  { clock: '13:30', hoursAgo: 2.5, lang: 'hi', text: 'दोपहर में दाल चावल अच्छे से खाया, दो गिलास पानी पिया, पेशाब हुआ, पेट साफ़ हुआ' },
];

// A week of earlier days (demo), so the family sees trends.
export const PAST_DAYS = [
  { daysAgo: 6, sugar: 212, bpSys: 142, bpDia: 86, water: 6 },
  { daysAgo: 5, sugar: 198, bpSys: 136, bpDia: 82, water: 7 },
  { daysAgo: 4, sugar: 231, bpSys: 148, bpDia: 90, water: 5 },
  { daysAgo: 3, sugar: 205, bpSys: 140, bpDia: 84, water: 6 },
  { daysAgo: 2, sugar: 244, bpSys: 152, bpDia: 92, water: 4 },
  { daysAgo: 1, sugar: 226, bpSys: 144, bpDia: 88, water: 5 },
];
