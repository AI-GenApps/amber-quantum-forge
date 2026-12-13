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

Code: `apps-games/solitaire/src/online/`. Backend contract: `docs-internal/architecture/solitaire-online.md`.

- **Off by default and invisible without config.** The online screens exist only when the build has a
  backend and a way to sign in (`VITE_FIREBASE_*` all set, or the dev-only fake sign-in). Without them
  Settings shows no online entry, the Daily screen no leaderboard button, and nothing touches the
  network. Even when configured, no request is made and no Firebase code is loaded until the player taps
  "Turn on online features" (or signs in) on the Online account screen, which first says what is sent.
- **Identity** (copied and adapted from chess, `online/net/firebase-identity.ts`): Firebase anonymous
  guest, then Sign in with Apple or Google by linking the credential to the same Firebase user (same uid),
  native sheets through `@capacitor-firebase/authentication` with `skipNativeAuth`, popups on the web.
  A credential that already belongs to another account offers "Switch account" or "Stay a guest"; adding a
  second login that belongs to another account ends in "taken" and merges nothing. Then
  `POST /api/auth/exchange` for the API JWT (refreshed before it ends; a still-valid token survives an
  offline refresh).
- **Account screen**: display name (2 to 20 characters, same rule as the server, checked before the
  request), guest or "Saved with Apple/Google", add the other login, sign out (keeps the games on the
  device), cloud save status with "Sync now", link to the leaderboards, delete account (two steps, with an
  optional "also erase my progress on this device"; by default the offline progress stays).
- **Cloud save** (offline-first): the local save is the source of truth. Sync runs after the player turns
  online on, on app start, on resume or when the network returns, after every finished game and on
  "Sync now"; one at a time; it never throws and never waits on play. It follows the M4 contract:
  `PUT /save` with `baseRevision`, a `409` carries the server copy, the client merges and retries on the
  server revision (up to 4 rounds). Progress that only grows (statistics by max or min, stars by union and
  best, daily results, streak and medallions) is always merged automatically. Settings and the game in
  progress of a variant follow a three-way rule against the copy seen at the last sync: only one side
  changed means that side wins (so a game finished on one device is not resurrected by the other), the
  same game with more moves wins, and two different unfinished games ask the player "Keep this device" or
  "Keep the cloud copy" (progress is merged either way). A cloud save from a newer app version is never
  overwritten ("app outdated"). "Erase all progress" is sent to the cloud on the next sync.
- **Daily leaderboard**: a win of the certified daily deal of a UTC day is queued with its encoded move
  list and the elapsed time (raised to the server's plausibility floor of 50 ms per move), sent at once
  when online and kept in a persistent queue otherwise; retried on resume, when the network returns, on
  "Send now" and on a timer (30 s doubling to 5 min). A `409` (already sent) counts as sent; a `400/422`
  (too old, rejected) drops the entry; the first win of a deal is the one that counts. The server replays
  the moves with the core, so the move count and score are exact. The leaderboard screen shows the top 20
  per variant for today or yesterday, the caller's own row with its rank even outside the top, a total, an
  offline state with "Try again" and the last list it loaded when the network drops.
- In-app account deletion for guests and linked players (`DELETE /account`, then local online state,
  Firebase user and queued results are cleared).
- Migrations are additive only. No existing table or column is altered or dropped.

## Native packaging (M6)

Capacitor 8 projects `apps-games/solitaire/android` and `ios` (appId `app.w3dev.solitaire`, display name
from `brand.ts`, version 1.0 build 1). Portrait-first: phones are portrait only (Android locks portrait in
`MainActivity` below 600 dp smallest width and sets no manifest orientation; iPhone lists portrait only),
tablets keep landscape (iPad lists all four orientations). Android keeps the `INTERNET` permission only for
the optional online layer. iOS has the Sign in with Apple entitlement, a privacy manifest and a Google URL
scheme placeholder; the Firebase files (`GoogleService-Info.plist`, `google-services.json`) are never
committed. Details: `docs-internal/gaming/solitaire.md`.

## Budgets (same as chess unless changed)

JS bundle at most 300 KB gzip excluding art, fonts, audio (Firebase stays a lazy chunk); art at most
8 MB; audio at most 1.5 MB (the pack ships none: sounds are synthesised); each woff2 at most 120 KB.
Measured in M6 (`.agents/resources/2026-12-13/solitaire/M6/budgets.json`): JS 124.4 KB gzip, art 620 KB, two
fonts of 20 KB and 27 KB.
