# Mahiti: live sources it can call at runtime

Checked 13 Dec 2026 from a dev machine in India using plain `curl` with a browser User-Agent. Nothing here needs an account, and nothing was submitted through a captcha.
Legend: **TESTED** = I called it and got the response described. **REACHABLE** = the page loaded but I did not drive its form. **UNREACHABLE** = the request timed out from here (often geo or WAF; try again from the server). **UNVERIFIED** = known from documentation or memory only.

## 0. Name risk: "Mahiti Kanaja" vs our "Mahiti"

**Mahiti Kanaja** (ಮಾಹಿತಿ ಕಣಜ, https://mahitikanaja.karnataka.gov.in) is the Government of Karnataka's own portal. It publishes information proactively under RTI Act Section 4(2) (this is quoted from its own FAQ page) and runs a helpline: 080-22258338, mk.helpline@karnataka.gov.in.

- **Risk.** Judges, users or the government could read "Mahiti" as an official app, or as a copy or impersonation of Mahiti Kanaja. In a govt-services product, that confusion can cost trust and could bring a takedown request.
- **Opportunity.** Mahiti Kanaja is exactly the data layer Mahiti needs. The pitch can be "Mahiti is the voice front-end to Mahiti Kanaja and Seva Sindhu", which shows we use official data and don't compete with it.
- **Do now.**
  1. Always show "unofficial / not a Government of Karnataka app" in the UI and the deck.
  2. Never use the GoK emblem or the Mahiti Kanaja logo.
  3. Cite Mahiti Kanaja as a source by name.
  4. Think about a distinct full name, for example "Mahiti Voice" or "Mahiti – ಧ್ವನಿ ಸಹಾಯಕ".
  5. Answer the judges' question "Is this related to Mahiti Kanaja?" up front.

## 1. Open JSON APIs (direct fetch, no key) — use these live

### IFSC lookup (Razorpay) — TESTED, open
- `GET https://ifsc.razorpay.com/{IFSC}`
- Sample: `https://ifsc.razorpay.com/SBIN0000813` returns 200 JSON `{BANK, BRANCH, ADDRESS, CITY, DISTRICT, STATE, MICR, UPI, NEFT, RTGS, IMPS, SWIFT, IFSC}`.
- A bad code returns 404 with the body "Not Found".
- Auth: none. Rate limit: none published. It is open source (razorpay/ifsc), so you could bundle the dataset if you want offline use.
- Use for: "Is my bank branch right for the DBT?" and reading a branch address aloud.
- Cache: 30 days (the data changes rarely).

### PIN code / post office (India Post data via api.postalpincode.in) — TESTED, open
- `GET https://api.postalpincode.in/pincode/{6-digit}` returns `[{Status, Message, PostOffice:[{Name, BranchType, District, Division, Block, State, Pincode}]}]`.
- `GET https://api.postalpincode.in/postoffice/{name}` does a fuzzy match across all of India. "Jayanagar" returned Odisha's Bijayanagar first, so **filter `State == "Karnataka"`**.
- Auth: none. Rate limit: unpublished. It is a community service and sometimes slow, so set a 5 s timeout and cache.
- Use for: turning a spoken PIN into district/taluk, then routing to the right DC office or Grama One.
- Cache: 30 days.

### data.gov.in OGD API — needs a free key (account), so OUT OF SCOPE for now
- `GET https://api.data.gov.in/resource/{resource-id}?api-key=KEY&format=json&limit=N`
- Calling it without a key returns 400 `{"error":"Authorization field missing"}` (TESTED).
- Getting a key needs a data.gov.in sign-up. Ankith would have to create the account.
- `https://data.gov.in/robots.txt` = `Disallow: /`. Do not scrape the HTML catalogue; use the API only.
- Worth it later for static datasets, for example scheme beneficiary counts or Karnataka district lists.

### LGD (Local Government Directory) — UNREACHABLE from here
- https://lgdirectory.gov.in timed out from this machine.
- LGD publishes download files and SOAP/REST "web services" (lgdirectory.gov.in → Downloads / Web Services). These are UNVERIFIED and some need registration.
- **Recommendation:** download the Karnataka state → district → taluk → GP/village list once (CSV) and ship it as static JSON. Don't call it at runtime.

## 2. Karnataka government portals (HTML, no public API)

### Seva Sindhu — REACHABLE
- Home: https://sevasindhu.karnataka.gov.in/ redirects to `/Sevasindhu/Kannada` (200).
- `robots.txt` returns 404, so there are no stated restrictions. It is still a govt site, so scrape politely: 1 request/s at most, and cache.
- Guarantee schemes portal (Gruha Lakshmi, Gruha Jyothi, Yuva Nidhi registration): https://sevasindhugs.karnataka.gov.in/ (linked from Mahiti Kanaja).
- Gruha Jyothi Aadhaar de-link page: https://sevasindhu.karnataka.gov.in/GruhaJyothi_Delink/GetAadhaarData.aspx (linked from Mahiti Kanaja).
- Application status: the "Track application status" page on Seva Sindhu takes an application/reference number. It is an ASP.NET postback, and some flows ask for a captcha or OTP. **Do not automate it.** Deep-link the user to it and read out what they need to type.
- Use **Firecrawl** to pull service pages (service name, documents needed, fee, time limit) **offline/nightly** into `services-karnataka.json`. Don't do that per call.

### Sakala (Guarantee of Services, GSC number) — UNREACHABLE from here
- https://sakala.kar.nic.in timed out from this machine.
- Citizens get a **GSC number** (Guaranteed Services to Citizens) on the acknowledgement. Status is checked on the Sakala site with that number. The exact URL format is **UNVERIFIED** because the site would not load. Many Sakala services now run through Seva Sindhu, so try Seva Sindhu tracking first.
- Runtime plan: ask for the GSC number, validate the format locally, and give a deep link plus spoken steps. Don't scrape it.

### Mahiti Kanaja — REACHABLE (most useful single source)
- https://mahitikanaja.karnataka.gov.in/ (200). `robots.txt` returns 404 (no stated rules).
- Pages linked from the home page (TESTED as links; I did not fill the forms):
  - Gruha Lakshmi status: `https://mahitikanaja.karnataka.gov.in/Gruhalakshmi/GuhalakshmiStatus?ServiceId=5630&Type=SP&DepartmentId=3136`. Plain curl got an **empty body**, so the page needs a session/JS. Use Firecrawl or a browser.
  - Pension data: `/Pension/PensionData?ServiceId=1045&Type=TABLE&DepartmentId=1011&TemplateType=DROPDOWN`
  - FIR status: `/Police/FIRStatus?ServiceId=2068&Type=TABLE&DepartmentId=1022&TemplateType=DROPDOWN`
  - RTC info (land record summary): `/Revenue/RevenueRTCInfo?ServiceId=1020&Type=TABLE&DepartmentId=2066&TemplateType=DROPDOWN`
  - Village map: `/Revenue/RevenueVillageMap?ServiceId=1023&Type=TABLE%20&DepartmentId=2066&TemplateType=DROPDOWN`
  - Catalogues: `/department`, `/AllService`, `/AllService/TrendingService`, `/StaticPages/QuickServices`, `/StaticPages/GramaPanchayat`, `/StaticPages/TalukaPanchayat`, `/StaticPages/faq`, `/StaticPages/Go_orders`, `/StaticPages/Circulars`
- Pattern: each service has `{Dept}/{Action}?ServiceId=&DepartmentId=&Type=TABLE|SP&TemplateType=DROPDOWN`. Results come back through dropdown → postback/AJAX. I found **no public JSON API**.
- Plan:
  1. Nightly Firecrawl of `/AllService` and `/department` to build a service index (name → URL), stored with Kannada names.
  2. At runtime, deep-link to the right Mahiti Kanaja page and speak the steps.
  3. Only try live Firecrawl extraction for the Gruha Lakshmi status, and only if that page shows a result without OTP/captcha. Check by hand first.

### Ahara (Food & Civil Supplies, ration card) — REACHABLE
- https://ahara.karnataka.gov.in/ (200). `robots.txt` returns 404.
- The e-Services page `/Home/EServices` has anchors for eRationCard, eStatus (New RC request status, Amendment request status, DBT status), Fair price shop and Rates.
- Status pages found on the e-services page (older host ahara.kar.nic.in):
  - New ration card application: `https://ahara.kar.nic.in/public_new_rc`
  - Amendment: `https://ahara.kar.nic.in/rcamend/`
  - Aadhaar-scheme / DBT info: `https://ahara.kar.nic.in/status1/aadhaarschemeinfo.aspx`
  - Several `ahara.karnataka.gov.in/fcs_verify_*/main.aspx` pages are district-zone (b/k/m) variants for "show ration card details". These are ASP.NET forms.
- Documents worth caching (static, fetch once): `/Aharadept/Doc/BPL_Criteria.pdf`, `/Aharadept/Doc/citizen_charter_english.pdf`, `/Aharadept/Doc/citizen_charter_kannnada.pdf`, `/Aharadept/Doc/faq_kan_rc.pdf`, `/Aharadept/Doc/newaplrc.pdf`.
- Runtime: deep-link plus spoken steps. Some status checks need an OTP to the registered phone, and the **user** must type that OTP.

### Bhoomi RTC / land records — REACHABLE but robots says NO
- https://landrecords.karnataka.gov.in/service2/ (200), but `robots.txt` = `user-agent: * / Disallow: /`.
- The RTC view also has a captcha. **Do not scrape or automate.** Deep-link only: "Open landrecords.karnataka.gov.in/service2, choose district → taluk → hobli → village → survey number."
- Mahiti Kanaja's RevenueRTCInfo page (above) is the friendlier official alternative.

### DBT Karnataka (scheme payment status) — UNREACHABLE from here
- https://dbtkarnataka.gov.in timed out. The citizen route is the **"DBT Karnataka" Android app** (Aadhaar + OTP), which shows Gruha Lakshmi / Anna Bhagya / other DBT payments. It needs the user's own OTP, so Mahiti should **explain how to use the app**, not proxy it.

### Kaveri 2.0 (property registration, EC) — UNREACHABLE from here
- https://kaveri.karnataka.gov.in timed out. It needs a login for most services. Deep-link only.

### Karnataka One / Grama One — REACHABLE
- https://www.karnatakaone.gov.in/ (200). Use it for the centre locator and service list. Firecrawl nightly if needed.

### BBMP / GBA — REACHABLE, robots allows
- `https://bbmp.gov.in/robots.txt` = `Disallow:` (empty), so everything is allowed. Property tax and e-Khata pages are now under Greater Bengaluru Authority (e-Aasthi 2.0, Sept 2026 per news). Firecrawl the help pages nightly.

## 3. Recommended architecture (Node/Express)

1. **Direct fetch, live, cached:** IFSC (30 d TTL) and PIN code (30 d TTL). Use `fetch` with a 5 s timeout and an in-memory LRU, plus a JSON file on disk for the demo.
2. **Firecrawl, nightly/offline, never in the voice hot path:**
   - Seva Sindhu service pages
   - Mahiti Kanaja `/AllService` + `/department`
   - Ahara citizen-charter PDFs
   - Karnataka One service list
   - GBA e-Khata help
   Store the output as `knowledge/*.json` with `fetched_at`. A 3-10 s scrape inside a voice turn is too slow.
3. **context.dev:** use it as a fallback extractor when Firecrawl fails on an ASP.NET page. Same offline rule.
4. **Deep-link + spoken steps (no automation):** anything behind OTP, captcha, login, or robots `Disallow` (Bhoomi, Kaveri, DBT app, Seva Sindhu tracking, Ahara status). The user types their own OTP; Mahiti never asks for it.
5. **Politeness:** 1 req/s per host, identify with a plain UA, back off on 429/5xx, and respect robots for every crawl. Every answer cites `source_url` + `fetched_at` aloud: "According to Seva Sindhu, checked today…".
6. **Myths feature:** match the user's claim against `karnataka-faq.json`. Speak `a_kn`/`a_en`, then say how confident we are (high = official source; medium = news / secondary).

## 4. Still to verify by hand (5 min each, in a browser)
- Sakala status URL format with a real GSC number.
- Whether the Mahiti Kanaja Gruha Lakshmi status shows a result without OTP (and which input: ration card no. or Aadhaar).
- Current Sakala compensation cap: Rs 500 (2011 Act) vs reported Rs 1,500 after the Aug 2026 amendment.
- Whether new BPL ration-card applications are open in Dec 2026.
