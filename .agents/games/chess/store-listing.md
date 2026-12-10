# Chess — store listing answer bank (final copy, task 08)

Answers for Google Play Console and App Store Connect. The copy was checked against the shipped code in
task 08 (counts, names and claims are asserted by the tests). No store submission happens in v1 (owner decision 2026-12-10); this bank
exists so a later submission is a copy-paste job. Length limits are enforced by
`apps-games/chess/test/release/storeListing.test.ts`, which reads the fenced `text` blocks
below; each block is headed by its field name. Edit the copy here, never only in a console.

v1 is offline-only: no accounts, no ads, no in-app purchases, no analytics, no network calls.

## Identity

| Field | Answer |
|---|---|
| App name (30 max) | **Chess** (5). Generic: a distinctive name or subtitle is still to be decided (`open-questions.md` Q1) |
| Package / bundle id | `app.w3dev.chess` |
| Developer name / account | TBD (human, at submission) |
| Default language | English (United States) |
| App or game | Game |
| Free or paid | Free (no ads, no IAP) |
| Contact email / website | TBD (human, at submission) |
| Privacy policy URL | TBD (human). Content: "this app collects no data"; host a one-page policy before submission |

## Category

**Play: Games > Board.** App Store: primary Games, subgenre Board, secondary Puzzle. Justification:
classic chess with tactical puzzles; the same shelf as other offline board games.

## Short description (Play, 80 max)

```text
short-description
Play chess offline, solve 60 puzzles and keep a daily tactics streak.
```

## Subtitle (App Store, 30 max)

```text
subtitle
Offline chess, daily puzzles
```

## Long description (Play and App Store, 4000 max)

```text
long-description
Chess is a calm, offline game of classic chess. Play a calibrated opponent, hand the phone to a friend, learn tactics with 60 hand-made puzzles, and keep a one-minute daily puzzle streak. No account, no ads, no internet needed.

Play the full game. All the real rules are here: castling, en passant, promotion, check, checkmate, stalemate, threefold repetition, the 50-move rule and insufficient material. Take a move back, ask for a hint, flip the board, read the move list in standard notation, and export any game as PGN.

Five opponents, five strengths. Meet Pip, Odette, Ravi, Ingrid and Dame Cordelia. Each plays a different opening repertoire and a different level of tactics, from a friendly beginner to a patient master. Beat them without hints or takebacks and your local rating moves.

Pass and play. Two players, one phone, optional board flip each turn.

60 puzzles in four chapters. Checkmate in one, forks and pins, checkmate in two, and endgames. Earn up to three stars on each puzzle: the fewer hints you use, the more stars you earn. Stars unlock new board themes and piece sets.

A new puzzle every day. Solve the daily puzzle to build a streak, earn medallions and replay the last 30 days from the archive. A weekly streak freeze forgives one missed day.

Made for focus. Crisp, hand-drawn pieces on a walnut-and-ivory board, soft sounds, haptic feedback, large touch targets, a high-contrast mode, screen reader labels and reduced-motion support.

Everything stays on your device. Chess collects no data.
```

## Keywords (App Store, 100 max)

```text
keywords
chess,puzzle,tactics,checkmate,board game,offline,daily puzzle,endgame,ai,pass and play
```

## Promotional text (App Store, 170 max)

```text
promo
Play chess offline against five opponents, solve 60 tactics puzzles and keep your daily puzzle streak alive.
```

## What's new (4000 max)

```text
whats-new
First release: full chess, five opponents, pass and play, 60 puzzles, a daily puzzle with streaks and 30-day archive.
```

## Content rating and data safety

| Question | Answer |
|---|---|
| Violence, sexual content, language, gambling, drugs | None. Abstract board game |
| User-generated content, chat, online interaction | None |
| Ads, in-app purchases | None |
| Data collected or shared | None. Save data stays on the device |
| Network access | None used by the app |
| Permissions | None requested by the app. The Capacitor Android template manifest still declares `android.permission.INTERNET` although the app makes no network call (`open-questions.md` Q14); decide before submission whether to remove it |
| Target audience | Everyone (suggested rating: Google IARC "Everyone", Apple 4+); not directed at children specifically |
| Account creation | None, so no account deletion flow |

## Graphics checklist

| Asset | Source slot | Spec |
|---|---|---|
| App icon 512 and 1024 | `icon` | opaque square |
| Feature graphic 1024 x 500 | `feature-graphic` | landscape, no text in the art |
| Phone screenshots | owner capture after QA | portrait, 1080 x 1920 or larger, five suggested: Home, Game, Puzzle, Daily, Statistics |
