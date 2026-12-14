# 11 — Release

## Games

1. Confirm the [registry ID](../gaming/app-source-registry.md), target environment, application identifier, version and signing configuration.
2. Run the [relevant checks](10-ci-cd.md) and record the commit, platform and results. Verify local play, save restoration and any configured [consent controls](../architecture/analytics.md).
3. For Android follow the [APK workflow](../gaming/game-apk-workflow.md). Review game-specific gates such as the [Ludo checklist](../gaming/ludo-release-checklist.md) or [Street Royale release guide](../gaming/city-drive-release.md).
4. Keep artifact creation, device verification and store submission as separate results. Record any untested platform explicitly.

The remaining steps apply to the separate app projects.

## iOS (App Store)

1. Bump version in `apps-native/ios-app/project.yml` (`MARKETING_VERSION`)
2. Run `xcodegen generate`
3. In Xcode: Product → Archive
4. Xcode Organizer → Distribute App → App Store Connect

## Android (via EAS)

```bash
eas build --platform android --profile production
eas submit --platform android
```

## Web

Check the production deployment workflow on pushes to `main` and verify the resulting web URL.

The deploy workflows target Vercel project
`prj_MaMno1fEzSLQoMHGsrGF3fV28ocH` in team
`team_bhbVYR6BqVYMXKwAp7F1k5ib`. Configure the project's Root Directory in
Vercel; the GitHub action does not override it. `VERCEL_TOKEN` is read only
from GitHub Actions secrets.

## Expo OTA update (hotfix)

```bash
eas update --branch production --message "fix: <description>"
```

## Versioning

Follow [Semantic Versioning](https://semver.org/): `MAJOR.MINOR.PATCH`.
