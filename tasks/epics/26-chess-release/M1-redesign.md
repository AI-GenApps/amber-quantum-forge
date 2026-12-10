---
epic: 26-chess-release
task: M1-redesign
status: todo
commit_scope: chess
depends_on: [M0]
estimate: XL
owner: agent
---

# M1 Shatranj Royale redesign, mobile and desktop

## Goal

Re-skin the whole Chess client in the owner-chosen "D · Shatranj Royale" direction (indigo ground,
saffron accent, ivory and jade board, gold lattice frame, Cinzel + Inter + JetBrains Mono) and make it
mobile-first and good on desktop. Fix every known audit layout defect. Castling and move-input
behaviour stay exactly as they are.

## Context / Decisions

- Tokens: ground `#17153A`, panel `#221F52`, border `#3A357A`, saffron `#F2A93B`, ivory text `#F4EBDD`,
  muted `#B6B0D9`; board ivory `#EFE6D2` / jade `#3F7A68`, last move `#F3D58E` / `#B58F3A`, selection
  `#8E7BD6`, legal-move rings in saffron; gold lattice board frame. A high-contrast theme stays.
- Fonts: Cinzel (display, letter-spaced caps), Inter (body), JetBrains Mono (clocks); self-hosted OFL
  woff2 with licence files and credits.
- Pieces are SVG drawn in code (new default Indo-Persian/Staunton-hybrid set, readable at 40 px); the
  existing sets stay as unlockables. Backdrops, portraits and icon come from the art track in M6; art
  slots stay so M6 can drop images in, with code-drawn monogram medallions until then.
- Reference mockup source (read first): `/private/tmp/claude-501/-Users-ashutosh-Dev-W3DevMobile-amber-quantum-forge/5b27b124-a815-4579-9aaa-a391444b29fe/scratchpad/chess-design/project/Shatranj.dc.html`
  (canvas https://claude.ai/artifact/3w43ay6fh6GVxmhZHoopPG).
- Do NOT add or change dependencies (`bun.lock` is owned by the parallel backend milestones); run
  Playwright through `bunx`.
- Known defects to fix: backdrop stops halfway (`.ch-screen` has no `min-height`, `styles-base.ts`);
  board touches the right edge at 390 px; desktop layout stretched with the move list cut off and the
  toolbar off-screen; letter-tile portraits; home "Daily puzzle" text overlaps.

## Implementation Checklist

- [ ] Replace palette and tokens in `src/theme/*` with the D tokens; keep a high-contrast theme.
- [ ] Self-host Cinzel, Inter and JetBrains Mono (OFL woff2, licence files, credits in About).
- [ ] New default board theme "Shatranj" (ivory/jade, gold lattice frame) and a new default code-drawn SVG piece set in `src/board/pieces`; old sets remain selectable. No change to move input semantics or castling.
- [ ] Restyle every screen: home, setup, game, puzzles, daily, history, stats, settings, about, how-to, onboarding, result sheets. Home gets a real hero (code-drawn emblem until art lands). Replace letter-tile portraits with code-drawn monogram medallions.
- [ ] Layout fixes: backdrop fills the viewport on every screen; board respects a 16 px side gutter at 360 to 430 px and is as large as possible; at 900 px and wider a two-column layout (board left, players, clocks, moves and actions right) with the board sized to the viewport height; move list and toolbar always visible; safe-area insets; no horizontal scroll; Daily puzzle overlap fixed.
- [ ] Game screen leaves room for two player panels with clocks (M2 fills them); player name panels shown top and bottom now.
- [ ] Playwright (`bunx playwright`, chromium) screenshots of home, setup and game (vs AI) at 360x780, 390x844, 430x932, 768x1024 and 1280x800, plus a contact sheet, into the M1 evidence folder.
- [ ] Update and extend tests: theme contrast, layout measurement, token snapshot.
- [ ] Record every decision in `.agents/games/chess/decisions-log.md`.

## Files Touched

- `apps-games/chess/src`, `apps-games/chess/test`, `apps-games/chess/index.html`, `apps-games/chess/public`, `apps-games/chess/scripts`
- `.agents/games/chess/**`
- `.agents/resources/2026-12-11/chess-release/M1/**`

## Acceptance Criteria

- [ ] Theme tokens match the D palette and fonts are self-hosted with licences; a contrast test proves text is at least 4.5:1 on its backgrounds.
- [ ] The Shatranj board theme and the new code-drawn piece set are the defaults; old sets are still selectable; castling and move input are unchanged (existing input and board tests pass).
- [ ] Screenshots at 360, 390, 430, 768 and 1280 widths exist in the evidence folder for home, setup and game, and show: background filling the viewport, board within 16 px gutters on phones, two-column layout at 1280 with the move list and toolbar fully visible.
- [ ] An automated layout test (Playwright or DOM measurement) asserts no horizontal overflow and board gutters at 360, 390 and 430, and that the toolbar is within the viewport at 1280x800.
- [ ] All interactive controls are at least 44x44 px; no letter-tile portraits remain; the Daily puzzle overlap is fixed.
- [ ] chess tests, typecheck, build and `bun run check` pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bun run check
```

## Out of Scope

Clocks and pass-and-play turning (M2), any server or network code (M3 to M5), generated art files (M6),
dependency changes.

## Commit message

`feat(chess): Shatranj Royale redesign, responsive layout, code-drawn piece set [26-chess-release/M1]`
