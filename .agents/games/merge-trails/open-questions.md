# Merge Trails — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Three original store names proposed by G1: **Cairnfall**, **Frostpath Puzzles**, **Mosswick Trails** (the working name "Merge Trails" is used until the owner confirms one). No trademark search was possible offline, so the owner must check each against the App Store and Google Play before choosing | Owner | Approval gate | Proposed, awaiting owner |
| Q2 | Final tile or tier art language (see `product.md`, Look and feel) and the celebration effects | G2 agent | G2 | Open |
| Q3 | Privacy policy and support contact for the store listing | Owner | Store submission | Open |
| Q4 | Firebase project, Apple Sign-In and Google client ids for this app (not created in build mode) | Owner | TestFlight mode | Open |
| Q5 | Should lock-and-key levels get an on-board hint for the key (G2 art/tutorial)? The rules need no change | G2 agent | G2 | Open |
| Q6 | Level difficulty for humans is untested: only solvability and 3-star reachability are proven. A playtest pass should re-tune `moveLimit` and `stars` in `src/levels/tuning.ts` by editing the factors in `scripts/solve-levels.ts` and re-running it | Owner, G2/G3 agents | After G2 | Open |
| Q7 | G4: submitting an "End run" daily (finished = false in the replay) to the leaderboard: the server must accept an unfinished replay for the daily or the client must only submit boards that ended by themselves. Needs a decision in `packages/api/src/games/arcade` | G4 agent, owner | G4 | Resolved in G4 (D38): only boards that end by themselves are submitted |
| Q8 | Bundled font and music loop (G5): the app uses system fonts and has no music | G5 agent | G5 | Open |
| Q9 | Art follow-ups outside the G3 paths: render `cell-stone`, `cell-ice`, `cell-lock` in `BoardView`; hide tile art in the colour-blind and high-contrast (`steady`) palette; move the `art.css` rule into `styles-board.ts`; show `board-backdrop` and `daily-medallion`; update `test/art.test.ts` (default `artUrl` is no longer null once art is bundled; call `artUrl(id, new Map())` for the fallback assertion) | Orchestrator, G5 agent | Before merge | Open (`test/art.test.ts` updated in G4) |
| Q10 | Owner review of the generated art (icon, splash, key art) and of the store name at the approval gate; the art contains no text so a rename needs no regeneration | Owner | Approval gate | Open |

