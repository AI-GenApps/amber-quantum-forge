# Source case study: Smoke Streets $30 ad test

Source: YouTube, "My Game Hit 1,000 Downloads With $30 of Ads. I Still Lost Money!", by Anass Dev
(@anassdev), published 2026-12-10, runtime 4:25. This is our own summary. Numbers are as quoted in
the video and were not independently checked.

## What happened

A solo developer built "Smoke Streets", an Android drifting game, in Godot. Stack: Godot, Firebase,
AdMob for ads, GameAnalytics on the free plan (official Godot SDK).

He ran a Meta (Facebook) ad test:
- Morocco only, ages 18+, about 5 days, total spend USD 30.70.
- 629 installs attributed to Facebook (1-day click window). Blended CPI about USD 0.05.
- Best creative, "Crash Ad": 512 installs for USD 23.67 (CPI about USD 0.046), about 81% of installs.
- Play Store downloads went from 50 to 1,000+. That includes organic or unattributed lift.
- Rating 4.7 stars from 28 reviews.

Then the results that mattered:
- D1 retention about 12%.
- AdMob revenue per player about USD 0.017 (about MAD 0.166).

## The money math

- Net per install = 0.017 - 0.05 = -0.033 USD.
- ROAS = 0.017 / 0.05 = 34%.
- So every install lost money, even though 1,000 downloads and a 4.7 rating looked like a win.

## Benchmarks quoted in the video

- Unity Hyper-Casual Guide (2024): CPI under USD 0.30, D1 38% on Android.
- Voodoo via GameAnalytics (2025): prototype CPI USD 0.20, D1 45%.
- GameAnalytics Mobile Benchmarks (2025): top 25% of games about 27% D1.

## Takeaways in the video

- Cheap installs are not profitable installs. Tier-3 geos give cheap CPI, but also low eCPM.
- Retention is the bottleneck.
- A high rating does not mean players come back.
- A small test is "a signal, not a verdict".
- Next video: the same test for a puzzle game, "Flowline".

Video chapters: hook, experiment, results, money math, what pros check, "the 4-step test", recap.

## What we do NOT know

The brief we were given does not list the creator's exact 4 steps. Do not present our 4-step procedure
in `SKILL.md` as his. It is our procedure, built on the video's framing: instrument and set thresholds,
buy a small test, read the matured cohort, decide.

## What we took from it

- The money math (net per install, ROAS, break-even CPI).
- The benchmark bars, adopted as studio rules with source and date cited each time.
- The warning that rating and download counts are not decision inputs.
- The creative skew: one ad took most of the installs.
- The geo point: measure ARPU in the same geo as the CPI.

## Limits

One game, one geo, one ad network, about 600 installs, a single ARPU window. It is a worked example,
not a law.
