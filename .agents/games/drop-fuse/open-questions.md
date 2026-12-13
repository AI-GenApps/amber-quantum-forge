# Drop & Fuse — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Three original store names proposed by G1: **Spark Cascade**, **Ember Drop**, **Kindle Columns** (the working name "Drop & Fuse" is used until the owner confirms one). Not yet checked for store or trademark collisions; the owner or the G5 agent must search the App Store and Play Store before the gate | G1 agent, owner | Approval gate | Proposed |
| Q2 | Final tile or tier art language (see `product.md`, Look and feel) and the celebration effects | G2 agent | G2 | Open |
| Q3 | Privacy policy and support contact for the store listing | Owner | Store submission | Open |
| Q4 | Firebase project, Apple Sign-In and Google client ids for this app (not created in build mode) | Owner | TestFlight mode | Open |
| Q5 | G2 needs UI names for the 12 tiers (sparks to stars) and the colour or glyph of each; the core only knows the numbers 1 to 12 and `WIN_TIER = 10` | G2 agent | G2 | Open |
| Q6 | G3 may bump the save to version 3 for settings and onboarding flags; add a step to `SAVE_MIGRATIONS` in `apps-games/drop-fuse-core/src/save.ts` (that file is G1-owned: ask for the change or extend it in G3 with a new migration only) | G3 agent | G3 | Open |
