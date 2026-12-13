# Element Forge — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Three original store name proposals (the working name "Element Forge" stays in `brand.ts` until the owner confirms one): **Kiln & Crystal**, **Glimmerforge**, **Cinderglass**. All invented from the theme (kiln, glass, ember); none is a name from an existing game. Trademark and store-search collisions are NOT checked yet: the owner (or G5) must search the App Store and Play before confirming | G1 agent proposed; owner decides | Approval gate | Proposed, awaiting owner |
| Q5 | Is the Forge Heart win reachable enough? See D17 in `decisions-log.md`; lever is `CATALYST_EVERY` (25) | G3 agent, owner | G3 play-test | Open |
| Q2 | Final tile or tier art language and the celebration effects | G2 agent | G2 | Answered: code drawings in G2, generated art in G3 (D31 to D36); key art and medallion are now placed (D49); the board backdrop file is still unused (the screens keep the plain gradient) |
| Q6 | Should the daily board accept undo (it has none now, D19)? | Owner | G3 play-test | Open |
| Q7 | Sounds are plain synthesised tones; does the owner want sampled sound or music (G3)? | Owner | G3 | Open |
| Q3 | Privacy policy and support contact for the store listing | Owner | Store submission | Open |
| Q4 | Firebase project, Apple Sign-In and Google client ids for this app (not created in build mode) | Owner | TestFlight mode | Open |
| Q8 | The leaderboard shows "Player" for everyone: the app has no UI to set a display name yet (`online.setDisplayName` exists). Add a name field in the account sheet area? | Owner | Before release | Open |
| Q9 | End to end check against the dev API (`packages/api/scripts/arcade-dev-server.ts`, `VITE_ONLINE_FAKE_AUTH=1`) | Orchestrator or owner | Review | Answered in G5: the Playwright suite runs the whole online flow (sign-in, cloud save round trip on a second context, daily and leaderboard, account deletion) against the dev server at both viewports; evidence in `.agents/resources/2026-12-13/merge-games/element-forge/G5/` |

