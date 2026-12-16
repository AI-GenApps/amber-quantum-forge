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

## Disclosure

- Store listings and in-app terms/help: "Online matches may include AI opponents when no other player is available."
- Ludo store listing line "with a bot filling any empty seat" is replaced with the sentence above.
