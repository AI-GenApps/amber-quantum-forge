# UA test worksheet

Copy this into `.agents/resources/<YYYY-MM-DD>/ua-test-<game-slug>/worksheet.md` and fill it in.
Fill Part A before any spend. Fill Part B and C after the cohort has matured.

## Part A. Plan (fill BEFORE spending)

| Field | Value |
|---|---|
| Game / slug | |
| Build version + store link | |
| Platform | Android / iOS |
| Owner approval (who, when, link to chat message) | |
| Budget cap (USD) | |
| Geo (ONE) | |
| Why this geo (scale target, or same geo as ARPU read) | |
| Dates (start, end) | |
| Creatives (2-3, name + hook) | |
| Target installs | about 500+ |
| Ad platform + objective | e.g. Meta, app installs |
| Attribution window | e.g. 1-day click |
| Analytics in place and verified on a device? | yes / no (if no, stop) |
| Revenue sources counted | AdMob / IAP / both |
| Crash-free rate on build | |

### Thresholds, written in advance

| Result | Rule |
|---|---|
| Kill | D1 below ____ % (default under 27%) twice, or ROAS has no path to 100% |
| Fix retention and retest | D1 between 27% and 38% |
| Scale | D1 at or above ____ % (default 38-45%) AND CPI at or under ____ (default USD 0.20-0.30) AND ROAS trend toward 100% |

## Part B. Results (fill AFTER the cohort matures)

| Field | Value |
|---|---|
| Spend (USD) | |
| Installs (attributed) | |
| Store downloads (incl. organic), for context only | |
| Cohort days read (D1, D7) | |
| D1 retention (%) | |
| D7 retention (%), if available | |
| Revenue per user, ARPU (USD) | |
| Window for ARPU (e.g. first 1 day, first 7 days) | |

### Per creative

| Creative | Spend | Installs | CPI | Share of installs |
|---|---|---|---|---|
| | | | | |
| | | | | |
| | | | | |

## Part C. Formulas

- CPI = spend / installs
- Creative CPI = creative spend / creative installs
- Share of installs = creative installs / total installs
- Net per install = ARPU - CPI
- ROAS = ARPU / CPI  (write as %, 100% = break-even)
- Break-even CPI = expected LTV per install (use ARPU window you measured, and say so)
- Total net = installs x (ARPU - CPI)
- ARPU = total revenue in the window / installs in the cohort
- D1 retention = users active on day 1 after install / users installed in the cohort

### Check with Smoke Streets (source, 2026-12-10)

- CPI = 30.70 / 629 = about 0.049, quoted as 0.05
- Top creative CPI = 23.67 / 512 = about 0.046
- Top creative share = 512 / 629 = about 81%
- Net per install = 0.017 - 0.05 = -0.033
- ROAS = 0.017 / 0.05 = 34%

## Part D. Decision

| Field | Value |
|---|---|
| Decision | scale / fix retention and retest / kill or pivot |
| Why (2-3 lines, with the numbers) | |
| What was NOT measured | |
| Sample-size warning | |
| Next spend proposed (needs new owner approval) | |
| Recorded in `.agents/games/<slug>/decisions-log.md`? | yes / no |
| Lesson sent to the Zyber Studio connector (`studio` app, `learnings`)? | yes / no |

## Part E. Evidence checklist

- [ ] Ads Manager export (campaign, ad set, ad level) saved under the evidence folder
- [ ] Analytics export (D1 / D7 by install cohort, revenue per user) saved
- [ ] Screenshot of the store listing as it was during the test
- [ ] Creatives saved (files or links)
- [ ] `README.md` in the evidence folder says what each file shows and which decision it supports
