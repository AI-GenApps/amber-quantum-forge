# Glimmerhorn: web portal packages (milestone R2)

Upload-ready ZIPs of the offline game for four portals: **Playgama**, **CrazyGames**, **itch.io** and **YouTube Playables**.
Nothing here uploads or deploys anything. Every decision of the milestone is recorded below.

> **Status (owner decision, milestone R3): Playgama is ON HOLD.** The game's sound effects are synthesised in code and Playgama UX rule 3.3.2 rejects
> that (see "BLOCKING for Playgama" below). The Playgama build, adapter and ZIP stay in the repository and keep working, but nothing is submitted and
> **no Playgama listing assets or store copy are made** (`store/` has none). The live portals are CrazyGames, itch.io and YouTube Playables; the
> store listing pack for them is `.agents/games/crowd-cannon/store/`. Revisit Playgama only after real SFX files are licensed or recorded.

## Commands

```bash
# Build, validate and ZIP one portal (or all). Output is gitignored.
bun scripts/portals/package.ts build all          # or: playgama | crazygames | itch | youtube
# -> node_modules/.cache/portals/<portal>/glimmerhorn-<portal>.zip   (the unpacked site is in .../<portal>/site)

# Re-check a finished ZIP with the system unzip
bun scripts/portals/package.ts validate node_modules/.cache/portals/itch/glimmerhorn-itch.zip

# The same build, without the packager
cd apps-games/crowd-cannon && bunx vite build --mode portal-youtube --outDir /tmp/x

# Tests
cd apps-games/crowd-cannon && bunx vitest run src/portal                                   # adapters, SDK mocked
bun test scripts/portals/portals.test.ts                                                    # validator, build ignores env
cd apps-games/crowd-cannon && bunx playwright test -c src/portal/e2e/playwright.config.ts   # each ZIP in an iframe
```

Wanted `package.json` entries (not added: the file belongs to the native-apps work). `knip.json` was changed here, see the last row:

| Where | Script | Command |
|---|---|---|
| root | `games:portals` | `bun scripts/portals/package.ts` (use as `bun run games:portals build all`) |
| root | `games:portals:test` | `bun test scripts/portals/portals.test.ts` |
| `apps-games/crowd-cannon` | `e2e:portals` | `playwright test -c src/portal/e2e/playwright.config.ts` |
| `knip.json` | (done in this branch) | `scripts/portals/package.ts` is a root entry and `src/portal/e2e/*.ts` an entry of `apps-games/crowd-cannon`; `bun run knip:ci` passes. If the native-apps branch edits the same lines, keep both |

## Results (this build)

