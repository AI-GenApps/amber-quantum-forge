# Ludo Vortex E2E: iPhone runs, 2026-12-10 to 2026-12-11

All runs used the physical iPhone 12 (iOS 26.6.1) against https://mobile-games-backend.vercel.app (the `debug` env). The other seats were played by the admin CLI (`bun run ludo:admin`). Each run folder has an `index.md` with per-scenario results.

| Run | Folder | Build | What it showed |
|---|---|---|---|
| R3–R6 | `../2026-12-10/ludo-e2e-r3` … `r6` | up to `24b356b4` | Coin payouts, the 2-player void refund, matchmaking, S2 room match. S3 deep link "failed", S8 resync was slow, S10 had no resume. Partial board screenshots. |
| R7 | `ludo-e2e-r7` | `64a76435` | Resume card works. S3 "failed" again. Phone requests take 3–10 s while the server takes 5–50 ms. Board shots board-01/02/03/04/07. |
| R7-diag | `ludo-e2e-r7-diag` | `64a76435` | Deep links **work** when delivered with `devicectl --payload-url`, both cold (`scene willConnect urlContext`) and warm (`scene openURLContexts`). `agent-device open <url>` never delivers the URL on a physical iPhone, so the S3 failures were a test-harness bug. |
| R8-heartbeat | `ludo-e2e-r8-heartbeat` | local experiment | A 100 ms keep-awake timer during requests did not help. The Dart loop was awake, so the delay is not the event loop. |
| R8-probe | `ludo-e2e-r8-probe` | local experiment | The same GET, sent at the same moment from the same app: NSURLSession 0.26–1.35 s, `dart:io` 0.26–9.5 s. The slow `dart:io` times cluster at TCP retransmission-backoff steps. |
| R9 | `ludo-e2e-r9` | NSURLSession transport (local) | Install OK, join→board about 3.5 s, Resume card after kill works (the first tap failed, then succeeded), match played to the end. In-match state polls: median 3.4 s, server 31 ms. |
| R10-probe | `ludo-e2e-r10-probe` | local experiment | A native NSURLSession probe on a background queue was **also** slow: idle median 8.4 s, max 10 s. The phone's network path itself was degraded during these runs. |

## Conclusions

- **Server:** not the bottleneck. Handler time is 5–50 ms. From the Mac on the same backend, authenticated match reads take 0.25–0.39 s, measured with Dart `dart:io` and Bun.
- **Phone latency:** comes from this phone's network path. Native iOS networking was slow at the same times. `dart:io` (HTTP/1.1) suffers much more than NSURLSession (HTTP/2) on that lossy link, so iOS now uses NSURLSession (`34a8a952`).
- **Fixed from these runs:**
  - Hung requests across background/foreground: hard deadlines, and abort of overdue requests on resume.
  - The Resume match card.
  - A Resume retry on transient network errors.
  - The admin CLI deep link now uses `devicectl`.
- **Still to verify on a good network:**
  - S8 resync under 5 s
  - The board-06 (near end) and board-05 (capture) screenshots
  - Cellular as a second network.

Board screenshots for the redesign work are in `ludo-e2e-r7/S2/board-*.png` and `../2026-12-10/ludo-e2e-r6/S2/board-*.png`.
