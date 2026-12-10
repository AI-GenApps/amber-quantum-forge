# S6 bot-fill (G4 group, 2026-12-10)

Result: BLOCKED for the phone part. The phone was stuck on a leftover match (see `S5/index.md`, FAIL S2) and could not queue for 4 players alone. The phone-side "bot seats appear after about 20s" check was not run.

Server-side proxy (CLI only, not the phone): `G4S6A` queued alone with `--seats 4` and was matched to `ab133268-2acc-42e8-b2ca-ac067b7dc4cf` (mode classic, status active). `match show` lists seat 0 red as CLI-controlled and seats 1 green and 2 yellow and 3 blue as `subject=bot:...`. Seat 3 blue is also a bot, so all three extra seats are bots. Full output: `match-show-bot-fill.txt`.

## Files
- `cli-queue-solo-4seat.txt`: queue output (ticket `6075fc25-d90a-4abb-a3c6-edd4dcc1d140`, matched).
- `match-show-bot-fill.txt`: `match show` output showing `bot:` subjects.
- Phone recording: `../S5/recording.mp4` (local only). It shows the stuck match, not bot fill.
