# Bot policy

## Where bots may play

| Match type | Bot fill on wait | AFK takeover | Persona shown |
| --- | --- | --- | --- |
| Ludo free matchmaking | Yes, after `botFillAfterMs` (default 20 s, jittered 15–28 s) | Yes, after 3 misses | Human-like |
| Ludo private room | No | No (forfeit after 3 misses) | n/a |
| Ludo coin table | **Never** | **Never** (forfeit rules in `coin-forfeit.ts`) | n/a |
| Chess unrated quick match | Yes, after 25 s (jittered 20–35 s) | No | Human-like |
| Chess rated quick match, rooms | **Never** | No | n/a |

Bot results never change Elo, leaderboards, win streaks, XP or coin balances. Telemetry always records `subject_kind='bot'`.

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

- Clients receive opaque per-match seat ids, never Firebase UIDs and never a `bot:` prefix. `isBot`, `is_bot` and `bot_filled` never leave the server.
- The server and admin portal keep full truth.
- Every seat, human or bot, carries a persona (name and avatar id), so the shape of a seat never reveals a bot.

### Open owner decisions (raised by the M3 review)

These contradict the literal text above and need an explicit owner decision. M3 ships the narrowest behaviour that keeps the existing clients working.

1. **Own uid on the caller's own seat.** `subject` on the caller's own seat is the caller's own Firebase uid (the Flutter client finds its seat by it). Other seats get the opaque `seat_...` id, and `seat_id` is sent on every seat. Proposed: keep for one release, then drop `subject` in favour of a `your_seat` field.
2. **Co-player uids in the Firestore match document.** The document's `playerSubjects` (read by every seated player, used by the Firestore rules) holds the human seats' real uids. M3 pads it to the seat count with uid-shaped stand-ins (28 base62 characters, an HMAC of match id and seat under a server secret, stable across publishes, sorted) so neither its length, its format nor its changes reveal bots, but in a human-vs-human match each player still reads the opponent's uid. Proposed: move the ACL to a per-uid access subcollection checked with `exists()` in the rules, or retire Firestore (M9). Until decided, the exposure stays.
3. **Personas in private rooms.** Every seat now carries a generated persona (for example `Riya_07`), including the humans of a private room, where bots never play. An invited friend therefore appears under a made-up name instead of `Player N` or a profile name. This keeps the seat shape uniform, but it is a visible change the owner has not approved. Proposed: keep it. The alternative is to show the players' profile names in private rooms only, which is safe because no bot can be present there.

## Disclosure

- Store listings and in-app terms/help: "Online matches may include AI opponents when no other player is available."
- Ludo store listing line "with a bot filling any empty seat" is replaced with the sentence above.
