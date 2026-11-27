# Mahiti Voice: pitch deck text

India Runs on Voice / Build for Bharat, Round 2. Theme: public infrastructure and civic services.
Builder: Ankith M, Bengaluru (Kannada speaker).

---

## 1. Problem and solution

**The problem**
- The RTI Act 2005 lets any citizen ask a public office for information. The office must reply within 30 days, and within 48 hours when life or liberty is at stake.
- To use the right you have to find the correct office, write the request in a formal format, pay the right fee the right way, and keep track of the deadlines and the First Appeal.
- All of this happens in written English or formal Kannada. That shuts out the people who most need answers: farmers, older citizens and first-time filers, who know exactly what they want to ask but cannot write it as a legal application.
- RTI volunteers who file on behalf of others can spend an afternoon on a single request.

**The solution: Mahiti Voice**
- Tap the mic and say your question in Kannada, Hindi or English, in your own words, mixed languages included.
- Mahiti asks a few short questions back by voice: which ward or village, since when, your name and address, and whether you have a BPL card.
- It drafts the application in the Karnataka Form-A order. The draft has the office, the information sought as numbered points that ask for records (work orders, amounts, registers, officer names), the period, the Rs 10 fee and how to pay it, and the BPL exemption line when it applies.
- It reads every point back aloud. You say OK, change or remove, and on "change" you speak the new wording.
- You get a ready-to-file PDF with your language and English side by side, or the text to copy. You also see the date the reply is due.
- If no reply comes, Mahiti drafts the First Appeal under Section 19(1).
- Every legal fact (fee, deadlines, exemption, form) comes from a rules file built from the RTI Act and the Karnataka RTI Rules, with a source link for each fact. Nothing legal is guessed by a model.

**What works today (prototype)**
- The full flow works end to end by voice, Kannada first, with no API keys.
- There are five built-in request types: road repair, ration card delay, pension status, school mid-day meal funds and crop insurance. Any other request works too, using a generic template that keeps your own words.
- The PDF is shaped correctly in Kannada and Devanagari, and a First Appeal PDF is included.

---

## 2. Who it is for, and how many

**Users**
- First-time and rural filers in Karnataka: a farmer chasing a crop-insurance claim, a pensioner whose pension stopped, a parent asking where the school meal money went, or a resident whose ward road was dug up and left.
- Older citizens and people who read English poorly. Hearing the draft read back lets them check it before signing.
- RTI volunteers and civil society groups who file for others. A voice draft in minutes lets one volunteer help many more people.

**How many**
- India: an estimated 40 to 60 lakh RTI applications are filed every year. This is a study estimate (RaaG and CES, 2014), cited in the Satark Nagrik Sangathan report cards, not an official count. Many more people never file at all.
- Karnataka: Kannada is the first language of 4.37 crore people (Census 2011, mother tongue). That is the starting market, because the builder can test in person with Kannada speakers at home.
- The design carries over to other states: the legal facts sit in a per-state rules file, and the speech layer already handles Hindi and English.

**How we will know it works (pilot targets)**
- A ready-to-file application in under 5 minutes, against an afternoon today.
- At least 8 in 10 drafts accepted by a practising RTI volunteer without changes.
- 100 people filing their first ever RTI.
- At least half of the no-reply cases going on to a First Appeal.
- Most requests made fully by voice in Kannada or Hindi.

---

## 3. What it depends on, and what happens if each piece goes down

| Piece | Used for | If it goes down or fails |
|---|---|---|
| Browser speech recognition (Web Speech API; in Chrome it sends audio to Google's speech service) | Turning speech into text, in kn-IN, hi-IN and en-IN | The app shows a text box and the flow continues unchanged. The drafting and PDF do not depend on it. Next step: an alternative Indic speech-to-text engine (for example Bhashini, or a self-hosted model) behind the same interface |
| Device text-to-speech voices | Reading the draft back aloud | If the device has no Kannada voice, the app says so and shows every line on screen. The read-back order and commands stay the same |
| Rules files (RTI Act 2005, Central RTI Rules 2012, Karnataka RTI Rules) | All fees, deadlines, the BPL exemption, Form-A fields, First Appeal timing | A missing fact is shown as "check with the office", never guessed. Facts not yet verified against an official source are marked as such in the app and the PDF |
| Office table (which office handles each case) | Point 5, the PIO's designation | The biggest accuracy risk. Not yet verified against official lists, so the app and the PDF ask the user to confirm the office before filing. Plan: verify with RTI volunteers and department websites during the pilot |
| Optional language model (Gemini API key) | Better wording for requests outside the five built-in cases | Off by default. If the key is missing, the call fails or the answer is malformed, the app keeps the rules-only draft. The model never sets legal facts |
| Hosting (Vercel free tier, or Docker on any machine) | Serving the page and making PDFs | The app is one small container with no database. It can be moved to any host, or run on a volunteer's laptop with `docker compose up` |
| User's browser storage | "My requests" list and the 30-day countdown | If it is cleared, the list is lost but the PDFs already downloaded are unaffected. Plan: optional sync for volunteers |

**Main risks**
- A wrong draft (wrong office, vague points) gets rejected or ignored, and a first-time filer loses trust in the right itself. Limits on this: legal facts come only from the rules file, the place is confirmed by voice, the citizen approves every line, and Mahiti never files on anyone's behalf.
- Speech recognition on rural dialects and in noisy places. That is why the pilot starts with people the builder can test with in person, and why the typed fallback is always there.
- Privacy. Names and addresses stay in the browser and in the PDF. Nothing is stored on the server.

---

## 4. Launch plan

**First users (weeks 1 to 8)**
- About 100 first-time filers in Bengaluru and one rural taluk, reached through 2 RTI volunteer groups and people the builder knows at home.
- Sit with each user and watch them finish an application unaided, then note where speech or wording failed.
- Have a practising RTI volunteer review every draft, to track the 8-in-10 acceptance target and to verify the office table.

**Make it reliable**
- Verify the remaining Karnataka facts (full payment modes, the BPL page cap, copy fees) against the Karnataka Gazette or DPAR, and the office for each case against department lists.
- Add the official Kannada Form-A wording once a readable copy is found.
- Add reminders on day 25 and day 31, and voice-driven First Appeal read-back.

**Grow**
- Volunteers first: one volunteer with Mahiti on a phone can help a whole queue of people at a gram panchayat or ward office.
- Share by WhatsApp: the finished application already goes out as a WhatsApp share, so each filed request is also an invitation.
- More request types from real pilot requests, each with its own template and office.
- Other states: add a rules file for each state (fee, form, offices) and a speech language. Hindi-speaking states come next.
- Stays free for citizens. Costs stay near zero because the default path needs no paid API.
