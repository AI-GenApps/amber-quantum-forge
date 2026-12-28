---
name: paid-ua-test
description: Run a small paid user-acquisition test (about USD 30-100) on a mobile game to get a signal on Day-1 retention (D1), CPI and revenue per user BEFORE committing months of polish or scaling ads. Covers the hard gates (owner approval for spend, analytics that measure D1 by install cohort), a 4-step procedure, money math (net per install, ROAS, break-even CPI), a scale / iterate / kill decision table, and where to record results. Use when asked about an "ad test", "paid UA", "user acquisition", "CPI", "is this game worth continuing", "should we run ads", "D1 retention", "ROAS", "Meta ads test", or a "soft launch test".
---

# Paid UA test

A small ad test buys a few hundred installs so you can read three numbers on a real game:
CPI (cost per install), D1 retention, and revenue per user. It is a signal, not a verdict.
Run it before spending months on polish or a bigger ad budget.

The framework and the benchmark numbers below are studio rules (status: applied). Each number
carries its source and date. Source case study: `references/source-smoke-streets.md`.

## When to use / when not

Use it when:
- A game is playable, crash-free, and has (or will soon have) a revenue path: rewarded/interstitial ads or IAP.
- You are deciding "keep polishing", "scale", or "stop".
- You want a baseline D1 and ARPU before a soft launch.

Do not use it when:
- The game has no ad or IAP revenue path yet. Money math needs revenue per user. Finish the economy first
  (see `audit-game-and-prepare-for-release`, phase 11), or run the test for retention only and say so.
- The game is web-only with no install store. CPI and D1-by-install do not apply. Instead measure
  landing-page-to-first-play rate, session length and 1-day return visits on a small paid or organic push,
  and compare against the same decision logic (is the first session good enough to come back to?).
- The build is not stable. Ads on a crashing game only measure crashes.

## Hard gates (all must be true before any spend)

1. **Owner approval, in chat, for every ad spend.** Ads and payments are outward-facing. Get explicit
   approval of: the budget cap, the geo, the dates, and the creatives. Never create a campaign, change a
   budget, or spend without it. Approval for one test is not approval for the next.
2. **Analytics measure the right things.** You must be able to read D1 retention by install cohort, and
   ad and IAP revenue per user. Repo reality (checked 2026-12-17):
   - No Firebase Analytics, GameAnalytics or PostHog SDK exists in game code.
   - The AdMob client SDK exists only in Ludo: `apps-native/games/ludo/lib/src/net/ludo_ads_service.dart`,
     `ludo_ads_config.dart`, `state/ludo_rewarded_ads_state.dart`. Runbook:
     `docs-internal/gaming/ludo-revenuecat-admob-runbook.md`. Server-side AdMob reward verification
     (SSV) exists for Ludo (`packages/api/src/games/ludo/admob-ssv.ts`) and Merge Relay
     (`packages/api/src/games/merge-relay/ad-ssv*.ts`).
   - So for most games, **step 0 is instrumentation**. Do not buy installs until it is in and verified.
3. **Store listing is live and the build is crash-free.** Installs must come from the real store page.
   Check crash-free rate on a real device first.

If a gate fails, stop and report which one. Do not work around it.

## The 4-step procedure

This is our procedure, built on the video's framing. It is not the creator's own list of steps.

1. **Instrument and set thresholds in advance.** Add analytics (events, install cohort, D1/D7, ad and IAP
   revenue per user). Verify on a device that events arrive. Write the scale / iterate / kill thresholds in
   the worksheet BEFORE buying anything, so the result cannot be argued after the fact.
2. **Buy installs.** About 500+ installs, 2-3 creatives, ONE geo, 3-7 days. Pick the geo you would actually
   scale in, or at least measure revenue per user in that same geo: eCPM differs a lot per geo, so cheap
   installs in a low-eCPM country can still lose money. Keep the budget at or under the approved cap.
