---
epic: 28-web-solitaire
task: M6-capacitor-and-release
status: built
commit_scope: solitaire
depends_on: [M3-offline-game-app, M5-online-client, Art-generated-art]
estimate: L
owner: agent
---

# M6 — Capacitor Android and iOS projects, icons, store copy, legal pages and release readiness

## Goal

Make the game installable and submittable: Capacitor 8 Android and iOS projects, launcher icons and
splash from the accepted icon art, deep-link and sign-in configuration, privacy and legal pages, the store
listing answer bank and the owner QA checklist. Modelled on chess task 07 and epic 26 M6 and epic 27 T04.

## Checklist

- `cap add android` and `cap add ios` (`apps-games/solitaire/android`, `apps-games/solitaire/ios`), synced
  from `dist`; Sign in with Apple capability and the Google URL scheme placeholders, Firebase config
  files excluded from git (documented), SPM trait for Google as in chess.
- Brand assets scripts completed (`brand:sources`, `brand:assets`, `brand:ios-icons`) from the accepted icon.
- `store-listing.md` completed with tests enforcing field lengths; privacy policy and terms pages under
  `docs-public/legal/` (and the matching docs-internal page), account deletion page.
- Budgets measured, a no-data audit for offline mode, release README, owner QA checklist under the
  evidence folder.
- `capacitor.config.ts` `appName` follows `brand.ts` (test already enforces).

## Files owned

`apps-games/solitaire/android/**`, `apps-games/solitaire/ios/**`, `apps-games/solitaire/capacitor.config.ts`,
`apps-games/solitaire/resources/**`, `apps-games/solitaire/scripts/**`, `apps-games/solitaire/test/release/**`,
`docs-public/legal/solitaire-*.md`, `docs-public/docs.json` (navigation entries only, if needed),
`.agents/games/solitaire/**`, `.agents/resources/2026-12-13/solitaire/M6/**`.

## Outcome (built)

Done as listed, with these deviations: the privacy policy page (`docs-public/legal/solitaire-privacy-policy.md`,
`apps/web/app/solitaire/privacy` and `support`) came with M4 and is reused; the owner QA checklist is
[`M6-owner-qa.md`](M6-owner-qa.md) in this folder; the developer guide is `docs-internal/gaming/solitaire.md`.
Details and open follow-ups: `.agents/games/solitaire/decisions-log.md` (M6-1 to M6-10) and `open-questions.md`
(Q12 to Q18).

## Acceptance Criteria

- [ ] `bun run --filter '@web-games/solitaire' cap:sync` succeeds and the Android and iOS projects contain appId `app.w3dev.solitaire` and the brand name.
- [ ] Launcher icons and splash screens exist for both platforms and come from the accepted icon art.
- [ ] Store listing copy fits every platform length limit (test) and states: three variants, daily deals, offline, optional sign-in, no ads, no IAP, no analytics; privacy answers match what the code sends (no-data audit for offline mode).
- [ ] Privacy policy, terms and account-deletion pages exist in `docs-public/legal` and validate with mintlify.
- [ ] Budgets (JS gzip, art, audio, fonts) are measured and recorded, all within limits.
- [ ] The owner QA checklist exists and covers browser, Android and iOS device steps for all three variants, daily, sync, deletion.
- [ ] No secrets committed (Firebase service files are ignored and documented).

## Verification Commands

```
bun run --filter '@web-games/solitaire*' typecheck
bun run --filter '@web-games/solitaire*' test
bun run --filter '@web-games/solitaire' cap:sync
bunx biome check apps-games/solitaire
bun run check:doc-paths
```

## Out of Scope

Store submission, TestFlight uploads, signing and provisioning, game services.

## Commit message

`feat(solitaire): Capacitor Android and iOS projects, store copy and release readiness [28-web-solitaire/M6]`