| Portal | Files | Unpacked | ZIP | Limits that apply (from the portal's docs) |
|---|---:|---:|---:|---|
| Playgama | 34 | 1,792,341 B (1.71 MiB) | 1,215,191 B (1.16 MiB) | 300 MB total, `index.html` at root, Latin names, no external resources, `playgama-bridge-config.json` next to `index.html` |
| CrazyGames | 33 | 1,791,758 B (1.71 MiB) | 1,214,800 B (1.16 MiB) | 1,500 files, 250 MB total, 50 MB initial download (20 MB for the mobile homepage), relative paths |
| itch.io | 33 | 1,788,239 B (1.71 MiB) | 1,213,474 B (1.16 MiB) | 1,000 files, 500 MB total, 200 MB per file, 240 characters per path, relative paths, no folder URLs |
| YouTube Playables | 33 | 1,791,642 B (1.71 MiB) | 1,214,748 B (1.16 MiB) | 8,000 files, under 250 MiB total, under 30 MiB initial (15 MiB advised), under 30 MiB per file (512 KiB advised), names `[A-Za-z0-9_.-]` |

The whole game is 1.7 MiB, so the initial download is far below every limit (the whole bundle is the worst case). The largest file is the game
script (485 KB, under YouTube's advised 512 KiB per file); the packager prints a warning for any file over that for YouTube. The default build is 38
files / 1,961,808 B (1.87 MiB) with the Firebase chunks; portal builds drop them (see D-3).

## What a portal build is

`vite build --mode portal-<name>` (`vite.config.ts` reads the mode; `vite/portal.ts` holds the changes). Any other mode is the default build,
untouched (Cloudflare site, native apps).

| Change | How | Why |
|---|---|---|
| Relative asset paths | `base: "./"` | portals serve from a CDN sub-path inside an iframe; CrazyGames and itch.io fail on absolute paths |
| No service worker | the offline plugin is not added, and the registration code is behind the build-time constant `PORTAL_BUILD`, so it is not in the bundle either | service workers misbehave on portal CDNs and in iframes |
| Offline, whatever the environment says | `envPrefix: "GLIMMERHORN_PORTAL_UNUSED_"` so no `VITE_*` value is exposed; `main.tsx` also hands the online client an empty config and a `fetch` that rejects; the packager strips `VITE_*` from the build's environment too | CI sets the backend and Firebase values for the Cloudflare deploy (PR #62); a portal must never call them |
| One adapter per ZIP | `import.meta.env.PORTAL` is a build-time constant, so the `switch` in `src/portal/index.ts` keeps only the chosen adapter; a ZIP holds only its own SDK code (checked by grep: no other portal's names appear) | each portal reviews its own SDK use only |
| The portal's SDK script | injected first in `<head>`, plain (no async/defer/module) | all three SDKs need to load before the game code |
| Firebase packages removed | `firebase/*` and `@capacitor-firebase/authentication` are aliased to an empty module | sign-in never runs offline; this keeps about 160 KB (minified) and the `apis.google.com` and reCAPTCHA strings out of the ZIP |
| No text selection | `body{user-select:none; -webkit-touch-callout:none}` injected | Playgama and CrazyGames mobile rules (no magnifier, no context menu on long press) |
| Playgama config | `playgama-bridge-config.json` (`{}`) emitted next to `index.html` | required by Playgama's automatic check |
| Escape works except on Playgama | `ESCAPE_ENABLED` (`src/portal/flag.ts`) is false only in the Playgama build: `keyAction` ignores Escape there and the controls list drops it. The Playgama adapter also swallows Escape at the window (capture phase), so the pause sheet's own Escape-to-close does nothing either | Playgama rule 1.5.2 says the Esc key must not do anything. YouTube wants Escape to close a dialog, and CrazyGames only advises against it, so every other build keeps Escape (pause, and close the pause sheet). P pauses everywhere |
| Pause sheet button is "Leave level" | `GameScreen.tsx`, in every build | YouTube rejects an in-game "Quit" button; the button returns to the map or home and does not close the game |
| No keyboard rows on touch-only devices | `controlRows(touchOnly)` in `copy/text.ts`; `isTouchOnly()` reads `(hover: none) and (pointer: coarse)`; every build | Playgama mobile rules forbid keyboard hints on mobile |
| `@capacitor/app` stubbed | `vite/capacitor-app.ts` | its web plugin chunk reads `navigator.language`; YouTube Playables rejects that. The validator now fails a YouTube ZIP that contains the string |

## How the game talks to a portal

`src/portal/` (self-contained; nothing imported from the unmerged PRs):

| File | Role |
|---|---|
| `types.ts` | the `Portal` interface: `lifecycle`, `storage`, `init`, `loading`, `ready`, `battle(phase, info)`, `attachAudio`, `dispose` |
| `index.ts` | `createPortal()` (build-time switch), `OFFLINE_CONFIG`, `offlineFetch` |
| `playgama.ts`, `crazygames.ts`, `youtube.ts`, `itch.ts`, `inert.ts` | one adapter per portal. A missing SDK (script blocked) gives the quiet `inert` portal: the game plays as a plain page |
| `bundle.ts` | one-slot key-value store over a portal's cloud save, with the plain codec (Playgama, CrazyGames) and the Playables envelope codec (YouTube) |
| `lifecycle.ts`, `frames.ts` | portal-driven pause/resume; the frame loop is held while the portal has the game paused |
| `audio.ts` | the portal's mute switch wins over the player's sound and music settings |
| `transitions.ts` | turns battle phases into deduplicated start / pause / resume / complete / fail / abandon |
| `flag.ts`, `env.d.ts` | `PORTAL_BUILD`, the `import.meta.env.PORTAL` type |

Game hooks, all no-ops in the default build: `main.tsx` (create the portal, swap lifecycle / storage / online config / frame scheduler, attach
audio), `App.tsx` (`loading()` and `init()` before the save loads; `ready()` after the first screen renders), `useBattle.ts` (battle phase to the
portal, and `left` when the screen closes), `AppContext.tsx` (the `portal` field), `input.ts` and `copy/text.ts` (Escape).

### Event order per portal (asserted in the Playwright run)

| Portal | Order |
|---|---|
| Playgama | `initialize`, save read (`storage.get`), `game_ready`, then per battle `level_started {world:"campaign", level:"N"}`, `level_paused`, `level_resumed`, `level_completed` or `level_failed`. The daily and practice runs send the message without a level. `in_game_loading_*` is not sent (the game has no in-game loading) |
| CrazyGames | `init`, `loadingStart`, `loadingStop`, then `gameplayStart` when a battle runs, `gameplayStop` on pause / result / leaving, `gameplayStart` again on resume; never twice in a row |
| YouTube Playables | `firstFrameReady` (loading screen), `loadData`, `gameReady` (only after the cloud save loaded), `saveData` after progress and on pause. No gameplay events exist in the SDK |
| itch.io | none (no SDK) |

Pause and audio: Playgama `pause_state_changed` plus the game visibility state, and `audio_state_changed` / `isAudioEnabled`; CrazyGames
`settings.muteAudio` plus `addSettingsChangeListener` (page visibility pauses, as the platform handles focus); YouTube only `onPause` / `onResume`
(the Page Visibility API is not used, a Playables rule) and `isAudioEnabled` / `onAudioEnabledChange`. A paused portal stops the frame loop, and the
battle shows its Paused sheet (the player taps Resume). No portal ad API is called anywhere.

Saves: Playgama `bridge.storage` under the pilot games' key `save_v1` (one JSON bundle, 1 MiB cap); CrazyGames the Data module (key
`glimmerhorn-save`, 1 MiB cap); YouTube `saveData` / `loadData` in the shared `web-games-playables` envelope with `gameId: "crowd-cannon"` (3 MiB cap);
itch.io the device storage. If a portal's slot cannot be read, the game plays from the fallback for the session and never writes over the
slot. The fallback is the device storage, or memory when `localStorage` is blocked (YouTube: memory only, because Playables forbids any other save).

## Decisions

| # | Decision | Rationale |
|---|---|---|
| D-1 | Mode name `portal-<id>`; the bare ids `playgama` and `youtube` (the modes PR #53 and PR #40 use) are accepted too | the shared packagers can drive this build once Glimmerhorn is added to their game lists |
| D-2 | The portal is a build-time constant (`import.meta.env.PORTAL` through `define`), selected with static imports that tree-shake, not dynamic imports | `main.tsx` stays synchronous; verified that each ZIP holds one SDK adapter only |
| D-3 | Firebase and `@capacitor-firebase/authentication` aliased to an empty module in portal builds | offline by owner decision; keeps the ZIP small and free of Google auth strings a reviewer might flag |
| D-4 | The Playgama, CrazyGames and Playables SDKs are used through their own globals, loaded by script tag from the portals' URLs (no npm package) | what the docs say to do; same as the pilot games in PR #53 and PR #40 |
| D-5 | Playgama Bridge is loaded from `bridge.playgama.com/v2/stable` (a CDN script), like PR #53 | the portal's own tooling accepts it; the docs also offer `@playgama/bridge` with `playgamaBridge({ mode: 'local' })` for a self-contained build if QA objects to the remote script (open question 3) |
| D-6 | The game waits at most 4 s for CrazyGames' `init()` before it starts; the SDK setup is not abandoned after that | on any domain but CrazyGames' `init()` waits 7 s before giving up, so a misplaced ZIP must not stall. When a real `init()` resolves later, the mute is applied, the settings listener attached, queued events are sent and the save moves to the Data module (writes made on the device meanwhile are replayed into it). The progress already in the Data module is not read into the running session, only into the next one |
| D-7 | The CrazyGames, Playgama and Playables save adapters are copies of the shared designs, written in `src/portal/` | PR #53 and PR #40 are unmerged and both edit the audio manager in `web-kit`; see "After #53 and #40 merge" |
| D-8 | The mute switch is applied by wrapping `audio.syncSettings` (the portal state ANDed with the player's settings) | no change to `web-kit` and no conflict with the two PRs' audio edits |
| D-9 | Pause: only portal-driven pauses use the portal lifecycle on Playgama and YouTube; CrazyGames and itch.io use the page lifecycle | CrazyGames says the platform handles focus; itch.io has no SDK |
| D-10 | The Paused sheet stays up after a portal resume (the player taps Resume) | same behaviour as the existing tab-switch pause |
| D-11 | A level result is sent when the result sheet appears (0.7 s after the end) | the existing result flow; no new timing |
| D-12 | No outbound links exist in the game, so none had to be hidden. The Playwright run checks the DOM for off-origin `a[href]` and spies on `window.open` | owner decision; the credits and settings have no links. The Account card only shows when online is configured, which a portal never is |
| D-14 | Playgama also pauses and mutes on the page's own `visibilitychange`, next to the Bridge visibility event | Playgama rule 3.3.5: sound must stop when the tab is hidden |
| D-15 | CrazyGames: a pause caused by the page going to the background does not send `gameplayStop`; if the player is still in the pause sheet when the page comes back, it is sent then | the player did not pause; CrazyGames asks for `gameplayStop` on the player's own pause |
| D-16 | The validator rejects any path segment starting with `.`, `*.pem`, `*.key` and `.env*` | nothing hidden or secret may end up in an upload |
| D-13 | Evidence screenshots under `.agents/resources/2026-12-16/crowd-cannon/portals/` | repo convention |

## Sources (read 2026-12-16)

Playgama
- Bridge SDK getting started and setup (script tag, config file): https://wiki.playgama.com/playgama/bridge-sdk/getting-started.md and https://wiki.playgama.com/playgama/bridge-sdk/setup.md
- Required steps (init, `game_ready`, storage only, pause and audio, hide unsupported features): https://wiki.playgama.com/playgama/bridge-sdk/api.md
- Platform module (messages `game_ready`, `level_started`, `level_paused`, `level_resumed`, `level_completed`, `level_failed`; `audio_state_changed`; `pause_state_changed`; `isExternalLinksAllowed`): https://wiki.playgama.com/playgama/bridge-sdk/api/platform.md
- Technical requirements (300 MB, `index.html` at the root, Latin names, no external resources, no Esc, mobile rules): https://wiki.playgama.com/playgama/game-requirements/technical-requirements.md
- Submitting a game: https://wiki.playgama.com/playgama/submitting-a-game.md

CrazyGames (HTML5 SDK v3)
- Intro (script `https://sdk.crazygames.com/crazygames-sdk-v3.js`, `await SDK.init()`, environments `local`, `crazygames`, `disabled`, 7 s wait): https://docs.crazygames.com/sdk/intro/
- Game module (`loadingStart/Stop`, `gameplayStart/Stop`, `settings.muteAudio`, settings listeners): https://docs.crazygames.com/sdk/game/
- Data module (1 MB, `getItem/setItem`, Progress Save toggle): https://docs.crazygames.com/sdk/data/
- Technical requirements (250 MB, 1,500 files, 50 MB / 20 MB initial, relative paths): https://docs.crazygames.com/requirements/technical/
- Gameplay requirements (no cross-promotion, store links never in game, no custom fullscreen button, English required): https://docs.crazygames.com/requirements/gameplay/
- Covers: https://docs.crazygames.com/requirements/game-covers/

itch.io
- HTML5 uploads (ZIP with `index.html`, 1,000 files, 500 MB, 200 MB per file, 240-character paths, relative paths, embed options): https://itch.io/docs/creators/html5
- Quality guidelines (cover, screenshots, tags, AI disclosure): https://itch.io/docs/creators/quality-guidelines

YouTube Playables
- SDK reference (`firstFrameReady`, `gameReady`, `saveData` 3 MiB, `loadData`, `isAudioEnabled`, `onAudioEnabledChange`, `onPause`, `onResume`): https://developers.google.com/youtube/gaming/playables/reference/sdk
- Getting started (script `https://www.youtube.com/game_api/v1`, `index.html` in the root, SDK first): https://developers.google.com/youtube/gaming/playables/reference/getting_started
- Integration requirements (ready order, pause and resume, audio, cloud save, no Page Visibility API): https://developers.google.com/youtube/gaming/playables/certification/requirements_integration
- Stability requirements (250 MiB, 30 MiB initial and per file, 8,000 files, names, 512 MB heap): https://developers.google.com/youtube/gaming/playables/certification/requirements_stability
- Design requirements (no external links, no orientation lock, no exit button, no branding in thumbnails): https://developers.google.com/youtube/gaming/playables/certification/requirements_design

In the repo: PR #53 (`origin/feat/playgama-bridge`, commit b6cecb69) and PR #40 (`origin/feat/youtube-playables`, commit 9dbe0ca0), read only.

## After #53 and #40 merge

Both PRs add a shared kit module (`@web-games/kit` `playgama/*` and `playables/*`) and their own packagers (`scripts/games/playgama.ts`,
`scripts/games/playables.ts`).

- Playgama: `src/portal/playgama.ts` has the same shape as the kit's runtime (bridge detection, `save_v1` bundle, pause and audio events,
  `game_ready` through `sendMessage`). To switch: delete `playgama.ts` and the Playgama parts of `bundle.ts`, import `createPlaygamaRuntime` from
  `@web-games/kit`, and add the level messages and the Escape change on top (the kit runtime has no level messages). The save key is the same, so
  existing saves carry over.
- YouTube: the envelope in `bundle.ts` (`format: "web-games-playables"`, `version: 1`, `gameId`) is the kit's, so saves written now are read by the
  kit's storage later. Switch `youtube.ts` to `createPlayablesRuntime`.
- Packagers: add `crowd-cannon` to `PLAYGAMA_GAMES` and `PLAYABLE_GAMES`. Their Vite helpers (`playgamaViteConfig`, `playablesViteConfig`) use the
  same mode names, base and `envPrefix` trick, and this config accepts `--mode playgama` and `--mode youtube`. Their output folders
  (`node_modules/.cache/playgama/<game>`, `.../youtube-playables/<game>`) differ from this tool's `node_modules/.cache/portals/<portal>`. Pick one
  location when merging. The validators check the same things as `scripts/portals/validate.ts` (root `index.html`, relative references, SDK order,
  names, sizes), which stays the only one that covers all four portals.

## Submission forms: what the owner supplies

Nothing below was filled in or sent.

| | Playgama | CrazyGames | itch.io | YouTube Playables |
|---|---|---|---|---|
| Account | developer.playgama.com ("Add Game", test with the QA tool, then submit) | CrazyGames Developer Portal account | itch.io account, a new project of kind "HTML" | Access to the Playables Developer Portal; certification runs with a Playables partner manager (not available to everyone: open question 4) |
| File | `glimmerhorn-playgama.zip` | `glimmerhorn-crazygames.zip` | `glimmerhorn-itch.zip`, "This file will be played in the browser" | `glimmerhorn-youtube.zip` |
| Title | "Glimmerhorn" (2 to 4 words) | Glimmerhorn | Glimmerhorn | Glimmerhorn; no branding or logos in title, description or thumbnails |
| Text | Description (idea, genre, what is unique) and "How to play" (rules, controls, goal); both required | Description and controls | Short description, description, tags, genre, classification | Title, description, genre, developer and publisher, thumbnails in several aspect ratios |
| Images | optional (covers, icons, screenshots); the docs give no pixel sizes, the form shows them | landscape cover 1920x1080 (16:9), portrait 800x1200 (2:3), square 800x800 (1:1); preview video 15 to 20 s, 1080p landscape and portrait, no sound, 50 MB at most | cover, 630x500 recommended (itch.io's upload screen states the sizes), screenshots recommended; GIF allowed | thumbnails in several aspect ratios (the portal states them); no text or logos in them |
| Settings | mobile orientation, devices and browsers, features (leave leaderboards, payments, multiplayer off), languages: English, engine "custom (Preact + PixiJS)", partner distribution yes or no | orientation (portrait is accepted; the game also plays landscape), mobile support, "Progress Save: yes, using the Data Module" | embed in page with a viewport of 960x640 or "click to launch in fullscreen", tick "Mobile friendly", fullscreen button on, scrollbars off | none known |
| Other | the game must be playable without sign-in (it is) | Basic Launch first: no ads are allowed or needed | **AI disclosure**: the art was generated (Codex, per `assets-index.md`); tick generative AI for game assets. The sounds are synthesised in code | content rating questionnaire |

Art that exists: `apps-games/crowd-cannon/src/art/files/key-art.webp` (1600x1000, no text) and the 1024x1024 icon in `apps-games/crowd-cannon/resources/icon.png`.
The CrazyGames and itch.io covers and the video need new crops or renders (the key art is 16:10, so it needs a 16:9 and a 2:3 version).

### itch.io page settings

| Setting | Value | Why |
|---|---|---|
| Kind of project | HTML | |
| Upload | `glimmerhorn-itch.zip` ("This file will be played in the browser") | `index.html` at the root of the ZIP, relative paths |
| Embed options | "Click to launch in fullscreen" or "Embed in page" at 960x640 with the fullscreen button | the game fills any size; the layout is responsive |
| Mobile friendly | on | the game plays by touch |
| Scrollbars | off | the page never scrolls |
| Click to play | on (default) | the browser needs a tap for sound |

## Checks and findings

- 46 unit tests for the adapters, helpers and the portal selection (vitest, SDK mocked); 14 tests for the validator and for the build ignoring
  `VITE_*` (bun). The Playwright run builds the real ZIPs with a backend URL and a Firebase key set in the environment, unpacks them, serves them
  from a CDN-like origin under `/games/glimmerhorn/<portal>/` inside an iframe on another origin, and checks: the game reaches the first screen,
  a level is played to its result (pause with P, resume, Escape: pauses and closes the sheet, except on Playgama where it does nothing; "Leave level" is on the sheet), the event order above, **no request to anything but the page, the
  CDN and the portal's SDK URL**, no off-origin link and no `window.open`, no service worker, `user-select: none`, and the same game start and play
  with `localStorage` blocked (sandboxed iframe).
- The portal SDKs are mocked with scripts that log every call; the real SDKs were not loaded (the ZIPs were never uploaded). The real scripts
  decide things the mocks cannot: see the open questions.

## BLOCKING for Playgama: synthesised sound effects (Playgama is on hold, see the status note at the top)

The game's sound effects are generated in code (the `synthFetch` path in the audio setup: Web Audio oscillators, no sound files). **Playgama UX rule
3.3.2 rejects this**, so the Playgama submission is expected to fail review as it stands. The owner decides: record or license real SFX files and
ship them in the Playgama ZIP (and ideally every build), or skip Playgama. Nothing in this branch changes the audio; the other three portals do
not have this rule as far as their documents say.

## Open questions

1. **Playgama gameplay messages.** The docs list `level_started` and the other level messages with optional `world` and `level`, but show no code for the
   second argument. The game passes `{ world: "campaign", level: "N" }` as a second argument; if the Bridge expects another shape the extra data is
   dropped and the message still goes through. Confirm with the QA tool.
2. **CrazyGames "land in gameplay immediately".** Full launch asks for gameplay on the first screen or one click. Glimmerhorn opens on a first-run
   intro (3 screens) and then home, map and briefing. Options: a portal build that opens level 1 directly. Not done: it changes the flow. Basic Launch
   does not ask for it.
3. **Playgama "load no external resources".** The Bridge script comes from `bridge.playgama.com`, as in PR #53. If Playgama QA rejects it, switch to the
   npm package and its Vite plugin in `local` mode (see D-5).
4. **YouTube Playables access.** Certification needs a partner manager; the docs do not say how a developer gets in. "No exit or quit button" applies:
   the Paused sheet's button is now **Leave level** (it returns to the map or home and does not close the game). YouTube also asks that the game continue after a window resize (the arena resizes with its host) and the 5 s load target (the
   production build loads 1.7 MiB).
5. **Keyboard hints on mobile.** Done: the How to play controls list hides the key rows on `(hover: none) and (pointer: coarse)` devices in every
   build. The Playgama `device.type` is not read; a desktop browser with a touch screen still shows the keys.
6. **Gameplay stop on a pause the player did not choose.** Done (D-15): a pause from page visibility or lifecycle sends no `gameplayStop`.
7. **Cloud save on CrazyGames.** The "Progress Save" toggle must be on in the submission, or the Data module throws and the game falls back to the
   device storage (that fallback works and is tested).
8. **Language.** All text is English. Playgama and YouTube both read the platform language; the game has no translations (English is required by
   CrazyGames).
9. **Real SDK check.** Run each ZIP through the portal's own tester once (Playgama QA Tool, CrazyGames local `?useLocalSdk=true`, YouTube
   Playables test suite). This milestone proves the integration against mocks only.
