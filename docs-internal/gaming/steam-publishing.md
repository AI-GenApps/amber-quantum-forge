---
title: Steam desktop packaging and publishing
description: Shared Electron + Steamworks desktop wrapper, SteamPipe VDF generator, and game eligibility guide for Steam releases.
---

This guide documents how to package and publish the repository's web games (`apps-games/*`) to Steam using the shared Electron + Steamworks desktop wrapper (`bun run games:steam`).

## Game eligibility overview

All 14 Vite web games in `apps-games/*` are supported by the shared desktop wrapper.

| Tier | Games | Notes |
| --- | --- | --- |
| **Tier 1 (Best Steam fit)** | `city-drive` (Street Royale), `the-last-window`, `lost-parcel-desk`, `cloud-observatory`, `floodplain-dispatch`, `lantern-loops`, `dress-rehearsal` | Offline-first, no third-party ads or mobile IAP, keyboard support already implemented, strong PC indie genres. |
| **Tier 2 (Standalone or bundle)** | `chess`, `solitaire`, `tide-tiles`, `hex-hive`, `drop-fuse`, `merge-trails`, `element-forge` | Eligible via the same wrapper as offline games. Online accounts need a Steam-ticket auth path first (see "v1 scope: offline only"); consider bundling the five merge games under a single Steam App ID. |
| **Tier 3 (Porting required)** | `apps-native/unity/ludo`, Flutter games (`ludo`, `merge_relay`, `pocket_biome`, `sixty_second_heist`, `meme_court`) | Require desktop targets (`windows`/`macos`/`linux`) and removal of Steam-disallowed mobile ads (`google_mobile_ads`) or external IAP (`purchases_flutter`). |
| **Tier 4 (Not eligible)** | `apps-native/games/snapquest` (Peeklings) | Relies on a mobile camera for real-world object scanning; unsuitable for desktop Steam without a redesign. |

## v1 scope: offline only

Steam desktop builds in v1 are **offline-only**. In the Electron wrapper, Firebase popup sign-in is denied by the window-open handler, `app://game` is not an authorized Firebase domain, and `VITE_API_BASE_URL` / `VITE_FIREBASE_*` are not passed to the staged build. As a result **sign-in, online leaderboards, and cloud saves via the game API are unavailable** until a Steam-ticket auth path (Steam session ticket exchanged for an API JWT) is built. `stage` prints a warning to this effect. Games with online-only features should hide them when `isSteamDesktop()` is true.

## Prerequisites

1. A **Steamworks Partner** account and a Steam Direct **App ID** (use `480` Spacewar for local `stage` and `preview` testing only; `package` and `vdf` refuse it).
2. **Bun 1.4.3+** and **Node.js 24** installed locally.
3. **SteamCMD** (`steamcmd`) installed for uploading builds via SteamPipe.

## Commands

Run all commands from the repository root:

```sh
# List all 14 Steam-eligible web games and their tier
bun run games:steam list

# Build a game and stage the Electron + Steamworks wrapper + SteamPipe VDFs under build/steam/<slug>/
bun run games:steam stage city-drive --app-id 480

# Stage and launch the game in Electron locally for desktop QA
bun run games:steam preview the-last-window --app-id 480

# Stage, install the pinned Electron toolchain (bun install in build/steam/<slug>/app), and package via electron-builder.
# --app-id is required for package and vdf and must be your real Steam App ID (not 480).
bun run games:steam package city-drive --app-id 2500000 --platform win --platform linux

# Regenerate SteamPipe VDF files only (use --dry-run to set preview=1)
bun run games:steam vdf city-drive --app-id 2500000 --branch beta --desc "RC1" --dry-run
```

Staged output lives under `build/steam/<slug>/` (gitignored):

- `app/` — Electron entrypoints (`main.cjs`, `preload.cjs`, `steam-bridge.cjs`, `desktop-guards.cjs`), a local-only `steam_appid.txt` (not packaged), `electron-builder.json`, and the built Vite `web/` assets served over the offline `app://game/` protocol.
- `steampipe/` — `app_build_<appId>.vdf` and per-platform `depot_build_<depotId>.vdf` scripts.
- `dist/` — Packaged desktop binaries produced by `electron-builder`.

## Using the Steam desktop bridge in games

`@web-games/kit` exports typed helpers from `apps-games/web-kit/src/steam.ts` that no-op in browsers and Capacitor builds and delegate to Electron IPC when running inside the Steam wrapper. The bridge (achievements, cloud files, overlay, fullscreen, quit) exists and is tested, but **no game calls it yet**: wiring achievements and cloud saves into each game is a follow-up. Example usage once a game opts in:

```ts
import {
  isSteamDesktop,
  quitDesktopApp,
  readSteamCloudFile,
  toggleDesktopFullscreen,
  unlockSteamAchievement,
  writeSteamCloudFile,
} from "@web-games/kit";

if (isSteamDesktop()) {
  await unlockSteamAchievement("first_delivery");
  await writeSteamCloudFile("profile.json", JSON.stringify({ day: 1 }));
  const raw = await readSteamCloudFile("profile.json");
}
```

Keyboard shortcuts handled by the desktop shell itself (the application menu is removed, so these are wired explicitly):
- **F11** or **Alt+Enter**: Toggle fullscreen.
- **Cmd+Q** (macOS) / **Ctrl+Q** (Windows, Linux): Quit. **Alt+F4** is handled by the operating system. Games can also call `quitDesktopApp()`.

When `steamworks.js` is not installed or the Steam client is closed, `steam-bridge.cjs` falls back to local file-backed storage under Electron's `userData/steam-fallback` directory so development and QA never crash.

## Uploading to Steam with SteamPipe

1. Package binaries for your target platforms (`win`, `mac`, `linux`).
2. Copy the unpacked platform folders into `build/steam/<slug>/dist/win`, `dist/mac`, and `dist/linux` (matching `ContentRoot` in the generated depot `.vdf` files).
3. Run SteamCMD with the generated app VDF:

```sh
steamcmd +login <steam_builder_account> +run_app_build "$(pwd)/build/steam/city-drive/steampipe/app_build_2500000.vdf" +quit
```

## Valve review checklist

- No third-party ad networks (e.g., AdMob) and no external IAP links.
- Store page published as **Coming Soon** for at least 2 weeks before release.
- Windowed and fullscreen modes tested at `1280x720` (and `1280x800` for Steam Deck).
- In-app **Quit** action reachable via keyboard and mouse.
- AI-generated content disclosure completed in Steamworks if applicable.
