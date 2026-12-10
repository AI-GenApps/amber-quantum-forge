# Chess — open questions and kit follow-ups

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Store name: "Chess" is generic and will collide in the stores. A distinctive name or subtitle (and trademark and name research) is needed before submission. v1 keeps "Chess" | Owner | Store submission | Open |
| Q2 | AI strength: measured self-play scores against the display targets (600 / 1000 / 1350 / 1700 / 2000). The ordering is tested and measured in task 01 (every tier scores 92% or more against the tier below); absolute strength is a local label. Do tiers need re-tuning after owner play-testing? | Owner, task 01 | Owner QA | Open |
| Q3 | Endgame puzzles must be provable within a 6-move horizon. Positions that cannot be proven are swapped for another of the same theme (logged in `decisions-log.md`). Review the final 15 endgames for teaching quality | Owner | Owner QA | Open |
| Q4 | Art generator choice (antigravity, codex or claude executor) and review rounds: which slots are accepted, which stay code-drawn | Orchestrator, task 06 | Task 06 | Answered in task 06: generator quota failures, four rounds, 0 slots accepted; all slots keep code-drawn fallbacks. Re-run art later and drop reviewed WebP files into `src/art/files/` |
| Q5 | Privacy policy page, developer account, contact email for the store listing | Owner | Store submission | Open |
| Q6 | Kit follow-ups found while building: none yet. Record any bug or missing helper here and work around it inside this game | Agents | Any task | Open |
| Q7 | Haptics on web: the kit helper degrades silently in browsers; confirm the owner is fine with no haptics on the web build | Owner | Owner QA | Open |
| Q8 | Optional later features (not v1): clocks, opening explorer, analysis board, online play, accounts, cloud save | Owner | Post v1 | Parked |
| Q9 | Master (Cordelia) reply time on a real phone: 241 ms average and 705 ms worst on a desktop CPU (D52). If a phone takes more than about 2 s, lower the node budget or add a worker | Owner, owner QA | Owner QA | Open |
| Q10 | The puzzle in progress is not saved across an app restart (D54). Add a save field if play-testing shows it matters | Owner | Post v1 | Open |
| Q11 | Piece silhouettes are drawn by code from hand-written outlines and were only checked as a rasterised glyph sheet (a drawing aid, not app QA). Judge the look of all four piece sets on the board in the browser | Owner | Owner QA | Open |
| Q12 | Audio was chosen by file name and length and never listened to (D59). Listen to all 16 effects and the loop in the browser, in particular `lose`, `draw` and `check`, and name any file to swap | Owner | Owner QA | Open |
| Q13 | No volume sliders in v1 (D63): sound, music and haptics are toggles. Add sliders with a save schema bump if wanted | Owner | Post v1 | Open |

