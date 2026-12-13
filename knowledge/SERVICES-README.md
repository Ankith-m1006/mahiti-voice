# Karnataka services knowledge (checked 13 Dec 2026)

Two files, built for Mahiti's "how do I apply" answers.

## karnataka-services.json

There are 26 service objects. They use the schema from the brief, plus `who_note` and `notes`. The file also has shared `operator_centres` and `helplines` blocks.

The `confidence` field counts:
- 16 are `verified`. Their key facts (portal, fee or days, documents) were read on an official page. Most come from Seva Sindhu's own public service-detail JSON (`https://sevasindhu.karnataka.gov.in/api/Service/{id}`), which feeds the "Departments & Services" pop-ups. These cover the income, caste and residence certificates; the old-age, widow and disability pensions; e-Swathu Form 11A/11B; the labour card; SSP; ration (new, correction, BPL) from ahara.karnataka.gov.in; RTC (landrecords); and RTI (rtionline.karnataka.gov.in). Aadhaar and passport facts are carried over from the 11 Dec verified `../services-karnataka.json`.
- 7 are `secondary`: Bengaluru e-Khata, Gruha Lakshmi, Gruha Jyothi, Yuva Nidhi, birth/death, Shakti and Arogya Karnataka. The official portal exists and was linked, but the details come from news and explainer sites.
- 3 are `unverified`: mutation process, PAN and voter ID. These pages were not fetched in this pass.

Rules:
- Fees and days are `null` when not found. Nothing was guessed.
- `sakala_days` holds the delivery days that Seva Sindhu publishes. These were not cross-checked on sakala.kar.nic.in.
- Mahiti should say "please confirm" for anything `secondary` or `unverified`.

## seva-sindhu-services-list.json

This holds 2,055 service entries across 140 departments. Each entry has the Seva Sindhu id, the name in English and Kannada, the department, the Apply URL, a flag for whether it redirects to a department site, and delivery days. It was pulled from the public JSON behind the Departments page (`/api/dept` and `/api/dept/{id}`). No login or captcha was needed, and requests were paced at about 0.3 s. Some names appear twice (old and new entries). Fee fields are only in the per-service API (`/api/Service/{id}`), so they are empty in this list.

## Conflicts to know

- **Income/caste certificate fee:** Seva Sindhu says Rs 40 application fee plus Rs 35 service charge at a centre, free online. The Nadakacheri procedure page says Rs 25.
- **Sandhya Suraksha income limit:** Seva Sindhu text says below Rs 20,000 a year. August 2026 news says the pension income limit rose to Rs 1.2 lakh.
- **sevasindhugs.karnataka.gov.in:** this guarantee-scheme page is still the 2023 launch version. For example, it says "Gruha Jyothi from June 18". Do not use its "open" status as current.
- **Bengaluru e-Khata:** bbmp.gov.in is now titled "GBA - Greater Bengaluru Authority". bbmpeaasthi.karnataka.gov.in renders by script, so its fee and helpline could not be read. The sources disagree on both.

## Biggest gaps

1. Monthly pension amounts (old-age, widow, disability) were not found on any official page.
2. The fee and helpline for Bengaluru e-Khata on the official portal.
3. Whether fresh Gruha Lakshmi and Shakti smart-card applications are open in December 2026.
4. Fees for the birth/death certificate copy, mutation, digitally signed RTC and labour card.
5. The dsssp.karnataka.gov.in domain does not resolve, so pension facts come from Seva Sindhu only.
6. Arogya Karnataka helpline and SAST page details.
7. PAN, voter ID and passport helplines are not verified.
