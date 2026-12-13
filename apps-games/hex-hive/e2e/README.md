# Hex Hive web tests (Playwright)

The real app in Chromium against the real arcade routes (`packages/api/src/games/arcade`) on an
**in-memory store**, with a stand-in for Firebase sign-in. Nothing here touches Postgres, Redis,
Firebase, a remote database or Vercel.

```bash
cd apps-games/hex-hive
bunx playwright test            # or: bun run e2e   (both projects, about 5 minutes)
bunx playwright test --project=phone
```

`playwright.config.ts` starts both servers itself:

| Server | Command | Port |
| --- | --- | --- |
| Arcade API stand-in | `bun ../../packages/api/scripts/arcade-dev-server.ts` (`API_JWT_SECRET` throwaway, `ARCADE_API_PORT=4132`) | 4132 |
| Web app | `bunx vite` with `VITE_API_BASE_URL=http://127.0.0.1:4132` and `VITE_ONLINE_FAKE_AUTH=1` | 4032 |

The dev server accepts only `e2e.<uid>` id tokens (the client's fake guest in `VITE_ONLINE_FAKE_AUTH=1`
mode, ignored in production builds). The fake guest has no Apple or Google button, so the account
sheet shows the guest state and the two-step account deletion.

Two projects run every spec: `phone` (390x844, touch, 2x) and `desktop` (1280x800). On the phone the
bot **swipes** (real pointer press, drag, release across the board); on the desktop it **types**
Q W E A S D.

## The bot

`bot.ts` plays with the real core (`@web-games/hex-hive-core`) as its model. The page's classic seed
is fixed by stubbing `crypto.getRandomValues` for a one-element `Uint32Array` (see `helpers.ts`), the
daily seed is `dailySeed(today)`, so the bot always knows the board, score and move count the page
must show. `expectBoard` compares tile by tile. Policies: `weak` (alternating two direction lists,
loses in a few hundred moves) and `cycle` (rotates all six, reaches the Queen at move 499 on the
fixed seed and ends at move 1201).

## Specs

| File | Proves |
| --- | --- |
| `play.spec.ts` | first launch (boot, three onboarding steps), a full seeded game with the Queen sheet and game over, undo (same swipe, same tile), resume after reload, six swipe sectors |
| `daily.spec.ts` | the daily board is played once, submitted, replayed by the server and ranked (two players); a classic game ends the attempt with the score so far |
| `account.spec.ts` | fake sign-in, cloud save round trip to a second browser context and back, account deletion (kept and erased local progress) |
| `misc.spec.ts` | offline play (network off), settings persistence and direction pad, how to play / stats / credits, new game confirm, reset progress |
| `boot.spec.ts` | the boot screen |

Every screenshot goes through `shot()`, which also fails the test when the page scrolls sideways or
a text box leaves the viewport or is clipped. Screenshots land in
`.agents/resources/2026-12-13/merge-games/hex-hive/G5/{phone,desktop}/`.
