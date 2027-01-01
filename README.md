# Amber Quantum Forge

This repository contains **21 registered games** with separate app entry points, shared tooling, and a Next.js and Hono backend. Fourteen games use Preact and Vite, Street Royale uses Babylon.js, and six games use Flutter. The web games also have Capacitor projects for Android and iOS.

| Hex Hive | Drop & Fuse | Cloud Observatory | Lost Parcel Desk |
| :---: | :---: | :---: | :---: |
| [![Honeycomb board and bee companion](.agents/resources/emotional-design/hex-hive/after-phone-11-game-mid-play.png)](apps-games/hex-hive/) | [![Chain record above the drop grid](.agents/resources/emotional-design/drop-fuse/after-390-record.png)](apps-games/drop-fuse/) | [![Telescope above the observatory at night](.agents/resources/emotional-design/cloud-observatory/after/390-title.png)](apps-games/cloud-observatory/) | [![A recipient’s thank-you letter](.agents/resources/emotional-design/lost-parcel-desk/after-campaign-390.png)](apps-games/lost-parcel-desk/) |

[Run a game](#run-a-game) · [Game catalog](#game-catalog) · [Project layout](#project-layout) · [Tests and builds](#tests-and-builds)

## Run a game

Use **Bun 1.4.3** from [package.json](package.json) and **Node.js 24** to match [web game CI](.github/workflows/web-games-ci.yml). From the repository root, start Hex Hive in a browser.

```sh
bun install --frozen-lockfile
cd apps-games/hex-hive
bun run dev
```

Open [localhost:4032](http://localhost:4032), choose **New game**, then swipe or use **Q W E A S D** to slide the tiles. Two equal tiles merge into the next tier. Local play works without a database, Firebase credentials, or a mobile SDK.

To try another web game, stop the server with Ctrl+C and run `bun run dev` in its linked directory below. Each game reserves its own port. If startup reports that the port is occupied, stop the process using it.

## Game catalog

Run `bun run games:list` at the repository root to see the registered IDs, titles, app identifiers, and engines. The [game registry](scripts/games/registry-games.ts) maps each ID to the app and its rules package. Registry entries describe development targets and do not establish store availability.

### Browser and Capacitor games

| Game and source | Port | Gameplay |
| --- | ---: | --- |
| [Street Royale](apps-games/city-drive/) | 4010 | Explore a 3D city and take driving missions |
| [Harbor Sprint](apps-games/city-racer/) | 4070 | Race one lap of Lower Manhattan against the clock |
| [Lantern Loops](apps-games/lantern-loops/) | 4011 | Route light through a grid to illuminate every lantern |
| [Floodplain Dispatch](apps-games/floodplain-dispatch/) | 4012 | Supply a riverside town before flood season |
| [Cloud Observatory](apps-games/cloud-observatory/) | 4013 | Collect starlight and chart constellations |
| [The Last Window](apps-games/the-last-window/) | 4014 | Run a harbour café and bookshop |
| [Dress Rehearsal](apps-games/dress-rehearsal/) | 4015 | Style an outfit to match a client’s brief |
| [Lost Parcel Desk](apps-games/lost-parcel-desk/) | 4016 | Use clues to reunite parcels with their owners |
| [Chess](apps-games/chess/) | 4017 | Play matches, daily tactics, and endgame puzzles |
| [Hearthfold](apps-games/solitaire/) | 4018 | Play Klondike, Spider, and FreeCell with daily deals |
| [Tide Tiles](apps-games/tide-tiles/) | 4031 | Merge tiles before the tide rises |
| [Hex Hive](apps-games/hex-hive/) | 4032 | Slide in six directions to reach the Queen |
| [Drop & Fuse](apps-games/drop-fuse/) | 4033 | Drop tiles into columns to set off chain reactions |
| [Merge Trails](apps-games/merge-trails/) | 4034 | Solve 40 puzzles across ice, stone, and locks |
| [Element Forge](apps-games/element-forge/) | 4035 | Combine materials and fill a collection book |
| [Glimmerhorn](apps-games/crowd-cannon/) | 4036 | Slide a cannon, multiply your crowd, and topple the enemy tower |
| [Thumbfoolery](apps-games/two-player/) | 4041 | 104 two-player games, split screen or against a bot |

Street Royale has its own [development and build commands](apps-games/city-drive/README.md). Hearthfold appears as **Solitaire pack** in the registry.

### Flutter games

The [Dart Pub workspace](apps-native/games/pubspec.yaml) contains six apps and seven shared or rules packages. Use the ID column with the Flutter CLI commands below.

| Game and source | Registry ID | Gameplay |
| --- | --- | --- |
| [Glow Rescue](apps-native/games/merge_relay/) | `merge_relay` | Merge tiles to rescue the board |
| [Pocket Biome](apps-native/games/pocket_biome/) | `pocket_biome` | Grow a miniature ecosystem |
| [Sixty-Second Heist](apps-native/games/sixty_second_heist/) | `sixty_second_heist` | Plan a route, sneak in, and escape |
| [Meme Court](apps-native/games/meme_court/) | `meme_court` | Compete in caption battles |
| [Peeklings](apps-native/games/snapquest/) | `snapquest` | Find objects and discover creatures |
| [Ludo Vortex](apps-native/games/ludo/) | `ludo` | Race tokens and capture opponents |

Install the [pinned Flutter and Dart toolchain](apps-native/games/toolchain.json), then run these commands from the repository root.

```sh
bun run games:doctor
bun run games:bootstrap
bun run games:test -- --app ludo
```

See the [gaming command reference](docs-internal/gaming/commands.md) for device selection, debug builds, signing, and replay checks. The separate [Unity Ludo project](apps-native/unity/ludo/) is outside the Flutter workspace.

## Project layout

| Path | What lives here |
| --- | --- |
| [apps-games](apps-games/) | Web clients and matching `*-core` packages. For example, [Hex Hive rules](apps-games/hex-hive-core/src/) are separate from the [board UI](apps-games/hex-hive/src/board/). |
| [web-kit](apps-games/web-kit/src/) | Shared UI, storage adapters, daily seeds, audio, haptics, and motion preferences |
| [arcade-contract](apps-games/arcade-contract/) and [arcade-online](apps-games/arcade-online/) | Shared game contracts, account linking, cloud saves, and daily leaderboards for the five merge games and Glimmerhorn |
| [apps-native/games/packages](apps-native/games/packages/) | Flutter platform services and per-game Dart rules |
| [scripts/games](scripts/games/) | Game registry, validation, affected-game detection, build tools, and admin commands |
| [apps/web](apps/web/) | Next.js site, admin pages, and the [API route](apps/web/app/api/%5B...route%5D/route.ts) on development port 4001 |
| [packages/api](packages/api/src/games/) and [packages/db](packages/db/) | Hono game routes, server-side rules, Drizzle schemas, and migrations |

The monorepo also includes [Expo](apps/native/), [SwiftUI](apps-native/ios-app/), and [Flutter](apps-native/flutter-app/) starter apps, [Kotlin Multiplatform code](apps-native/kmp/), and [plugins](plugins/). The [setup guides](docs-internal/setup/) cover those projects.

### Online services and privacy

For a local backend, follow the [environment](docs-internal/setup/02-env-vars.md), [Postgres](docs-internal/setup/03-database.md), and [Firebase](docs-internal/setup/04-firebase.md) guides. Start the server from the root with `bun run --filter web dev`. The [Arcade](docs-internal/architecture/arcade-online.md), [Chess](docs-internal/architecture/chess-online.md), and [Solitaire](docs-internal/architecture/solitaire-online.md) integrations have different contracts.

For the merge games, use the app’s own environment template, such as [Hex Hive’s example](apps-games/hex-hive/.env.example). Keep private credentials out of client builds and version control.

Hex Hive, Drop & Fuse, Cloud Observatory, and Lost Parcel Desk support optional web gameplay statistics. The [consent controls](apps-games/web-kit/src/privacy/) require a matching `VITE_GAME_SLUG` and a configured `VITE_GAME_MEASUREMENT_ID`. Sharing starts only after opt-in and can be turned off in Settings. This integration stays off in native Capacitor builds.

## Tests and builds

Run these commands from the repository root. Choose the scope that matches your change.

| Scope | Commands |
| --- | --- |
| Hex Hive client | `bun run --filter @web-games/hex-hive test` and `bun run --filter @web-games/hex-hive build` |
| Hex Hive rules | `bun run --filter @web-games/hex-hive-core test` |
| Preact games and shared packages | `bun run web-games:typecheck`, `bun run web-games:test`, `bun run web-games:build` |
| Street Royale | `bun run city-drive:typecheck`, `bun run city-drive:test`, `bun run city-drive:build` |
| Harbor Sprint | `bun run city-racer:typecheck`, `bun run city-racer:test`, `bun run city-racer:build` |
| Flutter games | `bun run games:analyze` and `bun run games:test` |
| Game tooling | `bun run games:test:tooling` |
| Hono API | `bun run test` runs the API suite only |
| Workspace checks | `bun run typecheck` and `bun run check:ci` |

For [Hex Hive browser tests](apps-games/hex-hive/e2e/README.md), stop the development server first. Playwright starts Vite on port 4032 and an in-memory API on port 4132 with test authentication.

```sh
cd apps-games/hex-hive
bunx playwright install chromium
bun run e2e
```

The browser tests write screenshots under `.agents/resources/`. Review `git status` before committing. Run `bun run check` to apply Biome fixes and inspect the resulting diff.

## Further reading

- [Build an Android APK](docs-internal/gaming/game-apk-workflow.md) or review [Street Royale native builds](docs-internal/gaming/city-drive-native-build.md).
- [Internal engineering docs](docs-internal/) and [public support docs](docs-public/) have separate navigation. Run `bun run docs:internal` or `bun run docs:public` to preview them.
- [Task execution guide](tasks/START.md) and [epic status](tasks/STATUS.md) describe the repository’s development workflow.
