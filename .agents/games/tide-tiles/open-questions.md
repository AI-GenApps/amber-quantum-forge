# Tide Tiles — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Store name. Proposed by G1 (original, none copied from a known game): **Brinebound** (the sea closes in on your board), **Ebbline** (the line the water draws and withdraws), **Tidemark Tiles** (keeps the working name's words). The working name "Tide Tiles" stays in `brand.ts` until the owner picks. Not yet checked for trademark or store-name collisions (no store search was possible in the build environment); check before the approval gate | Owner | Approval gate | Proposed |
| Q5 | Balance: median run of a lookahead bot is about 70 swipes (see `product.md`). G2 did not change it; confirm in G3 playtests with real people; knobs are `TIDE_PERIOD` and `RECEDE_TIER` in the core and `UNDO_LIMIT` in the app | G3 agent, owner | G3 | Open |
| Q2 | Final tile or tier art language and the celebration effects | G2 agent | G2 | Answered in G2: code-drawn sea finds from pebble to tide pearl, bubble-ring merges, foam sweep on recede (decisions D23 to D25). G5 may replace the tile art through the art slots |
| Q3 | Privacy policy and support contact for the store listing | Owner | Store submission | Open |
| Q4 | Firebase project, Apple Sign-In and Google client ids for this app (not created in build mode) | Owner | TestFlight mode | Open |
| Q6 | Sound is synthesized tones for now (decision D33). Does the owner want sampled CC0 audio and music in G3? | Owner | G3 | Open |
| Q7 | The daily result is kept on the device only until G4 submits it; G4 must read `meta.dailyRun.moves` (encoded swipes) and `save.daily[date]` | G4 agent | G4 | Answered in G4: `session.finish` hands `{date, moves}` (the core encoding, same as `meta.dailyRun.moves`) to the online client (decision D50) |
| Q8 | Undo is 3 per classic run (D28). Owner may prefer another number or none | Owner | Approval gate | Open |
| Q9 | Art review by the owner at the approval gate: the daily medallion's pearl came out pearl-gold (it reads a little like a low sun over waves) and the tier 1-5 tile rim is slightly thicker than the rim of tiers 6-15 (separate generation sheet). Both are inside the rubric; re-roll if the owner dislikes them | Owner | Approval gate | Open |
| Q10 | The onboarding diagram, How to play ladder and result sheet still draw glyph tiles in places that do not go through `TileView`; swapping them to the art needs changes outside the art slots (G2 files) | Orchestrator | Before release | Open |
| Q11 | No leaderboard name editor in v1 (D53); players show the server default name. Add a name field to the Account sheet in all five games, or accept the default | Owner | Approval gate | Open |
| Q12 | Real Apple and Google sign-in can only be tried on a device with a Firebase project (Q4); G4 covers them with a scripted linker and the fake-auth browser run | Owner | TestFlight mode | Open |
