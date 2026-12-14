# Choose your toolchain

Use Bun 1.4.3 from the root `packageManager` field and Node.js 24 to match web game CI. Check `bun --version` and `node --version`, then run `bun install --frozen-lockfile` at the repository root. This is enough for the [Hex Hive quick start](00-overview.md).

| Work | Additional tools |
|---|---|
| Hex Hive browser tests | Run `bunx playwright install chromium` from `apps-games/hex-hive` |
| Flutter games | Flutter 3.47.3 and Dart 3.13.3 per `apps-native/games/toolchain.json`. Check with `bun run games:doctor` |
| Native builds | Android SDK and JDK for Android or macOS and Xcode for iOS. Follow the selected game's build guide |
| Server-backed features | PostgreSQL and the [environment for the relevant service](02-env-vars.md) |
| Expo distribution | EAS CLI and the Expo project's credentials |
| SwiftUI starter | Xcode, XcodeGen, SwiftLint and swift-format. Generate the project from `project.yml` |
| Firebase administration | Firebase CLI and an authorized project account |

Use Bun for JavaScript dependencies. Keep local credentials outside version control.
