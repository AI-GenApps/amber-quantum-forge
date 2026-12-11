# Chess online play: owner QA checklist (epic 26 M6)

Run after the backend is on a Preview deployment with `REDIS_URL` set and the Firebase web config in
`apps-games/chess/.env.local` (copy `.env.example`; anonymous sign-in must be enabled in the Firebase console).
The offline QA list stays in `.agents/resources/2026-12-10/web-games/chess/qa-checklist.md`.
Agents ran headless checks only (Vitest, tsc, Biome, a two-browser Playwright E2E on the in-memory dev server).

## 1. Sign-in and nickname
- [ ] First tap on Play online creates a guest and asks for a nickname (3 to 20 characters); it is remembered after a restart.
- [ ] Airplane mode: the lobby says it is offline, offline modes still work, nothing crashes.

## 2. Quick match
- [ ] Two devices pick the same time control (try 1+0, 3+2, 10+0, 15+10) and are paired within the rating window; colours are random.
- [ ] Cancel while searching removes the ticket; searching again works.
- [ ] A rated and a casual game both show the right label; only the rated game changes the rating at the end.

## 3. Private room and invite link
- [ ] Create a room, share the 6-character code and the invite link (Android and iOS share sheet, and a desktop copy); the guest joins from either.
- [ ] A room code that is wrong, expired (15 minutes) or already full shows a clear message.
- [ ] Opening the invite link in the app and in the browser both land on the join screen.

## 4. Live play and clocks
- [ ] Moves and the opponent's clock tick in step on both devices; the increment is added after each move.
- [ ] Castling, en passant and promotion work online. An illegal move is refused and the board snaps back.
- [ ] A flag ends the game on time; flagging against a bare king is a draw (insufficient material).
- [ ] Nothing starts the clock before both sides have moved; a 60 s first-move wait aborts the game unrated.

## 5. Connection loss
- [ ] Switch one device off Wi-Fi for 10 s mid-game: it reconnects, replays missed moves and the clock is correct.
- [ ] Leave a game running past 13 minutes: the socket recycles itself (close 4000) and the game carries on (Q19).
- [ ] Kill the app mid-game and reopen: the game is listed as "Game in progress" and resumes.

## 6. Draw, resign, rematch, chat
- [ ] Offer, decline and accept a draw; resign; abort within the first two plies.
- [ ] Rematch swaps colours and keeps the time control.
- [ ] Chat shows only the ten preset phrases; there is no free-text field anywhere.

## 7. Look and feel (Shatranj Royale)
- [ ] The Home key art, four backdrops, five portraits and the daily medallion load with no letter-tile or code-drawn fallback showing.
- [ ] The Home buttons stay readable over the key art on a small phone (Q28).
- [ ] The app icon and splash are the knight on a jade disc over indigo, on Android (adaptive and round) and iOS; no walnut flash on launch.
- [ ] Phone (360, 390, 430 px) and desktop (1280 px): no horizontal scroll, the board never touches an edge, the move list scrolls inside its box.

## 8. Privacy
- [ ] About shows the offline and the online privacy lines.
- [ ] `docs-public/legal/chess-privacy-policy.md` is published and its URL, the support contact and the deletion route (Q31) are filled in.
