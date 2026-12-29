# Actual gaming developer commands

For a browser game, install dependencies with `bun install --frozen-lockfile` at the root, change to its [client directory](app-source-registry.md), then run `bun run dev`. For example, Hex Hive listens on port 4032. Run these checks from the root.

| Target | Commands |
|---|---|
| Preact clients and shared packages | `bun run web-games:typecheck`, `bun run web-games:test`, `bun run web-games:build` |
| Street Royale | `bun run city-drive:typecheck`, `bun run city-drive:test`, `bun run city-drive:build` |
| Single client and rules | `bun run --filter @web-games/hex-hive test` and `bun run --filter @web-games/hex-hive-core test` |

For a browser smoke test, open Hex Hive, start a new game, move with Q W E A S D and reload to check persistence. For automated coverage run `bunx playwright install chromium` and `bun run e2e` inside `apps-games/hex-hive`. Check screenshot changes before committing. Browser results cover web behavior only.

## Two-player deployment

Run `gh workflow run duo-quick-deploy.yml -f target=staging` from the repository. Open [staging](https://duo-pilot-staging.apis.workers.dev) on both phones. Staging skips tests and needs its own Worker secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`. Rooms, passkeys and saved profiles stay separate from production.

For production, run `gh workflow run duo-quick-deploy.yml -f target=production -f confirm_production=true`. Quick deploy runs only on main and skips browser checks. Relevant pushes to main still run the full Two-phone pilot.

## Flutter and registry tooling

Run commands from the repository root after Bun, Flutter 3.47.3, and Dart 3.13.3 are available. The scoped workspace is intentionally separate from `apps-native/flutter-app`.

| Command | What it does |
|---|---|
| `bun run games:bootstrap` | Installs the Bun lockfile, verifies the six Flutter apps and seven packages, resolves the scoped Pub workspace, and resolves each app against the workspace lockfile. |
| `bun run games:doctor` | Reports Bun, Flutter, Dart, Xcode, and ADB availability. Add `-- --strict` to fail on toolchain mismatches. |
| `bun run games:list` | Lists stable IDs, public titles, production iOS IDs, engine (`flutter` or `web`), rendering surface, and readiness. |
| `bun run games:format` | Formats pure packages and selected/all game clients. Add `-- --check` for CI. |
| `bun run games:analyze` | Runs Dart analysis for packages and Flutter analysis for clients. Add `-- --app <id>` to select one client. |
| `bun run games:test` | Runs package and client tests. Add `-- --app <id>` for one client. |
| `bun run games:validate:strict` | Validates registry, generated config, native IDs, optional SDKs, permissions, content, and all workspace members. |
| `bun run games:content:validate` | Checks JSON content for valid syntax, size limits, and blocked customer/photo/caption fields. |
| `bun run games:affected -- --base <sha> --format=json` | Computes affected clients; invalid or missing bases produce a full matrix. Renames/deletes are included. The JSON has `apps` (Flutter matrices) and `web_apps` (web-engine games such as `city_drive`). |
| `bun run games:run -- --app merge_relay --device-id <physical-id>` | Runs one app on a connected physical device. Emulator and simulator IDs return `NOT RUN` with exit code 2. |
| `bun run games:build -- --app merge_relay --platform android --mode debug --environment debug` | Builds one debug APK with the debug application ID suffix. |
| `bun run games:build -- --app merge_relay --platform android --mode release --environment debug` | Builds one optimized Android APK using the local debug keystore and the debug environment ID; this is a release-mode debug-signed artifact, not a store distribution build. |
| `bun run games:build -- --app merge_relay --platform android --mode release --environment production` | Builds the production-signed release APKs (`flutter build apk --release --split-per-abi`, one per ABI; the arm64 APK is the size-budget artifact). Same keystore guard as `--mode aab`: without `ANDROID_KEYSTORE_PATH`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`, `ANDROID_STORE_PASSWORD` and an existing keystore file it prints `NOT RUN` and exits 2. |
| `bun run games:build -- --app merge_relay --platform ios --mode unsigned --environment debug` | Builds one unsigned iOS app on macOS with Xcode. Signed/device/distribution modes remain explicit release gates. |
| `bun run games:generate -- --id generated_sixth --title "Generated Sixth" --output <new-directory>` | Creates a generic Flutter app with isolated debug IDs/config and no registered game rules or optional SDKs. |
| `bun run games:validate-generated -- --output <directory>` | Validates the generated config, Android package, iOS IDs, runtime config asset, and no cross-game imports. |
| `bun run games:codegen` | Regenerates app configs and the Dart registry from the TypeScript registry. Use `-- --environment production` only for an intentional production config build. |
| `bun run games:test:tooling` | Runs registry, content, affected-target, generator, metadata, parity, and CLI tests. |
| `bun run games:parity` | Runs the checked-in Merge Relay Dart VM and compiled-JS replay fixture and requires identical output. |
| `bun run games:ludo:parity` | Runs a Ludo fixture through the Dart VM, compiled Dart->JS, and the TS authority engine (`packages/api/src/games/ludo/engine.ts`), and requires all three to agree byte-for-byte. |
| `bun run games:qa -- --base-url http://127.0.0.1:4173/api --environment debug --date 2026-01-01` | Provisions an immutable local daily, creates a real authenticated challenge, and prints its preview/app-link codes. It requires the local token variables below. |
| `bun run games:native` | Applies generated Android environment and identity guards after native project generation. |
| `bun run games:xcodegen` | Regenerates each iOS project from its checked-in `ios/project.yml`; it does not sign or submit an app. |
| `bun run knip:ci` | Runs pinned Knip analysis with exact, documented exceptions. |

Build commands never submit to stores, distribute externally, spend money, run production migrations, or boot a simulator. `--mode release --environment debug` remains local debug-signed verification. Production builds (Android `--mode aab` or `--mode release`, iOS `archive`/`ipa`) stop with `NOT RUN` until registration and distribution signing are verified. CI uses a Linux Android debug job and a macOS unsigned iOS job through [`games-build.yml`](../../.github/workflows/games-build.yml).

## Merge Relay local HTTP smoke

The real Next route can run a non-production in-memory store for local QA. From
the repository root, start the web server in development mode, then run the QA
command in another shell:

```bash
export GAME_TOKEN_ISSUER=https://ci.invalid/merge-relay
export GAME_TOKEN_AUDIENCE=merge-relay-ci
export GAME_TOKEN_SECRET_MERGE_RELAY_DEBUG=local-only-merge-relay-debug-secret-0123456789
export MERGE_RELAY_LOCAL_STORE=memory
export MERGE_RELAY_PUBLIC_ORIGIN=http://127.0.0.1:4173
(cd apps/web && bunx next dev --port 4173)
```

```bash
bun run games:qa -- --base-url http://127.0.0.1:4173/api --environment debug --date 2026-01-01
```

The QA command provisions the daily record through its protected route, reads it
back without a GET write, creates a challenge, and prints a read-only share URL.
The same sequence runs in [`games-ci.yml`](../../.github/workflows/games-ci.yml)
with PostgreSQL migration/lifecycle checks. A production Next process refuses
the in-memory store and requires configured durable storage; that fail-closed
behavior is intentional.

## Historical server toolchain

These paths describe the original QA host. For local setup use the [prerequisites](../setup/01-prerequisites.md).

This server has no physical Android/iOS device and no emulator or simulator,
so `games:run` and any `xcodebuild`/`adb` step in `games:doctor` are always
`NOT RUN`. The rest of the toolchain lives under `/data/tools` (Bun 1.4.3,
Flutter 3.47.3, Dart 3.13.3, JDK 17, Android SDK platform 36 + build-tools
36.0.0, a Pillow venv for image work) and every command runs with:

```bash
export PATH=/data/tools/bun/bin:/data/tools/flutter/bin:/data/tools/jdk17/bin:$PATH \
  PUB_CACHE=/data/tools/pub-cache JAVA_HOME=/data/tools/jdk17 \
  ANDROID_HOME=/data/tools/android-sdk ANDROID_SDK_ROOT=/data/tools/android-sdk \
  BUN_INSTALL_CACHE_DIR=/data/tools/bun-cache GRADLE_USER_HOME=/data/tools/gradle-home
```

Notes:

- If root `node_modules` is missing, install with
  `bun install --frozen-lockfile --linker hoisted` — Bun's default isolated
  linker hangs on this repo's lockfile on this server; the hoisted linker
  installs cleanly in seconds and leaves `bun.lock` unchanged.
- `games:icons:check` needs `sharp` from root `node_modules`.
- Python with Pillow (for mockups/contact sheets, not part of this
  toolchain's build/test path) is `/data/tools/pyenv/bin/python`.
- Any new tool this server needs installs under `/data/tools/<name>`, never
  system-wide or in the home directory.
- Screen evidence without a device comes from headless `flutter test`
  goldens (1080×2400 logical, real fonts loaded), never a simulator/emulator
  capture.
- A baseline run of every command in this section is recorded per task in
  `.agents/resources/2026-09-25/games-wave2-qa/02/baseline.md`.
