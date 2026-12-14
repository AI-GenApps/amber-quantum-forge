# Continuous integration and deployment

Check the trigger and path filters in `.github/workflows/` for the files you changed. A skipped job provides no test evidence.

| Workflow | Scope |
|---|---|
| `internal-docs.yml` | Run `bun test scripts/internal-docs.test.ts` for catalog, navigation, link and command checks |
| `web-games-ci.yml` | Preact clients and shared packages. Runs `bun run web-games:typecheck`, `bun run web-games:test` and `bun run web-games:build`. Includes API jobs for Chess, Arcade and Solitaire |
| `city-drive-ci.yml` | Street Royale. Reproduce with `bun run city-drive:typecheck`, `bun run city-drive:test` and `bun run city-drive:build` |
| `games-ci.yml` | Affected games, Dart packages, Flutter quality, Android and generator checks |
| `games-build.yml` | Reusable native build workflow called by other workflows |
| `game-apk.yml` | Manual [APK build](../gaming/game-apk-workflow.md) for Capacitor or Flutter |
| `games-android-release.yml` | Manual Android release artifact. Check signing inputs and the target environment before dispatch |
| `ci.yml`, `web-ci.yml` | Workspace and web application checks |
| `flutter-ci.yml`, `ios-ci.yml` | Separate Flutter and iOS application pipelines. Expo uses `.eas/workflows/expo-ci.yml` |

## Deployment

`deploy-vercel-preview.yml` handles pull request previews and manual runs. `deploy-vercel.yml` targets the web app on pushes to main or manual dispatch. Street Royale has a separate manual workflow, `deploy-city-drive-web.yml`. Verify the selected environment and deployed URL in the run.

The repository workflows use `W3Dev/vercel-deploy@main` with team
`team_bhbVYR6BqVYMXKwAp7F1k5ib` and project
`prj_MaMno1fEzSLQoMHGsrGF3fV28ocH`. `VERCEL_TOKEN` remains a GitHub Actions
secret. The workflows intentionally omit the action's optional
`working_directory` input; set the web project's Root Directory in Vercel
project settings before enabling a deployment.
