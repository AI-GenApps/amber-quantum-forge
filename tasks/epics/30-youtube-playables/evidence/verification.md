# YouTube Playables Verification

Build artifacts are stored only in `node_modules/.cache/youtube-playables/`.

## ZIPs

| Game | Files | Unpacked size | ZIP archive size | ZIP signature | `unzip -t` |
|---|---:|---:|---:|---|---|
| Lantern Loops | 41 | 954,850 bytes | 770,252 bytes | `504b0304` | Passed |
| Lost Parcel Desk | 113 | 3,122,447 bytes | 2,910,080 bytes | `504b0304` | Passed |
| Drop & Fuse | 16 | 461,940 bytes | 222,782 bytes | `504b0304` | Passed |

`bun run games:playables build all` created and validated each archive. `unzip -t` was also run independently against each ZIP. The validator confirmed root `index.html`, valid relative references, SDK-before-module ordering, allowed path segments, file count, per-file size, and total unpacked size. Drop & Fuse's smoke test also confirmed the `VITE_API_BASE_URL` sentinel was absent from bundled source.

## Checks

| Command | Result |
|---|---|
| `bun test scripts/games/playables.test.ts` | Passed, 8 tests |
| `bun run --filter '@web-games/lantern-loops*' typecheck` | Passed |
| `bun run --filter '@web-games/lost-parcel-desk*' typecheck` | Passed |
| `bun run --filter '@web-games/drop-fuse*' typecheck` | Passed |
| `cd apps-games/drop-fuse && bun run e2e:playables` | Passed, 1 browser test |
| `bunx playwright test --config=playwright.config.ts --list` | 24 regular tests; Playables smoke excluded |
| `bunx playwright test --config=playables.playwright.config.ts --list` | 1 Playables smoke test |
| Packaging-scoped `bunx biome check` | Passed |
| Broad game-tree `bunx biome check` | Passed with 5 existing unused/dependency warnings |
| `bun run check` | Passed; command's `biome check --write .` formatted 5 already-modified files |

The browser smoke served Drop & Fuse below `/__playables/drop-fuse/`, intercepted only the official SDK URL, confirmed first-frame/readiness order, audio callback registration and mute-change delivery, pause/resume input locking, save completion while a write was held across pause, absence of the VITE sentinel, and no unexpected external requests. The isolated command was `cd apps-games/drop-fuse && bun run e2e:playables` and passed one browser test.
