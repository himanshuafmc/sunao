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
  },
  medicines: [
    { name: 'Metformin 500 mg (sugar)', when: { en: 'morning and night', hi: 'सुबह और रात', mr: 'सकाळी आणि रात्री' } },
    { name: 'Amlodipine 5 mg (BP)', when: { en: 'morning', hi: 'सुबह', mr: 'सकाळी' } },
    { name: 'Aspirin 75 mg', when: { en: 'after lunch', hi: 'दोपहर के खाने के बाद', mr: 'दुपारच्या जेवणानंतर' } },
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
  en: [
    'She ate half her breakfast, drank two glasses of water, I gave the BP tablet, sugar was 240, there is redness on her back, and today she seems a little confused',
    'Lunch fully eaten, passed urine, slept well for an hour, BP 130 by 80',
  ],
};

// Earlier updates from "today", so the family view is never empty when
// someone opens the app for the first time.
// `clock` is the local time of day; if that time has not come yet today,
// `hoursAgo` is used instead.
export const HISTORY = [
  { clock: '07:40', hoursAgo: 3, lang: 'hi', text: 'रात को नींद अच्छी आई, सुबह चाय और एक गिलास पानी पिया' },
  { clock: '09:15', hoursAgo: 1.5, lang: 'hi', text: 'सुबह की दवाई दी, बीपी 138 बाय 84' },
];
