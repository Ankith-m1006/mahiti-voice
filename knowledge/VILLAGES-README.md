# Karnataka villages knowledge file (Mahiti)

Built 13 Dec 2026 from the Local Government Directory (LGD) snapshot of 8 Dec 2026.

## Files

- `karnataka-villages.json`: the full set. 30,775 villages, 4.5 MB, compact JSON array, UTF-8. Sorted by district, taluk, GP, village.
- `karnataka-villages.json.gz`: the same file gzipped (0.43 MB).
- `karnataka-villages-sample.json`: Tumakuru (2,744), Mysuru (1,384) and Bengaluru Rural (1,171) only. 5,299 rows.
- `build-villages.py`: the script that builds the three files from `raw/`. Run it with `python -I build-villages.py <knowledge dir>`. It needs `pyarrow`.
- `raw/lgd-ramseraph-2026-12-08/`: the parquet files used, each with its JSON metadata sidecar. All five SHA-256 hashes match the sidecars.

## Coverage

- 31 districts and 240 taluks. This includes the newer districts Vijayanagara and Bengaluru South. Bengaluru South is the old Ramanagara district, so Magadi, Kanakapura and the other former Ramanagara taluks are listed under it.
- 5,936 gram panchayats. Every village maps to a GP.
- 438 villages are marked `"status":"Un-Inhabitant"`.

## Fields

- `village`: village name in English, as LGD spells it.
- `village_kn`: village name in Kannada script. Only 64 rows have it (see Known gaps).
- `gp`: name of the gram panchayat that covers the village, in English.
- `gp_code`: LGD local-body code of that GP.
- `gp_kn`: GP name in Kannada script. Only 18 rows have it.
- `gp_also`: other GPs this village is also mapped to. Only 3 villages have this.
- `taluk`: LGD sub-district (taluk) name.
- `district`: LGD district name. The current names are used, e.g. Tumakuru, Mysuru, Belagavi, Kalaburagi.
- `lgd_code`: LGD village code, which is a permanent ID.
- `census2011`: Census 2011 village code. It is missing for villages created after 2011.
- `status`: only present when the village is not "Inhabitant".

## Sources

1. Local Government Directory, MoPR, Government of India: https://lgdirectory.gov.in/ (Karnataka is state code 29).
   - The official download page is https://lgdirectory.gov.in/downloadDirectory.do. It uses a captcha, so it was not used directly.
2. The LGD mirror at ramSeraph/opendata, which scrapes LGD every day and republishes it: https://ramseraph.github.io/opendata/lgd/
   - Release: https://github.com/ramSeraph/opendata/releases/tag/lgd-parquet-latest
   - Datasets used:
     - `villages`: all-India, 677,843 rows. This gives the Kannada name, status and census code.
     - `gp_mapping`: 694,995 rows, village to GP. This gives the GP, taluk and district.
     - `pri_local_bodies`: GP names in Kannada.
     - `subdistricts` and `districts`.
   - The original CSV 7z files are in release `lgd-latest`, e.g. `gp_mapping.08Dec2026.csv.7z`.
3. Licence: Government Open Data License - India (GODL), https://data.gov.in/sites/default/files/Gazette_Notification_OGDL.pdf. GODL allows reuse with attribution, so credit "Local Government Directory, Ministry of Panchayati Raj".

## How to refresh

```
B=https://github.com/ramSeraph/opendata/releases/download/lgd-parquet-latest
curl -s https://api.github.com/repos/ramSeraph/opendata/releases/tags/lgd-parquet-latest \
  | python -I -c "import sys,json;[print(a['name']) for a in json.load(sys.stdin)['assets'] if a['name'].split('.')[0] in ('villages','gp_mapping','pri_local_bodies','subdistricts','districts')]" \
  | tr -d '\r' | while read n; do curl -sLO "$B/$n"; done
```

The file names include the snapshot date and a hash, so put them in a new `raw/` folder. The build script finds the files by prefix.

## Known gaps

- **Kannada names are almost missing.** The `village_name_local` field in LGD is empty or a Latin copy for about 99.8% of Karnataka villages. Only 64 villages and 18 GPs have real Kannada script. Mahiti has to transliterate or match by sound (e.g. Kannada speech to an English or phonetic key) and must not rely on `village_kn`. The Census 2011 Karnataka village directory and Karnataka Panchatantra (https://panchatantra.kar.gov.in) may have Kannada names, but neither was fetched: neither had a login-free bulk download within the time box.
- **Spellings vary.** For example, the village "Alurdoddanahalli" is in GP "Alooru Duddanahalli". Use fuzzy and phonetic matching.
- **Urban areas are not included.** Towns and wards (urban local bodies) are not in this file.
- **Hamlets are not included.** LGD stops at the revenue village. Hamlets (e.g. tandas, kopals) are not listed, so a person may name a place that is not here.
- **LGD changes over time.** GPs are reorganised and districts renamed (e.g. Ramanagara became Bengaluru South). The snapshot is dated 8 Dec 2026.

## Use in Mahiti

This file helps Mahiti understand and suggest places. It is not authoritative. When Mahiti uses it to fill in a village, GP, taluk or district, it should read the match back to the user and ask them to confirm, for example: "ನಿಮ್ಮ ಗ್ರಾಮ X, ಗ್ರಾಮ ಪಂಚಾಯಿತಿ Y, ತಾಲ್ಲೂಕು Z - ಸರಿಯೇ?" ("Your village is X, gram panchayat Y, taluk Z - is that right?"). The person's own answer always wins over this file, especially in an RTI form addressed to a specific GP or taluk office.
