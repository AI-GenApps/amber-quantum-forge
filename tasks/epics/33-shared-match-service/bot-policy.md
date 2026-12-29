# Bot policy

## Where bots may play

| Match type | Bot fill on wait | AFK takeover | Persona shown |
| --- | --- | --- | --- |
| Ludo free matchmaking | Yes, after `botFillAfterMs` (default 20 s, jittered 15–28 s) | Yes, after 3 misses | Human-like |
| Ludo Friends Table | No | A present player may request a bot for an away seat | Original sanitized name with a visible bot badge |
| Ludo private room (Earn XP) | No | No (forfeit after 3 misses) | Each player's own profile name |
| Ludo coin table | **Never** | **Never** (forfeit rules in `coin-forfeit.ts`) | Generated persona (uniform with public matchmaking) |
| Chess unrated quick match | Yes, after 25 s (jittered 20–35 s) | No | Human-like |
| Chess rated quick match, rooms | **Never** | No | n/a |

Bot results never change Elo, leaderboards, win streaks or coin balances. XP is a known gap: the Flutter client claims XP after every online match ("XP everywhere", as it does offline against the computer) and cannot tell bot seats apart, and the `xp/claim` route does not check the match, so online wins against server bots still earn XP. Follow-up (owner decision pending): tie XP claims to a match id and have the server ignore claims for matches that had a bot seat. Telemetry about a bot action always records `subject_kind='bot'`: `bot_filled` and `afk_takeover` (the server now plays a seat), and the relay or cron advance of a bot's turn. Events about the match or its tickets (`ticket_*`, `matched`, `match_started`, `match_ended`, `turn_timeout`) record `subject_kind='human'` even when the match has bot seats: the subject is the human player, and `meta.botSeats` carries the number of bot seats so reports can split or exclude bot matches. A free-play win reward is a coin balance change, so it is not paid when a server bot sat at the table or when a bot (including an AFK takeover of a human seat) won.

### Returning after a Ludo takeover

Friends Table is unrated. Leaving pauses play and keeps the original human’s seat and pieces. Only this mode shows “Bot playing for Ravi” using the original sanitized name and the public seat numbers in `friend_controls.bots`. The match view keeps opaque seat IDs. Check-in timestamps, account IDs and private return eligibility stay out of shared views. A returning owner may reclaim an unplaced seat during a pause. A bot win counts as a game only. Ending early scores nothing.

In active free matchmaking, the original human can reclaim an unplaced seat with `reclaim_seat` or a legal roll or move. Reads and presence never reclaim. The seat keeps its persona. A subsequent human win qualifies for the usual daily-capped reward unless an original server bot sat at the table. A bot that already placed cannot convert its result into a human win. Surrenders and forfeits remain final.

## Persona

- Deterministic from a seed (`matchId + seat`) so retries and replays produce the same persona.
- Name: drawn from an original, culturally diverse pool shipped in `match-core/bots/names.ts` (given names plus optional short handle style such as `Riya_07`). No real or famous people, no impersonation of real players, no use of real user names.
- Avatar: an id from the game's own avatar set, passed in by the game adapter.
- Rating (Chess display only): near the human's rating ± 60, rounded; bot strength mapped to that rating.
- Country/flag: none (avoid implying a real location).

## Behaviour

- Think time: log-normal per move, game-tuned (Ludo median 1.4 s, range 0.6–3.5 s; Chess scaled to the clock and position complexity, min 0.8 s), never faster than a human could act.
- Mistakes: per-difficulty probability of choosing a sub-optimal legal move (Ludo `easy 0.35 / medium 0.18 / hard 0.06`; Chess strength by engine depth/time and a blunder rate).
- No fake chat; preset emotes at most occasionally, with the same cooldowns as humans.
- Bot seats never resign instantly and never stall the human.

## Wire and privacy

- Only a seated owner's private Ludo HTTP state can include `can_reclaim_seat: true`. Shared frames omit it. The board keeps its last private answer across public frames and checks again after a local timeout.

- Clients receive opaque per-match seat ids, never a co-player's Firebase UID and never a `bot:` prefix. `isBot`, `is_bot` and `bot_filled` never leave the server. A client's own uid on its own seat is the one temporary exception (see Decided, 1).
- The relay's `presence` frame names only the recipient's own seat. The relay cannot tell bot seats from human ones, and a bot seat never has a socket, so broadcasting the connected seats would show which opponent is a bot. Opponent presence is out of scope until the API publishes it for every seat, bot seats included (interim decision of M5; the owner can overrule it before M6/M7 clients rely on presence).
- Relay frames carry no Firebase uid: the chess `started` event is published with `white` and `black` reduced to `nickname` and `rating`, and `actorUid` is null.
- The Vercel socket and the polled `GET /matches/:id/events` carry the same public event as the relay (M6): `actorUid` and `clientId` null, no uid in any payload.
- The server and admin portal keep full truth.
- Every seat, human or bot, carries a persona (name and avatar id), so the shape of a seat never reveals a bot. In a private room the persona name is the player's own profile name (see Decided, 3).

### Decided (owner, 2026-12-16)

These were raised by the M3 review and are decided. M3 implements them.

1. **Own uid on the caller's own seat: one more release, then removed.** A state read through the API now carries `your_seat` (the caller's seat index, or `null` when the viewer holds no seat). The Flutter Ludo app finds its seat by `your_seat` and falls back to the own-seat `subject` only for a server that predates the field. For ONE release the server still sends the caller's own Firebase uid as `subject` on the caller's own seat (every other seat, and every fanned-out state, carries the opaque `seat_...` id). In the release after that, `subject` on the own seat becomes the opaque `seat_...` id too and the uid leaves the wire entirely. States fanned out to everyone (the Firestore mirror, the relay) have `your_seat: null` and no uid at all.
2. **Firestore access moved off `playerSubjects` to a per-uid access subcollection.** The match document holds only the opaque wire view. For each human seat the server writes `games/{appId}/environments/{environment}/matches/{matchId}/access/{uid}` with the Admin SDK, before the match document. The Firestore rules allow `get` on a match document exactly when `exists(.../matches/{matchId}/access/{request.auth.uid})`; the access documents are never readable or writable by a client, and bots get none. No co-player uid, real or padded, appears in any document a client can read. `playerSubjects` and the HMAC padding (and its reuse of `FIREBASE_PRIVATE_KEY`) are removed. Rules deployment stays a human step. The new rules and the new API must both be live for the Firestore mirror to work; in either deploy order the client is denied a read and falls back to polling until both are, so nothing breaks.
3. **Private rooms show the players' own profile names; public matchmaking shows personas.** In an Earn XP private room no bot can sit, so each player's own profile name is safe to show. The client sends its profile name as an optional `display_name` on `POST /rooms` and `POST /rooms/:code/join`; the server sanitizes it (control and zero-width characters dropped, whitespace collapsed, at most 20 characters, at least one letter or digit), stores the owner's name on the room row (`ludo_rooms.owner_profile_name`) until the match forms, and stores both names as the seat persona. An absent or unusable name falls back to a generated persona, and two equal names at one table are told apart with a numeric suffix. Generated personas are used only for public matchmaking seats, humans and bots alike, so a bot stays indistinguishable from a human. Coin tables are public matchmaking and never have bots; no profile-name path exists for matchmaking (the profile name is a client-side setting that only the room requests carry to the server), so coin tables use generated personas, uniform with free matchmaking.

## Disclosure

- Store listings and in-app terms/help: "Online matches may include AI opponents when no other player is available."
- Ludo store listing line "with a bot filling any empty seat" is replaced with the sentence above.
