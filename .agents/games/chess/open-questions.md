# Chess — open questions and kit follow-ups

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Store name: "Chess" is generic and will collide in the stores. A distinctive name or subtitle (and trademark and name research) is needed before submission. v1 keeps "Chess" | Owner | Store submission | Open |
| Q2 | AI strength: measured self-play scores against the display targets (600 / 1000 / 1350 / 1700 / 2000). The ordering is tested and measured in task 01 (every tier scores 92% or more against the tier below); absolute strength is a local label. Do tiers need re-tuning after owner play-testing? | Owner, task 01 | Owner QA | Open |
| Q3 | Endgame puzzles must be provable within a 6-move horizon. Positions that cannot be proven are swapped for another of the same theme (logged in `decisions-log.md`). Review the final 15 endgames for teaching quality | Owner | Owner QA | Open |
| Q4 | Art generator choice (antigravity, codex or claude executor) and review rounds: which slots are accepted, which stay code-drawn | Orchestrator, task 06 | Task 06 | Open |
| Q5 | Privacy policy page, developer account, contact email for the store listing | Owner | Store submission | Open |
| Q6 | Kit follow-ups found while building: none yet. Record any bug or missing helper here and work around it inside this game | Agents | Any task | Open |
| Q7 | Haptics on web: the kit helper degrades silently in browsers; confirm the owner is fine with no haptics on the web build | Owner | Owner QA | Open |
| Q8 | Optional later features (not v1): clocks, opening explorer, analysis board, online play, accounts, cloud save | Owner | Post v1 | Parked |
