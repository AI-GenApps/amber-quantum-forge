# Epic 42 · Thumbfoolery mobile distribution

Plan approved for tracking. Implementation in progress. Native proof and owner approval remain separate. Ship one offline-capable Capacitor app for iOS and Android alongside the existing web game. Store submission and public release require separate approval.

[Deferred attached-iPhone agent task](iphone-device-qa.md) · [Build and sign on a Mac](mac-release.md) · [Android, testing, disclosures and release gates](beta.md)

Web production is verified at [33157555](https://github.com/AI-GenApps/amber-quantum-forge/actions/runs/52287230402). The [Android staging APK and unsigned production iPhone build](09.md) passed artifact checks. Signed installation, physical testing, verified links and store distribution remain open.

## Milestones

| Task | Depends on | Status |
| --- | --- | --- |
| [01 Confirm identity and release scope](01.md) | — | owner review |
| [02 Isolate the mobile target and produce installable offline builds](02.md) | 01 | in progress |
| [03 First launch and onboarding](03.md) | 02 | in progress |
| [04 Connect installed apps to hosted rooms](04.md) | 02 | in progress |
| [05 Make invitations work across installs](05.md) | 03, 04 | in progress |
| [06 Navigation, native experience and recovery](06.md) | 03, 04 | in progress |
| [07 Opt-in reminders](07.md) | 03, 06 | in progress |
| [08 Privacy, content and store materials](08.md) | 01, 05, 07 | in progress |
| [09 Signed beta distribution and physical QA](09.md) | 05, 06, 07, 08 | in progress |
| [10 Publish and operate](10.md) | 09 | release held |

Start tester recruitment and listing preparation during 01. Share an offline device build at 02 and add onboarding in the first beta cycle. Work on rooms in parallel. Finish the signed beta and physical checks before requesting release approval.

## Proposed workspace boundaries

```text
apps-games/
  two-player/                  existing web entry and Cloudflare delivery
  two-player-mobile/           independent Vite and Capacitor entry
    android/
    ios/
    resources/
    store-assets/
    src/
      onboarding/
      navigation/
      screens/
      settings/
      notifications/
      native/
  two-player-shared/           platform-neutral React and game presentation
    src/
      catalog/
      games/
      online/
      navigation/
      motion/
        transitions.ts
        easing.ts
        TabTransition.tsx
        GameTransition.tsx
        Celebration.tsx
        reducedMotion.ts
  two-player-core/             existing match engine
  web-kit/                     existing reusable UI
packages/duo-protocol/         existing room contracts
apps/duo-worker/               existing hosted service
```

Each shell supplies platform services and owns its build and release. Neither shell imports the other. Keep permission prompts, onboarding assets and native plugins out of web builds. Mobile opts into the 340 ms tab transition first. Preview web motion separately before enabling it. Coordinate shared styling with Epic 41.

## Existing contracts

- Recount the [local catalog](../30-two-player-pack/STATUS.md) before publishing claims. The planning baseline is 104 local modules, 24 shared games and nine Quick pair games. These groups overlap.
- Preserve [pairing and deployment](../34-two-player-webrtc/STATUS.md), [navigation and recovery](../34-two-player-webrtc/13-navigation.md), [shared rooms](../35-shared-multiplayer/STATUS.md) and [QR invitations](../36-qr-friend-invites/STATUS.md).
- Verify eligibility and compatibility against [competitive games](../37-competitive-challenges/STATUS.md), [cooperative realtime play](../38-coop-realtime/STATUS.md), [private games](../39-private-games/STATUS.md) and [catalog expansion](../40-catalog-expansion/STATUS.md).

## Completion rules

Run `bun run check` before each commit and `bun run typecheck` for code changes. Run affected workspace tests and web regressions for shared edits. Record commands, versions, device evidence and outstanding limitations in the relevant task. Update this table as work progresses. Mark [the global entry](../../STATUS.md) complete only after 10 passes.
