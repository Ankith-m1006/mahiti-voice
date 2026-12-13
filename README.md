# Mahiti Voice (ಮಾಹಿತಿ)

**Say what you need from the government in Kannada, Hindi or English; Mahiti tells you which department, what to bring and what it costs, fills the form with you by voice, and follows up until you get it.** Unofficial helper. Never submits for you, never asks for an OTP. Works for Karnataka today; the same approach works for any state.

**Phone line:** call **080 6539 3623** (no smartphone needed).

## What we built ourselves vs what the APIs do

| We built (this repo) | We use an API for |
|---|---|
| The conversation: every question, read-back, correction by voice ("ward 12 not 14"), yes/no handling, end-of-turn detection ([`public/shared/flow.js`](public/shared/flow.js), [`public/shared/lexicon.js`](public/shared/lexicon.js)) | Speech to text: Chrome Web Speech (main); OpenAI `gpt-4o-transcribe` as a second check on names and numbers |
| Kannada number, date, name and IFSC understanding; Aadhaar Verhoeff check ([`public/profile/voicekit.js`](public/profile/voicekit.js)) | Text to speech: Sarvam `bulbul:v3` → VerbX → the browser's voice |
| Service knowledge: matching any need to 26 sourced services and 2,055 Seva Sindhu services; facts used as the files give them ([`src/knowledge.js`](src/knowledge.js)) | Wording only: `gpt-4o` phrases the answer in the person's language and picks among our candidates; it never supplies a fee or deadline |
| Village → Grama Panchayat → taluk → district over 30,775 LGD villages, matched by sound ([`src/villages.js`](src/villages.js)) | Firecrawl reads official pages in the background (cached) |
| RTI drafting to the Karnataka Form-A rules, PDF in two languages, first appeal ([`public/shared/drafter.js`](public/shared/drafter.js), [`src/pdf.js`](src/pdf.js)) | |
| Sakala working days, delay and compensation; claim and RTI letters ([`extension/lib/formkit.js`](extension/lib/formkit.js), [`extension/content.js`](extension/content.js)) | |
| Form filling helper, page guide and Watch (browser extension) ([`extension/`](extension/)) | |
| PDF Help: finds signature / photo / date spots and explains them ([`public/pdf/`](public/pdf/)) | pdf.js and pdf-lib (bundled) |
| Encrypted on-device profile (AES-GCM, PBKDF2 PIN) ([`public/profile/vault.js`](public/profile/vault.js)) | WebCrypto, IndexedDB |
| Gapless sentence-by-sentence voice playback ([`public/app.js`](public/app.js), [`src/voice.js`](src/voice.js)) | |

## Architecture

```mermaid
flowchart LR
  U((Person<br/>voice / tap)) --> APP[Mahiti web app<br/>public/app.js]
  U -. phone .-> PH[Phone line<br/>VerbX voice agent]
  APP -- Chrome Web Speech --> STT[(Speech to text)]
  APP -- names, numbers --> EARS[/api/ears<br/>gpt-4o-transcribe/]
  APP --> NEED[/api/need<br/>src/knowledge.js/]
  NEED --> KF[(knowledge/<br/>26 services, 2,055 Seva Sindhu,<br/>FAQ)]
  NEED -. background .-> FC[Firecrawl<br/>official pages, cached]
  NEED --> LLM[gpt-4o<br/>wording only]
  APP --> VIL[/api/village<br/>src/villages.js/] --> LGD[(LGD villages<br/>30,775)]
  APP --> TTS[/api/tts/] --> SAR[Sarvam] -. fails .-> VX[VerbX] -. fails .-> BR[Browser voice]
  APP --> RTI[RTI drafter + PDF<br/>rules/*.json]
  APP --> PROF[Profile vault<br/>on device, encrypted]
  APP -- intent --> EXT[Extension on the form<br/>fill, never submit]
  EXT --> WATCH[Watch: Sakala delay<br/>claim + RTI]
  EXT --> PDF[PDF Help]
```

## Features and where they live

