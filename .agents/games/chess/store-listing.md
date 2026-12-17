# Chess — store listing answer bank (final copy, epic 26 M6)

Answers for Google Play Console and App Store Connect. The copy was checked against the shipped code in
epic 26 M6 (counts, names and claims are asserted by the tests): online play, clocks and the Shatranj Royale
look are in. No store submission happens yet (owner decision 2026-12-10); this bank exists so a later submission
is a copy-paste job. Length limits are enforced by
`apps-games/chess/test/release/storeListing.test.ts`, which reads the fenced `text` blocks
below; each block is headed by its field name. Edit the copy here, never only in a console.

Offline modes (computer, pass and play, puzzles, daily) are fully offline. Online play needs the network, signs the
player in as an anonymous guest and uses a nickname. No ads, no in-app purchases, no analytics, no free-text chat.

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
| Privacy policy URL | TBD (human): publish `docs-public/legal/chess-privacy-policy.md` and use its URL |

## Category

**Play: Games > Board.** App Store: primary Games, subgenre Board, secondary Puzzle. Justification:
classic chess with tactical puzzles; the same shelf as other board games.

## Short description (Play, 80 max)

```text
short-description
Play chess online with clocks, pass and play, 5 AI opponents and 60 puzzles.
```

## Subtitle (App Store, 30 max)

```text
subtitle
Online chess, clocks, puzzles
```

## Long description (Play and App Store, 4000 max)

```text
long-description
Chess is a calm game of classic chess with a jewel-box look, from the indigo-and-saffron world of shatranj. Play online, challenge a friend with a room code, play a calibrated computer, share one phone, learn tactics with 60 hand-made puzzles and keep a one-minute daily puzzle streak. No ads, no sign-up: you play as a guest with a nickname.

Play online. Find a quick match at your time control, or open a private room and send a code or invite link. Online matches may include AI opponents when no other player is available. Moves and clocks are checked on the server, so every game is fair. Rematch with one tap. Rated games move your online Elo rating; casual games do not. Chat is a short list of friendly phrases, so there is nothing to moderate or fear.

Real chess clocks. Bullet 1+0 and 2+1, blitz 3+2 and 5+0, rapid 10+0 and 15+10, your own custom time and increment, or no clock at all. Clocks work against the computer, between two players on one phone and online.

Play the full game. All the real rules are here: castling, en passant, promotion, check, checkmate, stalemate, threefold repetition, the 50-move rule and insufficient material. Take a move back against the computer, ask for a hint, read the move list in standard notation, and export any game as PGN.

Pass and play. Two players, one phone. The board turns to face whoever is to move, or sit face to face with the top player's side rotated. Pause the clocks any time.

Five opponents, five strengths. Meet Pip, Odette, Ravi, Ingrid and Dame Cordelia. Each plays a different opening repertoire and a different level of tactics, from a friendly beginner to a patient master. Beat them without hints or takebacks and your local rating moves.

60 puzzles in four chapters. Checkmate in one, forks and pins, checkmate in two, and endgames. Earn up to three stars on each puzzle: the fewer hints you use, the more stars you earn. Stars unlock new board themes and piece sets.

A new puzzle every day. Solve the daily puzzle to build a streak, earn medallions and replay the last 30 days from the archive. A weekly streak freeze forgives one missed day.

Made for focus. Crisp hand-drawn pieces on a jade-and-ivory board in a gold lattice frame, soft sounds, haptic feedback, large touch targets, a high-contrast mode, screen reader labels and reduced-motion support. It fits a phone in one hand and a big desktop screen alike.

Your privacy. Offline modes never touch the internet. Online play sends only an anonymous guest id, your nickname, your moves and your rating to our server. Chess has no ads and no tracking.
```

## Keywords (App Store, 100 max)

```text
keywords
chess,online chess,puzzle,tactics,checkmate,blitz,bullet,rapid,board game,pass and play,daily puzzle
```

## Promotional text (App Store, 170 max)

```text
promo
Play chess online with clocks and ratings, challenge a friend with a room code, or solve 60 tactics puzzles. Guest play, no ads, no sign-up.
```

## What's new (4000 max)

```text
whats-new
Shatranj Royale look, chess clocks from bullet to rapid, a board that turns for pass and play, and online play: quick match, private rooms, rematch and ratings.
```

## Content rating and data safety

| Question | Answer |
|---|---|
| Violence, sexual content, language, gambling, drugs | None. Abstract board game |
| User-generated content, chat, online interaction | Players meet online and see each other's nickname. Chat is a fixed list of ten preset phrases, no free text, no images, no voice. The nickname is the only user-written text (3 to 20 characters, no markup; not moderated yet, `open-questions.md` Q20). IARC: answer "users can interact" yes, "share location" no, "digital purchases" no |
| Ads, in-app purchases | None |
| Data collected | Only when playing online: (1) an anonymous guest id (Firebase Authentication anonymous user id), (2) the nickname the player types, (3) game activity: moves, results, time control and online rating. Standard server logs (IP address, time, route) are kept by the host. Offline modes collect nothing and the offline save stays on the device |
| Data shared | Not sold and not shared for advertising or analytics. Google (Firebase Authentication) processes the anonymous sign-in as a service provider |
| Data security | Encrypted in transit (HTTPS and secure WebSocket). The guest id and the offline save are stored on the device |
| Play Console data safety form | Collects data: yes. Types: "User IDs" (guest id), "Other user-generated content / name" (nickname), "Game activity / in-app actions" (moves, results, rating). Purpose for all: App functionality. Shared with third parties: no (Firebase is a service provider). Optional: no, online play needs them, but offline play works without. Encrypted in transit: yes. Deletion request: see `open-questions.md` Q31 |
| App Store privacy labels | Data linked to the user (not used for tracking): Identifiers > User ID, User Content > Other User Content (nickname), Usage Data > Product Interaction (moves, results, rating). All for App Functionality. Tracking: none. Third-party advertising: none |
| Network access | Used only for online play: HTTPS requests to the game server and Firebase Authentication, and a secure WebSocket to the game server and the match relay host (`relay.zyberstudio.com`) for live moves and clocks. Offline modes make no network request |
| Permissions | `android.permission.INTERNET` only (needed for online play, so it stays). Nothing else is requested |
| Target audience | Everyone, but not designed for children: do not enrol in Google Play Families or the Apple Kids category. Suggested rating: Google IARC "Everyone" with the "Users Interact" label, Apple 4+ |
| Account creation | No account screen: Firebase creates an anonymous guest user on first online use. There is no email, password or social sign-in, so no in-app account deletion flow; see `open-questions.md` Q31 for the deletion request path |
| Privacy policy URL | `docs-public/legal/chess-privacy-policy.md` (public docs, Legal tab). The hosting URL is assigned at publication (human step) |

## Graphics checklist

| Asset | Source | Spec |
|---|---|---|
| App icon 512 and 1024 | `icon` master: `apps-games/chess/resources/icon.png` (1024), 512 copy in `.agents/resources/2026-12-11/chess-release/M6/store-art/icon-512.png` | opaque square PNG, ivory knight on a jade disc with a saffron ring on an indigo lattice |
| Feature graphic 1024 x 500 | `feature-graphic` master: `.agents/resources/2026-12-11/chess-release/M6/store-art/feature-graphic-1024x500.png` (3:2 WebP master beside it) | landscape, no text in the art |
| Phone screenshots | owner capture after QA (reference shots: `.agents/resources/2026-12-11/chess-release/M6/screens/`) | portrait, 1080 x 1920 or larger, five suggested: Home, Game with clocks, Online lobby, Puzzle, Daily |
