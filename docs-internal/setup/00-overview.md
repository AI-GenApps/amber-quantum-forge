# Amber Quantum Forge engineering guide

Start with the [game catalog](../gaming/app-source-registry.md) to find a client, its rules package and development port. The registry tracks 14 browser games and six Flutter games. Each has its own entry point.

## Play Hex Hive locally

Use [Bun and Node](01-prerequisites.md). From the repository root run

```sh
bun install --frozen-lockfile
cd apps-games/hex-hive
bun run dev
```

Open [localhost on port 4032](http://localhost:4032), select **New game** and swipe or use Q W E A S D. Equal tiles merge. Local play works without a database or Firebase account.

## Choose a development path

- **Browser games** use Vite. Start with the [web kit](../gaming/web-games-kit.md) for Preact or the [Street Royale build guide](../gaming/city-drive-native-build.md) for Babylon.js. Run tests in both the client and the rules package.
- **Flutter games** use a scoped Pub workspace. Install the versions in `apps-native/games/toolchain.json`. From the root run `bun run games:doctor`, `bun run games:bootstrap` and `bun run games:test -- --app ludo`. The [command reference](../gaming/commands.md) covers builds and devices.
- **Backend** lives in `apps/web` and `packages/api`. Review the [environment](02-env-vars.md), [database](03-database.md) and [Firebase](04-firebase.md) guides before starting `bun run --filter web dev` on port 4001. Check the [Arcade contract](../architecture/arcade-online.md) before changing save or leaderboard behavior.
- **Other clients** have separate setup guides for [Expo](06-expo.md), [SwiftUI](07-ios-app.md) and the [Flutter starter](12-flutter-app.md). The Unity Ludo project under `apps-native/unity/ludo` sits outside the Pub workspace.

## Before opening a pull request

Run the [checks for your project](10-ci-cd.md), inspect the diff after `bun run check` and include the verification performed. For player-facing changes capture comparable before and after states. Keep browser testing, native device testing and [release evidence](11-release.md) separate.

Preview these guides with `bun run docs:internal`. Update the catalog and README when registering a game. The plans and historical evidence section records earlier milestones and their original test scope.
