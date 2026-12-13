# Hex Hive — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Store name. Three original proposals from G1: **Queen's Comb**, **Waxwing Hive**, **Sixfold Comb**. The working name "Hex Hive" is used until the owner confirms one. None is copied from a known game, but no trademark or store search has been run (agents have no access); the owner or the G5 agent should check store search results and USPTO/EUIPO for each before confirming. "Hex Hive" itself is a plain descriptive name and likely has collisions on the stores | G1 agent (proposals), owner (choice) | Approval gate | Proposed |
| Q2 | Final tile or tier art language and celebration effects. G2 answer: code-drawn hexagon tiles with tier numbers and "honey drops"; generated tile art replaces the tile face (slots `tile-1..14`) | G2 agent | G2 | Answered: generated tiles shipped in the art milestone (D30 to D33) |
| Q5 | G3: bundled music or sound files (CC0) instead of the synthesised sounds, and an optional music switch | G3 agent | G3 | Open |
| Q6 | `e2e/boot.spec.ts` only checks the h1 on first launch (still passes: onboarding shows the game name as h1). A fuller Playwright flow (play, reload, daily) can be added by the owner of `e2e/`; `.agents/resources/2026-12-13/merge-games/hex-hive/G2/capture.mjs` is a working script | Orchestrator | G3 | Open |
| Q3 | Privacy policy and support contact for the store listing | Owner | Store submission | Open |
| Q4 | Firebase project, Apple Sign-In and Google client ids for this app (not created in build mode) | Owner | TestFlight mode | Open |
| Q7 | Colour-blind palette and generated tiles: with a tile file present, `TileFace` ignores the `safe` luminance palette (hue ramp only). Either tint the art in `Tile.tsx` (for example a CSS filter or a drawn luminance ring) or fall back to the drawn tile when `safe` is on. Needs an edit to `src/board/Tile.tsx` and its tests, outside the art milestone | Orchestrator | Before release | Open |
| Q8 | Home screen shows `key-art` as a hard-edged rectangle (the art's brown is a little lighter than the page background). A rounded corner or a feathered mask in the home stylesheet would hide it | Orchestrator | G2/G6 polish | Open |
| Q9 | Store names (Q1) are not part of art; art contains no text, so any confirmed name needs no art change | Owner | Approval gate | Info |
| Q10 | G4 was tested with fake identity and fake fetch only (no Firebase project, no dev API run). A manual pass against the dev API server with `VITE_ONLINE_FAKE_AUTH=1`, and later against a real Firebase project with Apple and Google, is still to do (TestFlight mode) | Orchestrator, owner | TestFlight mode | Open |
| Q11 | Leaderboard display name: `online.setDisplayName` exists in arcade-online but the game shows no name editor yet, so the board shows the server default name. Add a field in the Account sheet area if the owner wants it (needs a design decision on profanity handling) | Owner | Before release | Open |

