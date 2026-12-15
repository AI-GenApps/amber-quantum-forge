# Glimmerhorn — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | **Confirm the store name.** Candidates: **1. Glimmerhorn** (in use through `apps-games/crowd-cannon/src/brand.ts`), **2. Wickfire Rally**, **3. Brightmarch**. Confirm one or send your own. Web searches found no game with any of the three names (Emberward was rejected: an existing Steam game), but this is not a trademark search; run a store and trademark search before any store use. A rename edits `brand.ts`, `index.html` (title and noscript text), the registry title and the legal and support copy (the brand test checks `index.html` agrees) | Owner | Before store use | Proposed, awaiting owner |
| Q2 | Level numbers in `content-plan.md` are formula-generated targets; the hand-tuned values (tower hits, gates, wave scripts) come from the solver and bot in task 02 and may differ by one or two hits. Human difficulty is untested until a playtest | Task 02, owner | After task 04 | Open |
| Q3 | Public name, support contact and privacy page for the web deploy: the generic arcade legal pages cover the game once registered (task 07); the owner confirms the public host URL and the support address | Owner | Task 07 | Open |
| Q4 | Firebase project, Apple and Google client ids for the web build: not created in build mode; online is hidden without `VITE_*` config, exactly like the merge games | Owner | Online QA | Open |
| Q5 | Art: which slots are accepted from Codex, agy or MCP tools and which stay code-drawn (see `assets-index.md`) | Task 05, owner | Task 05 | Open |
| Q6 | Whether Wickfire Rally or Brightmarch art direction should replace the lantern theme if the owner prefers a different name (the art contains no text, so a rename needs no regeneration, but the theme words glim, Murk and Hulk are lantern-specific) | Owner | Q1 | Open |
| Q7 | Performance: 60 fps with 400 glims and 200 enemies on a mid phone is a target and is measured only in a browser; the owner checks on a real device in the final QA | Owner | Task 07 | Open |
