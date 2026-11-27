# Mahiti Voice (ಮಾಹಿತಿ)

File a Right to Information (RTI) request by speaking, Kannada first. Hindi and English also work.

You say what you want to know from the government in your own words. Mahiti asks a few short questions back by voice (where, since when, your name and address, whether you have a BPL card). It then drafts the application in the Karnataka Form-A order, reads every point back aloud, and lets you keep, change or remove each point by voice. At the end you download a ready-to-file PDF (your language and English side by side) or copy the text. The app also shows the 30-day reply date, and if no reply comes it drafts the First Appeal.

Built for "India Runs on Voice / Build for Bharat" (Scaler x Wispr Flow), Round 2, theme: public infrastructure and civic services.

## Start it (one command)

```
docker compose up --build
```

Open http://localhost:3000. It needs no keys and no `.env` file.

Without Docker (Node 20 or later):

```
npm ci
npm start          # http://localhost:3000
npm test           # 42 tests
```

## How the voice part works

- **Speech to text:** the browser's own Web Speech API (`kn-IN`, `hi-IN`, `en-IN`). It is free and needs no key. It works in Chrome and Edge on desktop and in Chrome on Android. Firefox does not support it, so the app shows a text box there.
- **Read-back:** the browser's `speechSynthesis`, using the device's Kannada, Hindi or English voice. Android phones with Google speech services usually have a Kannada voice. Many Windows desktops do not, and then the app says so and shows the replies as text.
- **Conversation:** a small state machine (`public/shared/flow.js`). It understands short spoken commands in all three languages: ಹೌದು/ಇಲ್ಲ, ಸರಿ, ಬದಲಿಸಿ, ತೆಗೆದುಹಾಕಿ, ಸೇರಿಸಿ, ಮುಗಿಯಿತು (yes/no, OK, change, remove, add, done), plus the Hindi and English versions. You can say "go back", "start again" or "stop" at any step, or say "Kannada", "Hindi" or "English" to switch language.
- **Mishearing:** the place you say is always read back for a yes/no. If the speech engine is unsure (low confidence), Mahiti reads back what it heard and asks if that is what you meant. If nothing is heard twice, it opens a text box without losing the conversation. Kannada and Devanagari digits become 0-9.
- Typing is only a fallback for accessibility. Every step can be done by voice.

## Two modes

| | No key (default) | Optional key |
|---|---|---|
| Drafting | Deterministic. Templates for 5 cases (road repair, ration card delay, pension status, mid-day meal funds, crop insurance) and a generic template that keeps your own words | Same, except that for requests matching none of the 5 cases, Gemini rewrites the numbered points and gives an English version |
| Legal facts | From the rules files | From the rules files. The model never sets fees, deadlines or offices |
| Network | Only what the browser's speech engine uses | Plus one call to the Gemini API |

To use the optional model, copy `.env.example` to `.env` and set `GEMINI_API_KEY`. If the call fails or returns anything malformed, the app keeps the rules-only draft. The model path is tested with a mocked API. It has not been run against the live Gemini API.

## Where the legal facts come from

All fees, deadlines, exemptions and form details live in three JSON files. Each fact has a source URL and a `verified` flag:

- `rules/central-rti.json`: the RTI Act 2005 and the Central RTI Rules 2012. All 19 facts are verified: 30-day reply (s.7(1)), 48 hours for life or liberty, +5 days via an APIO (s.5(2)), deemed refusal (s.7(2)), no fee for BPL (s.7(5)), free if late (s.7(6)), First Appeal within 30 days (s.19(1)), second appeal within 90 days (s.19(3)), and others. The Act text was read from a Government of India ministry copy because India Code refused the request. The 2012 Rules are from the Gazette copy on cic.gov.in.
- `rules/karnataka-rti.json`: the Karnataka RTI Rules 2005. These are verified from official Karnataka Information Commission documents: the Rs 10 fee, the Form-A fields, and the payment modes named on Form-A (IPO, DD, cash). The state RTI Online portal and the Kannada term for PIO are also verified. These are **not yet verified** (they come from Indian Kanoon's text of the rules only): the full list of payment modes, the BPL cap of 100 free pages, the copy fees, and the absence of a First Appeal fee. The app marks them as unverified wherever they appear.
- `rules/authorities-karnataka.json`: which office handles each case. **None of these are verified** against an official list yet; the sources are news reports, court orders and older documents. The app and the PDF tell the user to confirm the office and the PIO's address before filing.

Tests check that every fact has a source, that the core deadlines are verified, and that changing a value in the rules file changes the draft, so nothing legal is hard-coded.

## Project layout

```
server.js              start the web server (port 3000)
api/index.js           the same app as a Vercel function
src/app.js             HTTP routes: /api/rules, /api/draft, /api/pdf, /api/appeal, /api/improve
src/pdf.js             PDF in Kannada/Hindi + English (pdfkit, Noto Sans fonts, proper Indic shaping)
src/llm.js             optional Gemini rewrite, off without a key
src/rules.js           loads the rules files
public/                the web page (no build step)
public/shared/         flow, drafter, case templates, word lists, UI text; used by the browser and the tests
rules/                 legal facts with sources
test/                  node:test suites
```

## Limits (honest list)

- **Not legal advice.** Mahiti drafts; the citizen checks, signs and files. It never files anything.
- **The office table is unverified.** Point 5 (the PIO's designation and address) is Mahiti's best guess for each case and must be confirmed. The ward or village becomes part of the office line, but Mahiti does not look up the actual division office.
- **Speech recognition depends on the browser** and on Google's servers behind Chrome's Web Speech API. Quality on rural dialects and noisy places has not been measured. A Kannada voice for read-back depends on the device.
- **Words you speak are not translated in no-key mode.** A point you change by voice, your name, the place and the period stay in your words in both columns, and English points you change are marked "(in the applicant's words)".
- **"My requests" is stored only in your browser** (localStorage). There is no account and no server storage, and the 30-day count assumes you file on the day you save.
- **No reminders are sent yet.** The countdown and the First Appeal draft are shown when you open the app.
- **The Karnataka Kannada form labels** are Mahiti's own wording. The official Kannada Form-A uses an old font encoding that could not be read as text.
- The app was tested in headless Chromium using the typed path through to the PDF and the First Appeal. Live microphone input and spoken read-back still need a test on a real phone.

## Licence

Code: MIT. Fonts in `public/fonts`: Noto Sans, SIL Open Font License 1.1 (`public/fonts/OFL.txt`).
