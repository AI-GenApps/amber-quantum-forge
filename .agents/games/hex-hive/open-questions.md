# Hex Hive — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Store name. Three original proposals from G1: **Queen's Comb**, **Waxwing Hive**, **Sixfold Comb**. The working name "Hex Hive" is used until the owner confirms one. None is copied from a known game, but no trademark or store search has been run (agents have no access); the owner or the G5 agent should check store search results and USPTO/EUIPO for each before confirming. "Hex Hive" itself is a plain descriptive name and likely has collisions on the stores | G1 agent (proposals), owner (choice) | Approval gate | Proposed |
| Q2 | Final tile or tier art language and celebration effects. G2 answer: code-drawn hexagon tiles with tier numbers and "honey drops"; generated tile art replaces the tile face in G5 (slots `tile-1..14`) | G2 agent | G2 | Answered in code, art in G5 |
| Q5 | G3: bundled music or sound files (CC0) instead of the synthesised sounds, and an optional music switch | G3 agent | G3 | Open |
| Q6 | `e2e/boot.spec.ts` only checks the h1 on first launch (still passes: onboarding shows the game name as h1). A fuller Playwright flow (play, reload, daily) can be added by the owner of `e2e/`; `.agents/resources/2026-12-13/merge-games/hex-hive/G2/capture.mjs` is a working script | Orchestrator | G3 | Open |
| Q3 | Privacy policy and support contact for the store listing | Owner | Store submission | Open |
| Q4 | Firebase project, Apple Sign-In and Google client ids for this app (not created in build mode) | Owner | TestFlight mode | Open |
