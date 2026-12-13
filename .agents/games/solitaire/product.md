# Solitaire pack — product

## Owner decisions (final, 2026-12-13)

- Three variants, all full quality: Klondike (draw 1 and draw 3), Spider (1, 2 and 4 suits), FreeCell.
- Scope "full-fledged like chess": stats, daily deals with streaks, progression and cosmetic unlocks,
  onboarding, how-to-play, settings, audio, haptics, accessibility, responsive mobile and desktop,
  Capacitor Android and iOS projects, store copy. No ads, no IAP, no analytics.
- Offline-first with online support. The game is fully playable with no network. Optional online: Firebase
  anonymous guest, Apple or Google sign-in linking (chess approach), cloud save sync, daily-deal
  leaderboard, account deletion. The owner tests against the live backend after merge, so server code is
  production-safe and any database migration is additive only (new tables and indexes; never alter or drop
  existing objects).
- Card faces, pips and court cards are drawn in code as SVG (original designs, readable corner indices).
  Generated art only for the app icon, card backs, table backdrops, key art, variant tiles, daily
  medallion and the store feature graphic.
- Brand name not chosen yet: Hearthfold is the working name from `brand.ts`; see `decisions-log.md` D2.
- Never copy the look, art, animations or text of any existing solitaire product. The win celebration is
  original (see `art-direction.md`). No stock or downloaded graphics; no text, logos or watermarks in
  generated art.

## Rules (implemented in `@web-games/solitaire-core`, headless, no DOM, no `Math.random`, no clock)

A deal is fully determined by `(variant, options, seed)`. Shuffling uses a seeded PRNG and an own
shuffle; the pack does not reproduce any numbered-deal scheme of another product.

### Klondike

- 52 cards, 7 tableau piles (pile `i` has `i` face-down cards and one face-up), 24-card stock, waste,
  4 foundations.
- Foundations build up by suit from Ace to King. Tableau builds down in alternating colours. Only a King
  (or a sequence headed by a King) goes to an empty pile. Any face-up sequence moves as a unit.
- Draw 1 or draw 3 (chosen per game). Unlimited passes through the stock. The top waste card is playable.
- Cards can be moved from a foundation back to the tableau.
- Winnable deals: Free play can be "any deal" or "winnable only" (solver-proven in M2). The daily deal is
  always solver-proven winnable.
- Score (optional display): waste to tableau 5, to foundation 10, tableau to foundation 10, turn over a
  tableau card 5, foundation to tableau minus 15; draw 1 stock recycle minus 100 (draw 3: minus 20 after
  the third pass). Score never affects stars.

### Spider

- 104 cards (two decks adjusted to 1, 2 or 4 suits), 10 tableau piles: the first four with 6 cards and the
  rest with 5 (54 cards, only the last in each pile face up), 50-card stock dealt as five rows of ten.
- Build down by rank on any suit. Only a same-suit descending run moves as a unit. Any card or run may go
  on an empty pile.
- Dealing a row from the stock needs every pile to be non-empty. A complete King-to-Ace same-suit run is
  removed to the foundation automatically (counted as a completed run).
- Win: all 8 runs removed. Suit counts: 1 suit, 2 suits, 4 suits.
- Score (optional display): start 500, minus 1 per move, plus 100 per completed run.

### FreeCell

- 52 cards, all face up, 8 cascades (the first four with 7 cards, the rest 6), 4 free cells, 4
  foundations.
- Foundations build up by suit. Cascades build down in alternating colours. Any card or a legal
  sequence may go to an empty cascade.
- Multi-card moves are allowed up to `(free cells + 1) x 2^(empty cascades)` (the move is stored as one
  logical move; no card-by-card cheating).
- Every deal is solver-checked in M2: free play deals are solvable (the pack never deals an unwinnable
  FreeCell hand).

### Shared

- Unlimited undo and redo (the move log is the save).
- Hint: a solver-informed next move with a short reason; hints are counted for stars.
- Auto-move to foundation (setting) and auto-complete when every remaining card can be played to a
  foundation.
- Tap-to-move (smart destination) and drag-and-drop, both with keyboard equivalents.
- Moves, time and score are tracked; time pauses when the app is backgrounded.

## Modes and screens

1. Boot and Home: continue current game, variant tiles (Klondike, Spider, FreeCell), Daily, Stats, Settings.
2. Variant setup: draw 1 or 3; 1, 2 or 4 suits; deal source (random, winnable, a seed code).
3. Play: table, tableau, stock, waste, foundations, free cells, HUD (moves, time, score), undo, redo, hint,
   menu, new deal, restart this deal.
4. Daily: today's deal per variant, streak, medallions, 30-day archive, leaderboard (online).
5. Stats: per variant and option set: played, won, win rate, best time, fewest moves, best score,
   current and best win streak.
6. Collection: card backs, table themes, card face styles (unlocked with stars).
7. Settings: sound, music, haptics, left-handed layout, large index, four-colour suits, high contrast,
   reduced motion, auto-move, hint level, account and sync.
8. Onboarding (first run) and How to play per variant (always reachable).
9. About, privacy and legal pages; account deletion.

## Accessibility

Readable corner indices on every card, large-index option, four-colour suit option, high-contrast table
and card palette, reduced-motion respecting both the system setting and an in-app override, 44 px minimum
touch targets, full keyboard play, visible focus, screen-reader announcements for every move, no
information carried by colour alone (suit glyphs always shown), left-handed layout.

## Online layer (optional, never blocks play)

- Firebase anonymous guest on first online action; Apple or Google linking upgrades the guest in place
  (pattern of `apps-games/chess/src/online/net/firebase-identity.ts`).
- API JWT exchange as for chess (`POST /api/auth/exchange`).
- Cloud save sync: last-writer-wins per record with a version stamp; local save remains the source on
  conflict ties; sync is off until the player signs in or confirms.
- Daily-deal leaderboard: score is a function of time and moves, server-validated by replaying the move
  log with the core.
- In-app account deletion for every player, guest or linked.
- Migrations are additive only. No existing table or column is altered or dropped.

## Budgets (same as chess unless changed)

JS bundle at most 300 KB gzip excluding art, fonts, audio (Firebase stays a lazy chunk); art at most
8 MB; audio at most 1.5 MB; each woff2 at most 120 KB.
