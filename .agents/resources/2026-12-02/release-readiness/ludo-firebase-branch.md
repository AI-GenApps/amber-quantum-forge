# Audit: branch feat/ludo-firebase-setup (2026-12-02)

Read-only audit. No merge, commit, checkout, stash or delete was run. Evidence commands were run from the repo root on `chore/release-readiness`; `main` = `origin/main` = `5edc8fa4`.

## Verdict: CHERRY-PICK two commits (e444c679, 41948e67), then retire the branch and remove the worktree

- Do NOT merge the branch. Two of its four commits are already on main under different SHAs, and a merge creates four add/add or content conflicts in docs only (below).
- Cherry-pick `e444c679` and `41948e67` (both apply cleanly to current main by simulation). Everything else is already on main.
- Both pending commits are mainly "online" work, but each has a part that can touch Ludo offline v1.0 builds (details in "Offline v1.0 relevance").
- The 2.8 GB worktree can be removed safely once the two cherry-picks are committed (or the SHAs are backed up). It holds no unique untracked files, and its only ignored valuable file is byte-identical to a copy in the main checkout.

## Branch facts

| Item | Evidence |
| --- | --- |
| Merge base with main | `git merge-base main feat/ludo-firebase-setup` -> `65b8441c` |
| Branch tip | `41948e67` (worktree `.claude/worktrees/ludo-firebase-setup`, branch is checked out there) |
| Remote | `git ls-remote origin \| grep -i firebase` -> empty. Branch is NOT on origin. `git branch -vv` shows no upstream. The 4 SHAs exist only locally. |
| Worktree state | `git status --short` clean; `git ls-files --others --exclude-standard` -> 0 files; `git stash list` empty |

`git log main..feat/ludo-firebase-setup` (4 commits, all 2026-10-16, tasks 15-ludo-launch/27-29):

```
git cherry -v main feat/ludo-firebase-setup
- c8d1270e feat(ludo): add crash reporting, perf/size budgets, release-prep drafts [27]
- 7bf2491f docs(gaming): write ludo architecture plan, handoff, release checklist [28]
+ e444c679 feat(ludo): apply google-services plugin when configured and add firestore rules [29]
+ 41948e67 fix(ludo): route game calls under /api and forward build-time settings [29]
```

`-` = patch already upstream on main. `+` = not on main.

## Per-commit classification

### c8d1270e (task 27: crash reporting, budgets, release-prep drafts) -> ALREADY ON MAIN
- `git patch-id --stable`: `c8d1270e` = `7504ea1d158b2b9a...` and main `1f3b0a6e` ("feat(ludo): add crash reporting, perf/size budgets, and release-prep drafts [15-ludo-launch/27]") = `7504ea1d158b2b9a...`. Identical patch.
- Cherry-picked under a new SHA. Nothing to take.

### 7bf2491f (task 28: plan, handoff, release checklist) -> ALREADY ON MAIN
- `git patch-id --stable`: `7bf2491f` = `83a03668826d7e9a...` and main `66d26992` = `83a03668826d7e9a...`. Identical patch.
- Main has since edited two of those files (see conflicts section); those later edits are newer and must win.

### e444c679 (task 29: gradle plugin + firestore rules) -> STILL NEEDED (not on main)
Hunk by hunk against main:

| File | Hunk | Status on main |
| --- | --- | --- |
| `apps-native/games/ludo/android/settings.gradle.kts` | adds `id("com.google.gms.google-services") version "4.4.4" apply false` | MISSING. Main `settings.gradle.kts:20-24` plugins block has only flutter loader, AGP 9.1.0, kotlin 2.4.0. `git grep google-services main -- apps-native/games/*/android/*.kts apps-native/games/*/android/app/*.kts` -> no output (no Flutter game applies it). |
| `apps-native/games/ludo/android/app/build.gradle.kts` | `if (file("google-services.json").exists()) apply(plugin = "com.google.gms.google-services")` | MISSING. Main `build.gradle.kts:1-8` goes straight from the plugins block to `gameEnvironment`. Main docs confirm: `.agents/games/ludo-vortex/open-questions.md` (task 28 entry) "The Android build has no com.google.gms.google-services ... plugin, so Firebase.initializeApp() without options cannot succeed on Android". |
| `apps-native/games/ludo/firebase/firebase.json` (new) | firestore db `(default)`, asia-south1, rules file | MISSING. `git ls-tree -r main --name-only \| grep -E '(^\|/)(firestore\.rules\|firebase\.json\|\.firebaserc)$'` -> empty. |
| `apps-native/games/ludo/firebase/firestore.rules` (new) | read for any signed-in user on `games/ludo/{environment}/matches/{matchId}`, no client writes, deny everything else | MISSING. Main checklist `docs-internal/gaming/ludo-release-checklist.md:103`: "Firestore rules: the repository has none." |

