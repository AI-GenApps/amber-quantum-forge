# Drop & Fuse — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | Three original store names proposed by G1: **Spark Cascade**, **Ember Drop**, **Kindle Columns** (the working name "Drop & Fuse" is used until the owner confirms one). Not yet checked for store or trademark collisions; the owner or the G5 agent must search the App Store and Play Store before the gate | G1 agent, owner | Approval gate | Proposed |
| Q2 | Final tile or tier art language and the celebration effects | G2 agent | G2 | Closed in G2: code-drawn starburst tiles and ember ring and spark bursts (D16, D17); generated art replaces them in G5 through the art slots |
| Q3 | Privacy policy and support contact for the store listing | Owner | Store submission | Open |
| Q4 | Firebase project, Apple Sign-In and Google client ids for this app (not created in build mode) | Owner | TestFlight mode | Open |
| Q5 | G2 needs UI names for the 12 tiers (sparks to stars) and the colour or glyph of each | G2 agent | G2 | Closed in G2 (D16) |
| Q6 | G3 may bump the save to version 3 for settings and onboarding flags | G3 agent | G3 | Closed in G2: settings, onboarding, streak and the daily run live in client-side keys beside the core save (D22); no core bump is needed |
| Q7 | Recorded music and richer sound design (G2 ships synthesised effects only, no music, so the music switch is not shown) | G3 agent | G3 | Open |
| Q8 | The e2e smoke spec (`apps-games/drop-fuse/e2e/boot.spec.ts`) still targets the B1 boot heading; it passes against the onboarding title but a G3 or G6 agent should replace it with a real first-game flow (not in the G2 owned paths) | G3 agent | G3 | Open |
| Q9 | Tablet and desktop layouts were checked in a desktop browser at 768x1024 and 1280x800 only; no physical iPad or Android tablet was used | Owner | Approval gate | Open |
| Q10 | Generated tiles carry no number. `TileFace` (`src/board/Tile.tsx`, outside the G3 art paths) replaces glyph and number with the image when a tile file exists, so the number is lost visually; it should keep the number overlay (and skip the art in high contrast and colour-blind palettes, where colour must stay a separate cue) | Owner or next app agent | Before the approval gate | Open (mitigated in G3 fix round 1: tile art is held back, see D32; do this before shipping it) |
| Q11 | The board screen and the Daily card do not use the backdrop and `daily-medallion` yet (only Home uses `backdrop`); wiring is outside the G3 art paths | Next app agent | G5/G6 | Open |
| Q12 | The splash and icon sources in `apps-games/drop-fuse/resources` are not yet run through `@capacitor/assets` (the native iOS and Android projects do not exist until G6) | G6 agent | G6 | Open |
