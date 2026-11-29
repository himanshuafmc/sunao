# Sunao · her day, in her words

**Sunao** lets a home-care attendant speak the day's care update for an elderly person in her own language: Hindi, Marathi, Bengali, English, or a mix. Sunao turns it into a clear record, checks it against fixed safety rules, and gives the family a short summary, in the language they choose, that they can read in 20 seconds and share on WhatsApp.

Built for the Scaler × Wispr Flow **India Runs on Voice** hackathon (Round 2, Healthcare access theme). The requirements and most prompts for this build were dictated with **Wispr Flow**.

> Prototype. All people and data in the app are fictional. Sunao keeps the care record and flags warning signs with fixed rules; it does **not** diagnose. In an emergency, call 108.

## For reviewers: try it in 60 seconds

- **Live app:** https://sunao-953026271997.asia-south1.run.app (no login; Gemini is switched on there).
- **Demo video (3 min):** https://youtu.be/pVshFPHJgwk
- On the left (attendant): tap **बोलिए / Speak** and say an update, or tap **▶ Sample**. Answer the question, hear the read-back, say **हाँ** (yes) or correct it ("आधा नहीं, पूरा खाया"). On the right (family): the headline, alerts, her words next to the record, today at a glance, 7-day charts, and **Ask Sunao**.
- **Reset demo** (bottom of the family side) puts the fictional demo day back.

| What the brief asks | Where it is |
|---|---|
| Main task done by voice | The update, follow-up answers, confirmation, correction and "summary sunao" all work by voice (`public/app.js`) |
| Works end to end | Speak → questions → read-back → correct → save → family view and alerts |
| Starts with `docker compose up`, no keys | `docker-compose.yml`, `Dockerfile`, `.env.example` |
| Indian languages | Hindi, Marathi, Bengali, English and mixed speech (`server/parser.mjs`, `server/numbers.mjs`) |
| Safety | 28 fixed alert rules, listed below (`server/rules.mjs`); whole-day checks (`server/day.mjs`) |

## Run it

```bash
docker compose up
```

Open **http://localhost:3000** in **Chrome or Edge** (voice input uses the browser's speech recognition). Allow the microphone when asked.

- No `.env` file and no API key are needed. The app starts, shows its main screen, and the whole flow works with the built-in parser.
- No microphone? Use **▶ Sample** or **⌨ Type**. The follow-up questions also have Yes/No buttons.
- Keyboard: the space bar works as the big microphone button.
- Without Docker: install Node.js 20 or newer and run `npm start`. There are no npm packages to install.

### Environment variables (all optional)

| Variable | Default | What it does |
|---|---|---|
| `GEMINI_API_KEY` | *(empty)* | If set, Gemini writes a careful transcript of the recorded voice note (desktop Chrome/Edge) and turns the words into the care record. If empty, unreachable or slow, the browser's own transcript and the built-in parser are used, and the app says so. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model name. |
| `APP_TZ` | `Asia/Kolkata` | Time zone for "today" and the times shown. |
| `PORT` | `3000` | Port inside the container. |
| `DATA_DIR` | `/app/data` | Where the JSON data file is kept (a Docker volume). |

Copy `.env.example` to `.env` to set them. Never commit a real key.

## The core flow

1. The attendant opens Sunao, picks her language (हिंदी, मराठी, বাংলা, English) and taps the big **बोलिए / Speak** button.
2. She speaks naturally, for example: *"अम्मा जी ने नाश्ते में आधा पराठा खाया, दो गिलास पानी पिया, बीपी की गोली दी, शुगर दो सौ चालीस आया, पीठ पर लाली है।"* Her words appear live in a chat bubble. Spoken numbers ("दो सौ चालीस", "one sixty by ninety", "দুশো চল্লিশ") become readings.
3. Sunao fills the care record. If something safety-critical is missing and was not reported recently (urine, medicines, water), it asks **at most two** spoken questions, for example *"क्या आज पेशाब हुआ?"*. She can answer "हाँ / नहीं" or say more ("दोपहर में दो बार गई").
4. Sunao **reads the record back aloud** with an icon for each item. She says *"हाँ"* to save, or corrects it by voice (*"आधा नहीं, पूरा खाया"*). Only the corrected item changes. The microphone button always does what the screen is asking for: speak, answer, or confirm.
5. The update is saved. Fixed rules raise **red** (call now) or **amber** (tell the family today) alerts, with simple next steps, a **108** button and a one-tap **WhatsApp alert** to the family.
6. **Summary sunao**: one tap (or saying "सारांश" / "summary") reads the whole day aloud, for the next shift.