Simulated cherry-pick onto main: `git merge-tree --write-tree --name-only --merge-base=e444c679^ main e444c679` -> tree `3b05027d`, no CONFLICT lines.

### 41948e67 (task 29: /api routing + dart-define forwarding + doc updates) -> STILL NEEDED (not on main)
Simulated cherry-pick: `git merge-tree --write-tree --name-only --merge-base=41948e67^ main 41948e67` -> tree `45857d74`, no CONFLICT lines (docs auto-merge with main's later edits).

| File | Hunk | Status on main |
| --- | --- | --- |
| `apps-native/games/ludo/lib/src/net/ludo_http.dart` | `gameEndpoint` resolves `api/games/ludo/$environment/$suffix` (and doc comments) | MISSING. Main `ludo_http.dart:165-166` still `apiBaseUri.resolve('games/ludo/$environment/$suffix')`. Other calls already use the `api/` prefix: `ludo_gateway.dart:442` `endpoint('api/auth/exchange')`, `:453` `api/auth/refresh`. Server strips `/api` only for paths starting `/api/` (`apps/web/app/api/[...route]/route-path.ts`: `url.pathname.slice(4)`), and Hono mounts `/games/ludo` at `packages/api/src/index.ts:43`. So with the host-only `LUDO_API_BASE_URL`, main's Ludo game calls hit `https://HOST/games/ludo/...` (not rewritten, 404) while sign-in works. Real bug on main. |
| `apps-native/games/ludo/lib/src/net/ludo_preview_online.dart` | `_strippedPath` prefix -> `/api/games/ludo/debug/` | MISSING. Main `:382` has `'/games/ludo/debug/'`. Must change together with the line above or the preview transport stops matching. |
| `apps-native/games/ludo/test/net/ludo_test_support.dart` | test transport key requires `/api/games/ludo/debug/` | MISSING. Main `:61` has `'/games/ludo/debug/'`. Required so a wrong path fails a test. |
| `scripts/games/cli-build.ts` | `GAME_ENV_DART_DEFINES` + `gameDartDefines()` (forwards `LUDO_API_BASE_URL`, `REVENUECAT_API_KEY`, `LUDO_ADMOB_COIN_AD_UNIT_ID`, `LUDO_ADMOB_DIAMOND_AD_UNIT_ID` only when set, only for `ludo`) and an optional 5th `env` param on `runAndroidBuild` | MISSING. Main `cli-build.ts:60-71,92-101` passes only `GAME_ENVIRONMENT` and `APP_VERSION`; `git grep "gameDartDefines" main -- scripts` -> no output. The four names are all read with `String.fromEnvironment` on main: `ludo_online_client.dart:32`, `ludo_purchases_gateway.dart:33`, `ludo_ads_config.dart:25-26`. |
| `scripts/games/cli-device.ts` | import + `...gameDartDefines(game)` in `runGame` | MISSING (main `cli-device.ts:115-117` same two defines only). |
| `scripts/games/cli.test.ts` | new test "ludo builds forward only the build-time settings that are set" | MISSING. Existing main tests call `runAndroidBuild(flutterGames()[0], ...)`; the new optional param does not change them (`flutterGames()[0]` is `merge_relay`, registry-games.ts:15). |
| `docs-internal/gaming/handoffs/ludo.md` (+2), `ludo-flutter-plan.md` (+9), `ludo-release-checklist.md` (29/29) | "Update 2026-10-16" banners and rewritten section 0 items 1-3, section 6 curl check | MISSING on main, auto-merges. |

Note: the doc banners say "fixed on branch `feat/ludo-firebase-setup`". After the cherry-pick, edit "on branch `feat/ludo-firebase-setup`" to "on main" (3 spots: handoff, plan, and `.agents/resources/2026-10-16/publishing-audit/README.md` line 29 which still calls the branch unmerged).

## Real conflicts if the branch were merged (do not do this)

`git merge-tree --write-tree --name-only main feat/ludo-firebase-setup`:
```
CONFLICT (content): .agents/games/ludo-vortex/open-questions.md
CONFLICT (add/add): docs-internal/gaming/handoffs/ludo.md
CONFLICT (content): docs-internal/gaming/ludo-flutter-plan.md
CONFLICT (add/add): docs-internal/gaming/ludo-release-checklist.md
Auto-merging: docs-internal/docs.json, scripts/games/cli-build.ts, cli-device.ts, cli.test.ts
```
Cause: c8d1270e and 7bf2491f are duplicates of main commits with different SHAs, so docs added by both sides collide; main also edited `open-questions.md` (Bun 1.4.3 note, commit `31e8ca51`) and the checklist (Bun 1.4.3 lines 70-90). Merge would also drag in nothing new from those two commits. Cherry-picking the two real commits avoids all of it.

## Offline v1.0 relevance

Scope per owner decision: Ludo Vortex offline v1.0 is the first release candidate (publishing-goal memory).

| Hunk | Offline v1.0? | Why |
| --- | --- | --- |
| google-services plugin (settings + app gradle) | Partly | Not needed to play (the plugin is applied only if the gitignored json exists, so builds without it are unchanged). But `main.dart` activates the Crashlytics reporter only when `ensureLudoFirebaseInitialized()` succeeds (`main.dart` `_initFirebaseAndCrashReporting`), and open-questions (task 27) states release builds run the `NullCrashReporter` until the plugin exists. So it matters if v1.0 should ship with crash reporting; otherwise online only. Side effect: the main checkout already has `google-services.json`, so after the pick a local build WILL engage the plugin (needs a build check, see steps). |
| firestore.rules / firebase.json | Online only | Firestore is the realtime mirror for online matches; local modes never touch it. |
| `/api` prefix in `gameEndpoint` | Online only | Only affects `games/ludo/<env>/...` server calls (online matches, economy, store). |
| dart-define forwarding | Likely relevant | If v1.0 ships rewarded ads, `LUDO_ADMOB_*` unit ids must reach release builds, and `games:build` is the documented build command; today they are silently dropped (ads fall back to sample/none per `build.gradle.kts` AdMob comment). `LUDO_API_BASE_URL` / `REVENUECAT_API_KEY` are online/store only. |
| Docs | Neutral | Corrects the release checklist so it no longer says Firebase/URL are blockers. |

## Security and correctness concerns (firestore.rules, e444c679)

1. Over-broad read. `allow read: if request.auth != null && environment in [...]` lets ANY signed-in user, including anonymous guests (Anonymous provider is required by checklist line ~97), read any match doc if they know the id. The doc embeds each seat's Firebase UID (`players[].subject`); the rules file itself documents this "Known limit". Tighten before deploying: have the server publish a flat `playerSubjects` array and check `request.auth.uid in resource.data.playerSubjects`. Match ids are unguessable, which is the only current protection. Writes are `if false` and the catch-all is deny, both correct (Admin SDK bypasses rules).
2. Path bug in the rule and in the existing code (found during this audit, not run against live Firestore). Firestore documents have an EVEN number of path segments. The server writes `collection("games/ludo/<env>/matches").doc(id)` (`packages/api/src/games/ludo/firestore-match-view-publisher.ts:39-41,69-70`) and the client reads the same (`apps-native/games/ludo/lib/src/net/ludo_match_state_source.dart:161-163`). `games/ludo/<env>/matches` has 4 segments, which is a document path, and the Admin and client SDKs reject it as a collection path ("must point to a collection ... odd number of components"). The rule `match /games/ludo/{environment}/matches/{matchId}` has 5 segments, so it can never match a real document. Effects: rules as written are inert (everything falls to deny, so no data exposure), and the Firestore realtime path likely fails and falls back to HTTP polling (the client already has that fallback). Unit tests use a fake client (`firestore-match-view-publisher.test.ts`), so they cannot see it. Fix path in server, client, docs and rules together before deploying rules, for example `games/ludo/envs/{environment}/matches/{matchId}` (even count) or a single top-level `ludoMatches_{environment}` collection. This is online only and not a v1.0 offline blocker.
3. Nothing is deployed: commit message says "Rules are not deployed yet". Do not run `firebase deploy` from the cherry-picked `firebase.json` until item 1 and 2 are settled. The shared project `w3dev-games` also hosts other games; the catch-all deny is correct for them.
4. The pick adds `google-services` plugin version 4.4.4 with AGP 9.1.0 and Kotlin 2.4.0. Compatibility was not built here. Verify with a debug build (step 4).

## Worktree 2.8 GB: safe to remove after the cherry-picks

- `du -sh .claude/worktrees/ludo-firebase-setup` -> 2.8G; `apps-native/games/ludo/build` alone is 2.1G (regenerable Flutter build output). Rest is generated `.dart_tool`, `.gradle`, Generated* files.
- Tracked changes: none. Non-ignored untracked files: 0. Stashes: none.
- Only valuable ignored file: `apps-native/games/ludo/android/app/google-services.json` (3214 bytes). Same SHA-256 prefix `871a8ed774096093b5dd` as the copy in the main checkout at `apps-native/games/ludo/android/app/google-services.json` (contents not printed). The main checkout also has `android/app/debug/google-services.json`. No `.env`, keystores, `key.properties` or service-account files found (name search over ignored files; only hits were Firebase Auth build class names under `build/`).
- Unique work: only the 4 local commits (branch not on origin). After the two cherry-picks, no unique work remains. If you want a safety net anyway, keep the SHAs `e444c679`, `41948e67`, `7bf2491f`, `c8d1270e` (reflog holds them ~90 days), or push a backup ref first.

## Exact steps (none were run)

1. Create a branch from main in the primary checkout (e.g. `git switch -c fix/ludo-firebase-gradle-and-api-prefix main`), working tree currently has only untracked goldens/worktree folders, so no stash is needed.
2. `git cherry-pick e444c679 41948e67`. Simulation shows no conflicts. If a doc conflict appears anyway, keep main's Bun 1.4.3 lines.
3. Edit the doc banners to say "fixed on main" instead of "on branch feat/ludo-firebase-setup" (handoffs/ludo.md, ludo-flutter-plan.md, `.agents/resources/2026-10-16/publishing-audit/README.md:29`), and update the task-28 notes in `.agents/games/ludo-vortex/open-questions.md`. Add a line that the firestore path (finding 2) is open.
4. Verify: `bun test scripts/games/cli.test.ts` (or `bun run games:test` equivalent), `cd apps-native/games && flutter test ludo` for net tests, `bun run games:analyze -- --app ludo`, then `bun run games:build -- --app ludo --platform android --mode debug --environment debug` once WITH and once WITHOUT `android/app/google-services.json` to prove both paths build with AGP 9.1.0 + google-services 4.4.4. Run `bun run check`.
5. Open a PR (owner pushes; per memory, pushing to origin happens only when the owner says so).
6. Open follow-up tasks: (a) fix the Firestore path parity (server, client, rules) and add `playerSubjects`, then deploy rules; (b) decide whether v1.0 ships with Crashlytics and the Crashlytics Gradle plugin; (c) live-test the `/api` prefix against a deployed API.
7. After the PR is merged (or the picks are committed locally), remove the worktree and branch:
   `git worktree remove .claude/worktrees/ludo-firebase-setup` (clean tree, so no `--force` needed; if git refuses because of ignored build output, `--force` is acceptable here because nothing unique is lost), then `git branch -D feat/ludo-firebase-setup` (-D needed; branch is not merged by SHA), then `git worktree prune`.