| Feature | Files |
|---|---|
| Any need by voice, never asks the department | `src/knowledge.js`, `public/shared/need.js`, `public/app.js` |
| Village lookup (GP, taluk, district) | `src/villages.js`, `knowledge/karnataka-villages.json.gz` |
| RTI by voice, live draft, PDF, first appeal | `public/shared/flow.js`, `public/shared/drafter.js`, `src/pdf.js`, `rules/` |
| Voice-first profile, demo profile, sign-up card | `public/profile/`, `public/app.js` |
| Form helper + intent from "Open website" | `extension/content.js`, `extension/lib/formkit.js` |
| Mahiti Watch (Sakala delay, compensation) | `extension/content.js`, `rules/sakala.json` |
| PDF Help | `public/pdf/` |
| Recent and resume; tick tracker for the demo | `public/shared/need.js`, `public/shared/ticks.js` |
| "The centre told me X, is it true?" | `src/knowledge.js` (`checkClaim`), `knowledge/karnataka-faq.json` |
| Second listening layer | `src/ears.js`, `public/shared/ears.js` |

## Run and test

```bash
npm install
npm start            # http://localhost:3000 (works with no keys; keys in .env add voice and AI)
npm test             # 124 unit tests
npm run e2e          # scripted-voice run in real Chrome: every demo, incl. the full journey
npm run check:live   # real model + knowledge files: e-Khata in hi/kn/en, traps, claims
```

Fallback chain: Sarvam → VerbX → browser voice; knowledge files → official page → model (marked "please confirm") → file-only answer with no model; second listener off → Chrome only. Keys live only in `.env` (see `.env.example`, names only).

**Privacy and safety.** Profile details stay on the device, encrypted with your PIN. Mahiti never submits a form, never signs, never asks for or stores an OTP, PIN, CVV or card number. Speech goes to Chrome's speech service; names and numbers may go to OpenAI for a second check; the text of a need goes to OpenAI for wording.

