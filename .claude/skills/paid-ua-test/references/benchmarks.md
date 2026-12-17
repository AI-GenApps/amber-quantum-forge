# Benchmarks

Studio rule (status: applied): use these as the bars for the decision table in `SKILL.md`.
They were quoted in the source video (Anass Dev, 2026-12-10), not checked by us against the original
reports. Always cite the source and date next to a number when you use it. Re-check a figure at the
original report before using it in an external document.

## Retention and CPI bars

| Metric | Value | Platform | Source (as quoted in the video) | Year |
|---|---|---|---|---|
| CPI for hyper-casual | under USD 0.30 | Android | Unity Hyper-Casual Guide | 2024 |
| D1 retention, hyper-casual | 38% | Android | Unity Hyper-Casual Guide | 2024 |
| CPI, prototype bar | USD 0.20 | not stated | Voodoo, via GameAnalytics | 2025 |
| D1 retention, prototype bar | 45% | not stated | Voodoo, via GameAnalytics | 2025 |
| D1 retention, top 25% of games | about 27% | not stated | GameAnalytics Mobile Benchmarks | 2025 |

## How we use them

- D1 below about 27%: below the top quarter of games. Do not scale.
- D1 27% to 38%: decent but under the hyper-casual bar. Iterate.
- D1 38% to 45% or more, with CPI under USD 0.20-0.30: a candidate to scale.
- The CPI bars are for hyper-casual. A game with a different genre or a higher-priced geo needs its own
  break-even CPI from the money math. Break-even CPI beats any benchmark.

## Reference point from the case study

Smoke Streets (source: Anass Dev, 2026-12-10): D1 about 12%, CPI about USD 0.05, ARPU about USD 0.017,
ROAS 34%. CPI was far under the bars, D1 was far under them too. Cheap CPI did not save it.

## Caveats

- Benchmarks vary by genre, geo, store and year. Treat them as bars for a go/no-go, not as targets to hit.
- CPI is cheap in Tier-3 geos but eCPM (ad revenue per thousand impressions) is also low there. Always
  compare CPI and ARPU from the same geo.
- A test of a few hundred installs has wide error on D1. A D1 near a bar is "inconclusive", not a pass.
- Retention numbers differ by how the tool defines a day (calendar day vs 24 hours after install).
  Write down which one you used.