### What the family sees

- A one-line **headline**: "All fine so far today" or "1 thing needs attention now".
- **Alerts first**, with time, next step, call and WhatsApp buttons. Whole-day checks run too: hours since urine was last recorded, and how much water by the evening. A later update settles an alert it answers (urine passed after "no urine yet"); events such as a fall stay for the day.
- **She said → you read**: her exact words in her language, next to the record in the family's language.
- **Today at a glance**: food, water, medicines by dose (✓ given, ✗ missed, ○ not reported yet), urine/stool, sleep and mood, readings.
- **Last 7 days**: sugar, BP and water.
- **Ask Sunao**: type or speak a question ("Did she eat lunch?", "पानी कितना पिया?") and hear the answer.
- The timeline with her original words, and **Share on WhatsApp**.

On a wide screen both views sit side by side and fit a 1366×768 laptop; on a phone they are two tabs.

## Safety rules

The AI (when used) only turns speech into fields. **These fixed rules decide every alert.** Alerts say whom to call and what to do; they never name a disease. The thresholds are deliberately cautious.

| Level | When | What Sunao tells her |
|---|---|---|
| 🔴 Call now | A fall with a head injury, or she cannot get up | Do not lift her alone. Call 108 and the family now. |
| 🔴 Call now | Chest pain | Call 108 now. Keep her sitting up and calm. |
| 🔴 Call now | Difficulty breathing | Sit her upright. Call the doctor or 108 now. |
| 🔴 Call now | Very drowsy, hard to wake or not responding | Call 108 and the family now. Check her sugar if you can. |
| 🔴 Call now | New confusion or not recognising people | Call the family and the doctor now. Check her sugar if you can. |
| 🔴 Call now | Sugar below 70 mg/dL | If she can swallow, give sugar or juice now. Call the family and the doctor. |
| 🔴 Call now | Sugar above 300 mg/dL | Call the doctor now. Give water if she can drink. |
| 🔴 Call now | Oxygen (SpO2) below 92% | Sit her upright. Call the doctor or 108 now. |
| 🔴 Call now | Systolic BP above 180 | Let her rest 10 minutes and check again. If still high, call the doctor now. |
| 🔴 Call now | Systolic BP below 90 | Lay her flat and raise her legs. Call the doctor now. |
| 🔴 Call now | Pulse below 50 or above 120 | Call the doctor now. |
| 🔴 Call now | Blood in vomit | Call 108 now. |
| 🔴 Call now | Black stool | Call the doctor today. Do not wait. |
| 🔴 Call now | No urine for 8 hours or more | Offer water if she can drink. Call the doctor now. |
| 🔴 Call now | Fits or seizure | Turn her on her side. Put nothing in her mouth. Call 108 now. |
| 🔴 Call now | Temperature 103°F or above | Call the doctor now. Sponge her with lukewarm water. |
| 🟠 Tell family today | A fall without head injury | Check for pain or swelling. Tell the family today. |
| 🟠 Tell family today | Ate little or nothing | Offer small, soft meals. Tell the family today. |
| 🟠 Tell family today | Drank little or nothing | Offer a few sips every hour. Tell the family today. |
| 🟠 Tell family today | Temperature 100–102.9°F, or fever without a reading | Sponge with lukewarm water and give fluids. Tell the family today; call the doctor if it stays. |
| 🟠 Tell family today | Redness on the back or hips, or a sore | Change her position every 2 hours. Keep the area clean and dry. Tell the family today. |
| 🟠 Tell family today | A medicine was missed | Do not give a double dose. Ask the family or the doctor what to do. |
| 🟠 Tell family today | No stool for 3 days or more | Give water and fibre. Tell the family today. |
| 🟠 Tell family today | Did not sleep well | Tell the family today. |
| 🟠 Tell family today | Vomiting | Give small sips of water. Tell the family today; call the doctor if it happens again. |
| 🟠 Tell family today | No urine passed yet | Offer water. If there is no urine for 8 hours, call the doctor. |
| 🟠 Tell family today | Restless or upset | Keep the room calm. Tell the family today. |
| 🟠 Tell family today | Pain | Tell the family today. Do not give a new painkiller without asking the doctor. |

