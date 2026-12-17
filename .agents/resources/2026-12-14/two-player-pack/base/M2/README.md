# base M2 evidence (shell)

Screenshots are 390x844, taken by the Playwright specs in `apps-games/two-player/e2e` (run with `E2E_SHOT_DIR` set to this folder).

- `home.png`: home with the tournament scoreboard, archetype tabs, the empty catalog message and the development-only sandbox list.
- `pre-game-card.png`: the pre-game card for the sandbox tap race: rules, vs Friend / vs Bot, bot level Easy / Medium / Hard.
- `split-screen-sandbox.png`: the split screen mid-match: seat 2 on top rotated half a turn, the centre strip with both scores and the exit tab, seat 1 below; tap counts and the particles after two simultaneous touches.
- `split-screen-safe-area.png`: the same layout with a simulated notch and home bar (CSS insets 47 px top, 34 px bottom, 12 px sides); the e2e test asserts the padding values and that the seats and the strip tile the screen.
- `pass-the-device.png`: the cover for hidden-information games: nothing of the board shows, the receiving seat taps its half.
- `match-end.png`: result panel for both seats with Rematch and Home.
- `settings.png`: settings after changing sound, reduced motion and the frame-rate cap.

Test output:

- `core-tests-and-coverage.txt`: `@web-games/two-player-core` Vitest with v8 coverage (match controller and runner, input mirror and gestures, bot adapters, loop and clock).
- `app-tests.txt`: `@web-games/two-player` Vitest (shell, catalog, settings, exit tab, seat zone, feel, loop, sandbox, play flows).
- `app-e2e.txt`: Playwright: two simultaneous CDP touches in both seat zones, a third finger ignored, long-press exit (mouse and touch), settings persistence across reload, scoreboard persistence, pass-the-device, no request outside the app origin.
- `typecheck.txt` (`bun run web-games:typecheck`, all packages), `biome.txt` and `check-ci.txt` (`biome check`, exit 0, the 18 warnings are outside this epic), `build.txt` (both packages), `web-games-test-two-player.txt` (the two packages through the root `--filter` runner) and `script-tests.txt` (registry, CI workflow, affected, codegen: 41 pass, 1 fail). The one failure is the baseline one: `codegen.test.ts` needs the `dart` binary, which is not installed here.
- The full `bun run web-games:test` was not repeated: the sequential run spends about seven minutes in the `chess-core` ladder before it reaches the other packages and this milestone changes none of them.