**Data sources.** [LGD village directory](https://lgdirectory.gov.in/) (Ministry of Panchayati Raj, Government Open Data License, snapshot 8 Dec 2026); [Seva Sindhu](https://sevasindhu.karnataka.gov.in/) services list; [Sakala](https://sakala.kar.nic.in/) time limits; the RTI Act 2005 and Karnataka RTI Rules (`rules/`), each fact with its source URL.

**What we don't know (limitations).** Pension amounts, the Bengaluru e-Khata fee, and whether new Gruha Lakshmi or Shakti applications are open now: Mahiti says "please confirm". Income/caste certificate fees conflict between sources (₹40 + ₹35 vs ₹25). The extension was tested on our demo forms, not on live government sites. Speech accuracy on rural dialects is not measured. See the full list below.

---


File a Right to Information (RTI) request by speaking, Kannada first. Hindi and English also work.

You say what you want to know from the government in your own words. Mahiti asks a few short questions back by voice (where, since when, your name and address, whether you have a BPL card). It then drafts the application in the Karnataka Form-A order, reads every point back aloud, and lets you keep, change or remove each point by voice. You can also change any field at any time just by saying it ("ವಾರ್ಡ್ 12 ಅಲ್ಲ, ವಾರ್ಡ್ 14", "change the place to Gubbi"): the draft updates in place, with no restart. Before the PDF it checks the Karnataka format rules (one subject, about 150 words, no "why" questions, no central office). At the end you download a ready-to-file PDF (your language and English side by side) or copy the text.

Mahiti then keeps watch. Say when and how you filed it: online, or on paper, where the office now has 2 working days to put it on the portal. You get calendar reminders. If no reply comes, saying "ಮೇಲ್ಮನವಿ" drafts the First Appeal for the right officer.

Two more parts:
- **How do I apply**, by voice, for a ration card, an income or caste certificate, a passport, an Aadhaar update and pensions. Every fact is sourced, and anything not checked on an official page is marked "please confirm".
- **The Mahiti extension** (`extension/`). A ಮಾಹಿತಿ button on any government form asks each field in Kannada, fills it (names in English letters: ಸಿದ್ದಮ್ಮ → Siddamma), reads it back, skips captcha and OTP, and never presses Submit.

Mahiti stays with you from the first form to the final answer: it remembers you, fills for you, explains the paper, and follows up after you submit, in Kannada.

Three more parts:
- **Page guide** (extension): on a portal that lists schemes, Mahiti reads the page, gives a short Kannada tour while highlighting each line it reads, asks only the questions the rules need, says which schemes you *may* qualify for (never "you will get it"), and reads the documents to keep ready. Every fact must be on the page line it cites; anything else is dropped. Demo: `/demo/guarantee-schemes.html`.
- **Mahiti Watch** (extension): on an application status page, Mahiti works out the Sakala time limit (`rules/sakala.json`, each rule sourced), counts working days late, estimates the compensation on the October 2026 graded scale (marked "please confirm": news source), and drafts the compensation claim with the GSC number plus an RTI asking the reason for delay, or an appeal if rejected. Demo: `/demo/status-page.html`.
- **PDF Help** (`/pdf/`): opens any PDF form in Mahiti's own viewer, finds the fields and the signature / photo / thumb / date spots, explains each by Kannada voice, fills typed fields from your profile after a yes, and gives a guide copy (stamped "ಇಲ್ಲಿ ಸಹಿ ಮಾಡಿ →") and a clean copy to submit. Installable, so it appears in "Open with" for PDFs. Demo: the DEMO sample form and your own RTI PDF.
- **Mahiti Profile** (`/profile/`): say your details once, or "Connect DigiLocker". **The DigiLocker connection is a demo mock that returns sample data**; a real connection comes after DigiLocker approves Mahiti as a requester. Everything is read back for a yes and stored only on the device, encrypted (AES-GCM, a random IV per record, key from your PIN via PBKDF2), one PIN per person on a shared phone, auto-lock, "forget me". Aadhaar and bank account are offered on a form only after the PIN, by their last 4 digits. Mahiti never asks for an OTP and never stores card numbers, CVV or PINs.

Mahiti prepares. The citizen checks, signs and submits through the existing government channels.

Built for "India Runs on Voice / Build for Bharat" (Scaler x Wispr Flow), theme: public infrastructure and civic services. Round 2 build, extended for the 13 Dec 2026 finale.

**Unofficial helper.** Mahiti is not a government service and uses no government logos. "Mahiti Kanaja", Seva Sindhu, DigiLocker and the department portals belong to the Government; Mahiti only points to them.

**Works for Karnataka today; the same approach works for any state.** Swap the knowledge files (services, Seva Sindhu-style list, village directory, FAQ) and the rules files for another state.

## Ask for anything (13 Dec finale)

- **Never asks "which department?".** Say any need ("ಇ-ಖಾತಾ ಮಾಡಿಸಬೇಕು", "ई-खाता बनवाना है", "Gruha Lakshmi") in Kannada, Hindi or English. Mahiti says "please wait, I'll check" in your language, then tells you the service, the department, whether you can apply online yourself or only at a Grama One / Bapuji Seva Kendra / Karnataka One centre, the documents, the fee, the time limit and the official site. Sources, in order: `knowledge/karnataka-services.json` (26 sourced services, each with a confidence), `knowledge/seva-sindhu-services-list.json` (2,055 Seva Sindhu services, 140 departments), the official page (read in the background through Firecrawl, cached, never inside a voice turn), then gpt-4o. Anything not from a verified file or page is marked "please confirm", with the source shown; a missing fee is said as "not found", never guessed.
- **Village lookup.** Say your village; Mahiti matches it by sound against 30,775 villages (LGD snapshot of 8 Dec 2026, Ministry of Panchayati Raj, Govt Open Data License), shows the top three with Grama Panchayat, taluk and district, asks "ಸರಿನಾ?" and sends the RTI to that Grama Panchayat.
- **Recent and resume.** Every service you start is kept on the device with its step and the documents still missing. Coming back: "you stopped here, did you get the documents?"
- **Open the website.** Opens the official site in a new tab and tells the Mahiti extension why you came ("You came to apply for Gruha Lakshmi"), so it helps create the account and fills from your profile. You press Submit yourself.
- **"The centre told me X, is it true?"** Yes / no / not sure, from a sourced FAQ (`knowledge/karnataka-faq.json`); low-confidence answers say "please confirm". Never share an OTP.
- **Demo profile.** `/profile/` → "Fill with demo data" makes a complete sample profile (marked DEMO, sample Aadhaar 9999 8018 7777) in one tap.
- **Voice.** Sarvam (bulbul:v3) first, VerbX next, the browser voice last. Each sentence is requested at once and played back to back on one audio clock, so the voice does not stop between sentences. Chrome is the listener; gpt-4o-transcribe checks names and numbers a second time.

**Privacy.** Profile details stay on the device, encrypted with your PIN. What you say is sent to Chrome's speech service and, for names and numbers, to OpenAI for a second check; the text of a need goes to OpenAI to find the service. Nothing is stored on Mahiti's server except anonymous counts.

## Call Mahiti (phone line)

**080 6539 3623** (`tel:+918065393623`). No smartphone? Just call. Kannada, Hindi and English.

The phone line is a VerbX voice agent with the same knowledge as the app (the sourced services catalogue and FAQ), plus a live lookup of the 30,775 LGD villages and the 2,055 Seva Sindhu services through `https://mahiti-lookup.vercel.app/api/village`. Like the app, it is an unofficial helper: it explains and guides, it never files anything, and it never asks for an OTP, PIN, CVV or card number.

## Start it (one command)

```
docker compose up --build
```

Open http://localhost:3000. It needs no keys and no `.env` file.

Without Docker (Node 20 or later):

```
npm ci
npm start          # http://localhost:3000
npm test           # 121 tests
node scripts/e2e.mjs /tmp   # end-to-end voice run in Chrome (server running)
```

## How the voice part works

- **Speech to text:** with no key, the browser's own Web Speech API (`kn-IN`, `hi-IN`, `en-IN`). It is free and works in Chrome and Edge on desktop and in Chrome on Android. Firefox does not support it, so the app shows a text box there. With `VERBX_API_KEY` set, the page records each answer (stopping at a short pause) and our server sends it to VerbX speech-to-text.
- **Read-back:** with no key, the browser's `speechSynthesis` and the device's Kannada, Hindi or English voice. With `VERBX_API_KEY`, the server speaks through VerbX text-to-speech and caches each line. Any VerbX failure, an empty wallet (402) or a busy server after retries falls back to the browser voice without interrupting the user. The key never leaves the server.
- **Conversation:** a small state machine (`public/shared/flow.js`). It understands short spoken commands in all three languages: ಹೌದು/ಇಲ್ಲ, ಸರಿ, ಬದಲಿಸಿ, ತೆಗೆದುಹಾಕಿ, ಸೇರಿಸಿ, ಮುಗಿಯಿತು (yes/no, OK, change, remove, add, done), plus the Hindi and English versions. You can say "go back", "start again" or "stop" at any step, or say "Kannada", "Hindi" or "English" to switch language.
- **Second listening layer (OpenAI):** Chrome's recogniser stays the main listener and is used straight away. For names, numbers, IFSC codes and addresses (or when Chrome is unsure or hears nothing), the same turn is also recorded (echo cancellation and noise suppression on) and transcribed on our server by gpt-4o-transcribe in Kannada, with a 2.5-second cap. If both agree, Mahiti shows "✓ checked twice"; if they differ, it does not guess: it shows both and asks "ಒಂದು ಅಥವಾ ಎರಡು?" (for names, the second spelling joins the name cards). Text made only of the prompt's hint words is dropped. It is on when `OPENAI_API_KEY` is set; `?ears=chrome` turns it off (for slow Wi-Fi). **Privacy:** audio is sent only for that one turn, is not stored on the server, and is never logged.
- **Mishearing:** the place you say is always read back for a yes/no. If the speech engine is unsure (low confidence), Mahiti reads back what it heard and asks if that is what you meant. If nothing is heard twice, it opens a text box without losing the conversation. Kannada and Devanagari digits become 0-9.
- Typing is only a fallback for accessibility. Every step can be done by voice.

## Two modes

| | No key (default) | Optional key |
|---|---|---|
| Drafting | Deterministic. Templates for 9 cases (road repair records, ration card delay, pension, mid-day meal funds, crop insurance, streetlights, drinking water, garbage collection, drains) and a generic template that keeps your own words | Same, except that for requests matching none of the 9 cases a model (OpenAI, or Gemini) rewrites the numbered points and gives an English version |
| Voice | Browser speech | VerbX speech-to-text and text-to-speech, browser as fallback |
| Legal facts | From the rules files | From the rules files. The model never sets fees, deadlines or offices |
| Names on forms | Mahiti's own Kannada/Devanagari transliteration | Same; VerbX translation for full sentences |

Copy `.env.example` to `.env` and fill in only what you have (`VERBX_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`). If a call fails or returns anything malformed, the app keeps the rules-only result. The VerbX and model paths are tested with mocked APIs.

## Where the legal facts come from

All fees, deadlines, exemptions and form details live in three JSON files. Each fact has a source URL and a `verified` flag:

- `rules/central-rti.json`: the RTI Act 2005 and the Central RTI Rules 2012. All 19 facts are verified: 30-day reply (s.7(1)), 48 hours for life or liberty, +5 days via an APIO (s.5(2)), deemed refusal (s.7(2)), no fee for BPL (s.7(5)), free if late (s.7(6)), First Appeal within 30 days (s.19(1)), second appeal within 90 days (s.19(3)), and others. The Act text was read from a Government of India ministry copy because India Code refused the request. The 2012 Rules are from the Gazette copy on cic.gov.in.
- `rules/karnataka-rti.json`: the Karnataka RTI Rules 2005. These are verified from official Karnataka Information Commission documents: the Rs 10 fee, the Form-A fields, and the payment modes named on Form-A (IPO, DD, cash). The state RTI Online portal and the Kannada term for PIO are also verified. These are **not yet verified** (they come from Indian Kanoon's text of the rules only): the full list of payment modes, the BPL cap of 100 free pages, the copy fees, and the absence of a First Appeal fee. The app marks them as unverified wherever they appear.
- `rules/karnataka-rti.json` also holds the 2026 changes, each verified against an official document: RTI and first appeals are handled only on rtionline.karnataka.gov.in since 2 Dec 2026 (GO PRSEI 113 RTI 2026), and paper RTIs must be registered there within 2 working days, which is a Sakala service (PRSEI 134 SSM 2026).
- `rules/authorities-karnataka.json`: which office handles each case. Only a place that names Bengaluru goes to the Greater Bengaluru Authority corporations. Mysuru, Tumakuru, Hubballi-Dharwad and the other city corporations get their own office, and any other town gets the municipal council wording. **None of these are verified** against an official list yet; the sources are news reports, court orders and older documents. The app and the PDF tell the user to confirm the office and the PIO's address before filing.
- `rules/services-karnataka.json`: the "How do I apply" facts, each with its source and `verified` flag.

Tests check that every fact has a source, that the core deadlines are verified, and that changing a value in the rules file changes the draft, so nothing legal is hard-coded.

## Project layout

```
server.js              start the web server (port 3000)
api/index.js           the same app as a Vercel function
src/app.js             HTTP routes: rules, draft, pdf, appeal, improve, services, tts, stt, translate, stat(s)
src/pdf.js             PDF in Kannada/Hindi + English (pdfkit, Noto Sans fonts, proper Indic shaping)
src/llm.js             optional OpenAI / Gemini rewrite, off without a key
src/verbx.js           optional VerbX speech and translation, off without a key
src/stats.js           anonymous counts for the impact strip (numbers only)
extension/             the Mahiti Chrome/Edge extension (see extension/README.md)
public/demo/           a Seva Sindhu-style demo form for the extension
scripts/               real-Chrome rehearsal checks (playwright-core)
src/rules.js           loads the rules files
public/                the web page (no build step)
public/shared/         flow, drafter, case templates, word lists, UI text; used by the browser and the tests
rules/                 legal facts with sources
test/                  node:test suites
```

## Limits (honest list)

- **Not legal advice.** Mahiti drafts; the citizen checks, signs and files. It never files anything.
- **AI facts.** When neither a knowledge file nor an official page has a fact, gpt-4o's answer is shown and spoken with "please confirm". Known gaps: pension amounts, the Bengaluru e-Khata fee, and whether new Gruha Lakshmi or Shakti applications are open now.
- **The office table is unverified.** Point 5 (the PIO's designation and address) is Mahiti's best guess for each case and must be confirmed. The ward or village becomes part of the office line, but Mahiti does not look up the actual division office.
- **Speech recognition depends on the browser** and on Google's servers behind Chrome's Web Speech API. Quality on rural dialects and noisy places has not been measured. A Kannada voice for read-back depends on the device.
- **Words you speak are not translated in no-key mode.** A point you change by voice, your name, the place and the period stay in your words in both columns, and English points you change are marked "(in the applicant's words)".
- **"My requests" is stored only in your browser** (localStorage). There is no account and no server storage. The 30-day count runs from the filed-on date you give, or from the day you saved it until you do.
- **Reminders are calendar files** (.ics, day 25 and day 31), not SMS. Working-day counts skip weekends but not public holidays, and say so.
- **The extension** is tested on our demo form. Real government sites can block it with iframes or strict page rules; it never submits, and captcha and OTP always stay with the person.
- **The Karnataka Kannada form labels** are Mahiti's own wording. The official Kannada Form-A uses an old font encoding that could not be read as text.
- The app was tested in headless Chromium using the typed path through to the PDF and the First Appeal. Live microphone input and spoken read-back still need a test on a real phone.

## Licence

Code: MIT. Village data: LGD (Ministry of Panchayati Raj), Government Open Data License - India. Fonts in `public/fonts`: Noto Sans, Noto Serif Kannada, Manrope and Instrument Serif, all under the SIL Open Font License 1.1 (`public/fonts/OFL.txt`).
