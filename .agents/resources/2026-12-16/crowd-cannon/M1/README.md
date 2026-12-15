# M1 evidence

- `boot-phone-390x844.png`, `boot-desktop-1280x800.png`: the boot screen (brand name, tagline) over a live PixiJS 8.23.0 canvas (empty arena with the cannon line and cannon marker), captured by
  `cd apps-games/crowd-cannon && SCREENSHOT_DIR=<this folder> bunx playwright test` (2 tests passed).
- Checks run: `bun install` and `bun install --frozen-lockfile`; `bun run typecheck` (root, 61 tasks); `bun run test` in both packages (core 5, app 11 tests passed);
  `vite build` and `tsc -p tsconfig.build.json` succeed; `bunx biome check` on both packages and `bun run check:max-lines`, `check:banned-deps`, `check:doc-paths` pass;
  `bunx knip --reporter compact` exit 0; `verify:levels` prints "TODO: 60 of 60 levels are not defined yet" and exits 0.
