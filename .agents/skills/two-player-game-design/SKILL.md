---
name: two-player-game-design
description: Design and verify new games, artwork, or shell visuals in apps-games/two-player across all five Thumbfoolery appearances.
---

# Two Player Games artwork

Read tasks/epics/41-five-themes/02.md for all five guides, 04.md for the manifest and 07.md for the nearest pilot. Check the actual loaded module for seat, shared table, bot, private handoff and online views. Identify which shapes and positions communicate ownership, eligible moves, collisions, concealment and timing.

1. Add five tracker rows in the appropriate wave. Write a brief covering recognition, protected cues, slots, required states and deliberate reuse. Never add to scripts/themes/legacy.txt. Remove the ID when migrating.
2. Keep rules and physics in core. Create original editable vector sources under scripts/themes, using studio.ts for common construction. Create five distinct compositions, materials or silhouettes. Record provenance and licensing. Export with bun scripts/themes/export.ts in the app workspace. Covers are 200 square, optional player sprites 100 square. Keep each below 32 KiB.
3. Add a theme-manifest.ts next to the game, naming slots, fixtures and sprite keys. Wire each treatment into the real view. Avoid unthemed fallback, remote fonts, network access in frame loops and any change to random numbers, match lifecycle or tap bounds.
4. In apps-games/two-player run bun run themes:inventory, bun run typecheck and bun run themes:verify. Use THEME_OUT to preserve evidence outside test-results. GAME and THEME select captures. Use synthetic data, never real invite links, profiles or private hands.
5. Inspect the report at both widths. Check contrast, both seats, reduced motion and long labels. Exercise result, recovery, online and game-specific states manually when absent from captures. Attach the revision, comparison and test evidence. Require human approval before marking a treatment reviewed. Preserve approved baselines.
6. Run bun run check from the root and follow the commit protocol. Keep unfinished looks confined to the staging build.