3. **Wait for the cohort to mature, then read.** Wait until the last installs have had their D1 (and D7
   if you will use it). Read: CPI, D1, D7 (if available), revenue per user, installs per creative.
4. **Decide.** One of: scale, fix retention and retest, or kill / pivot. Use the table below, write the
   decision and why, and ask the owner before any further spend.

Worksheet with all formulas: `references/worksheet.md`.

## Money math

- Net per install = revenue per user (ARPU) - CPI
- ROAS = ARPU / CPI (1.0 = 100% means you got your spend back)
- Break-even CPI = expected LTV per install. Pay less than this or you lose money.

Worked example, Smoke Streets (source, 2026-12-10): ARPU USD 0.017, CPI USD 0.05.
- Net per install = 0.017 - 0.05 = -0.033 USD (a loss on every install)
- ROAS = 0.017 / 0.05 = 34%
- Break-even CPI is about USD 0.017 for that ARPU. The CPI would need to fall by about two thirds, or ARPU
  would need to rise about 3x.

Note ARPU early in a test is a short-window number. LTV later is higher. Say which window you used.

## Decision table

Benchmarks (full list with sources: `references/benchmarks.md`): D1 about 27% is the top-25% mark for
mobile games (GameAnalytics, 2025); hyper-casual guide gives D1 38% and CPI under USD 0.30 (Unity, 2024);
a prototype bar is D1 45% and CPI USD 0.20 (Voodoo via GameAnalytics, 2025).

| D1 (Android) | CPI | Action |
|---|---|---|
| Below about 27% | any | Do not scale. Fix the first session, then retest. |
| 27% to 38% | any | Iterate. Improve the first 3 minutes, retest with a fresh small budget. |
| 38% to 45% or more | under USD 0.20-0.30 | Candidate to scale. Check ROAS and D7 first. |
| any | CPI above ARPU-based break-even | Do not scale until ROAS is above 100% or the plan has a clear path to it. |

Rating and download counts are NOT decision inputs. Smoke Streets had a 4.7 star rating from 28 reviews and
1,000+ downloads, and still had D1 about 12% and ROAS 34%. Cheap installs do not mean profitable installs.
Retention is usually the bottleneck.

## Reading creatives

- One creative usually takes most of the spend and installs. In the source, "Crash Ad" got 512 of 629
  installs (about 81%) for USD 23.67.
- Kill losing creatives early. Do not keep feeding a creative with no installs.
- The winning hook is a marketability signal: it tells you which moment of the game people react to.
  Save it. It can shape the store listing and the first-session design.
- A creative that gets installs but poor D1 sells something the game does not deliver. Note that.

## Where to record

- Evidence (exports, screenshots, spend sheets): commit under
  `.agents/resources/<YYYY-MM-DD>/ua-test-<game-slug>/` with a `README.md`. Never leave it only in `/tmp`.
- Decision and numbers: add to the game knowledge base `.agents/games/<slug>/` (`decisions-log.md`,
  `economy.md`, `open-questions.md`). Update it in the same commit as the decision.
- Lesson to the studio: add a lesson to the Zyber Studio connector, in the `studio` app skill `learnings`,
  and update its `paid-ua-test` skill if the procedure changed. Use the `executor-zyberstudio` connector.

## Connector tie-in

- The Zyber Studio connector has a matching `paid-ua-test` skill in the `studio` app.
- The Meta Ads hand-off agent there is `agent-selwin`.
- The claude.ai `meta-ads` connector may need authorizing before it can read campaign data. If it is not
  authorized, tell the owner and ask them to export the numbers by hand. Do not ask for tokens in chat.
- Reading campaign data is fine once authorized. Creating or changing campaigns still needs gate 1.

## Report format

End every test with: geo, dates, spend, installs, CPI, D1 (and D7), ARPU, ROAS, top creative share, the
decision, and what was NOT measured. Be honest about small samples: a few hundred installs is wide error.
