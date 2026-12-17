---
epic: 30-youtube-playables
task: 01-sdk-bundling-and-smoke
status: completed
commit_scope: playables
depends_on: []
owner: agent
---

# YouTube Playables SDK, bundle packaging and smoke checks

## Goal

Ship an optional YouTube Playables build mode for Lantern Loops, Lost Parcel Desk and Drop & Fuse.
Use the official SDK, preserve each existing web build, create root-entry ZIPs and validate the bundle
against Google's technical limits before upload.

## Acceptance criteria

- Only `--mode youtube` injects the official YouTube SDK before the game module and uses relative asset paths.
- No `VITE_*` secrets or online API configuration are embedded in YouTube bundles.
- The ZIP has `index.html` at its root, only relative in-bundle references, valid names, at most 8,000 files,
  each file below 30 MiB and total unpacked files below 250 MiB.
- The ZIP signature and contents are checked with Bun and `unzip -t`.
- SDK readiness, audio, pause/resume and storage integrations have automated stubs; the game smoke suite
  produces no external requests other than loading the official SDK.
- Lantern Loops and Lost Parcel Desk are checked headlessly because their owner-QA instructions prohibit
  browser or Playwright use by agents. Drop & Fuse uses its Playwright browser harness.
- No store upload or portal submission occurs.

## Verification

```
bun test scripts/games/playables.test.ts
bun run games:playables build all
bun run --filter '@web-games/lantern-loops*' typecheck
bun run --filter '@web-games/lost-parcel-desk*' typecheck
bun run --filter '@web-games/drop-fuse*' typecheck
bun run --filter @web-games/drop-fuse e2e:playables
bunx biome check scripts/games/playables.ts scripts/games/playables-vite.mjs scripts/games/playables-vite.d.mts scripts/games/playables.test.ts apps-games/lantern-loops apps-games/lost-parcel-desk apps-games/drop-fuse
```

## Evidence

Generated ZIPs stay under `node_modules/.cache/youtube-playables/`. Command results and archive/unpacked
sizes are recorded in [evidence/verification.md](evidence/verification.md).