## Design choices

- **Voice first, buttons second.** Every step can be done by speaking; every step also has a button, so the app still works in a noisy room or without a microphone.
- **Read-back before saving.** Numbers and medicine names are where speech recognition fails, so nothing is saved until she hears it back and agrees.
- **Never silent.** Microphone blocked, no speech heard, no internet for speech recognition, server slow: each has its own visible message. AI calls time out (8 s for understanding, 12 s for transcription) and fall back with a visible note.
- **Her language, their language.** The attendant works in Hindi, Marathi, Bengali or English; the family reads in any of the four, chosen separately.
- **The attendant is the user, not the one being watched.** No location tracking, no photos, no attendance or scoring. Her name is on her reports, and "her updates today" is her own record of good care.
- **No real patient data.** The demo patient, family and attendant are fictional. A real deployment would need consent from the elder and family, encryption at rest, and access control.

## How it is built

| Part | Files |
|---|---|
| Web app (no framework): chat-style flow, icons, trends | `public/index.html`, `public/app.js`, `public/i18n.js`, `public/styles.css` |
| Rule-based speech parser (Hindi, Marathi, Bengali, English, mixed; Devanagari, Bengali and Roman script) | `server/parser.mjs` |
| Spoken numbers to digits in all four languages | `server/numbers.mjs` |
| Optional Gemini transcription and extraction, with timeouts and fallback | `server/gemini.mjs` |
| Safety rules (per update) | `server/rules.mjs` |
| Whole-day checks, medicine doses, headline, 7-day trends, family questions | `server/day.mjs` |
| Read-back, follow-up questions, family summary, share text | `server/describe.mjs` |
| API and static server (plain Node.js `http`) | `server/server.mjs` |
| JSON file store, demo data | `server/store.mjs`, `server/seed.mjs` |
| Tests | `test/*.test.mjs` (run `npm test`) |

API: `GET /api/state`, `POST /api/parse`, `POST /api/answer`, `POST /api/updates`, `POST /api/ask`, `POST /api/transcribe` (only with a key), `GET /api/share`, `POST /api/reset`, `GET /api/health`.

### What it depends on

| Dependency | Used for | If it gets costly or stops working |
|---|---|---|
| Browser speech recognition (Web Speech API in Chrome/Edge) | Live speech to text, free | Typing and sample updates still work; Gemini transcription (below) or another speech model (Sarvam, Bhashini) can take over. |
| Browser speech synthesis | Reading back, questions and the day summary aloud | All text is also on screen; voice can be turned off. |
| Google Gemini API (optional, `gemini-3.5-flash-lite` by default) | Careful transcript of the voice note; understanding free speech | Limited to 20 calls a minute from one address. The browser transcript and the built-in parser are always there and are the default. |
| Node.js 22, Docker | Running the app | Nothing else is needed: no npm packages. |

## Tests

```bash
npm test
```

45 tests cover the parser in Hindi, Marathi, Bengali, Hinglish and English, spoken numbers, every alert threshold, whole-day checks and settled alerts, medicine doses, family questions, and the API (including that it runs with no key).

## Known limits

- Speech recognition quality depends on the browser and the network; rural dialects are harder than standard Hindi or Marathi.
- The built-in parser understands common phrases only; Gemini handles free speech better. Bengali has the smallest vocabulary of the four.
- Gemini transcription needs a key and runs on desktop Chrome/Edge; on Android phones the browser's own recogniser is used.
- One demo patient, no logins, no real SMS/WhatsApp sending (the share button opens WhatsApp with the text ready).

## Licence

MIT
