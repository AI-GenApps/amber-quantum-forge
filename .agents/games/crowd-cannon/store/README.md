# Glimmerhorn store pack (milestone R3)

Everything needed to fill in the store listings for Glimmerhorn (`com.zyberstudio.games.glimmerhorn`, publisher **ZyberStudio**, free, no ads, no in-app
purchases, iPhone only). Stores: Google Play, App Store, CrazyGames, itch.io, YouTube Playables. **Playgama is ON HOLD** (synthesised SFX, see
`../release-portals.md`), so it has no assets or copy.

## What is here

| What | Where |
|---|---|
| All store copy with character counts (App Store, Google Play, CrazyGames, itch.io incl. AI disclosure, YouTube Playables), URLs | [`listing.md`](listing.md) |
| Play Data safety, Apple App Privacy, age ratings (Apple and IARC), target audience, export compliance, step by step | [`compliance.md`](compliance.md) |
| Screenshots from real gameplay, opaque PNG (no alpha), verified sizes | [`screenshots/`](screenshots) |
| CrazyGames gameplay video, 1920x1080 H.264, 19 s, no audio | [`video/crazygames-gameplay-1080p.mp4`](video/crazygames-gameplay-1080p.mp4) |
| Script that makes the screenshots (rerunnable) | [`capture-screenshots.ts`](capture-screenshots.ts) |
| Script that records the video (rerunnable, needs ffmpeg) | [`capture-video.ts`](capture-video.ts) |

### Screenshots

| Folder | Size | Count | Used for |
|---|---|---:|---|
| `screenshots/appstore-6.9/` | 1320x2868 | 8 | App Store iPhone 6.9" (required) |
| `screenshots/appstore-6.5/` | 1284x2778 | 8 | App Store iPhone 6.5" |
| `screenshots/google-play-phone/` | 1080x1920 | 8 | Google Play phone |
| `screenshots/crazygames/` | 1920x1080 | 4 | CrazyGames (gameplay) |
| `screenshots/itch/` | 1280x720 | 5 | itch.io |

Phone order: 01 glim stream through x2 gates, 02 champion (Kiln Golem), 03 Murk barrier, 04 victory with three stars, 05 Lantern Isle, 06 daily challenge,
07 campaign map, 08 home. Desktop: the first four, plus the campaign map for itch.io. Every file was taken from the dev build with the e2e helpers (a seeded
mid-game profile, the scripted player, `__cc.advance` to reach a moment), flattened onto the page colour with the alpha channel removed. Nothing was
composited or edited.

To redo them: `bun .agents/games/crowd-cannon/store/capture-screenshots.ts [target ...]` from the repository root (targets: `appstore-6.9`, `appstore-6.5`,
`google-play-phone`, `crazygames`, `itch`). It starts the Vite dev server itself when nothing answers on port 4036.

## Key art (Codex, gpt-6.2-sol)

In `art/`, delivered 2026-12-16 by a Codex subagent; prompts and post-processing in `art/PROVENANCE.md`. All opaque RGB PNGs, exact sizes verified.

| File | Used for | Done |
|---|---|---|
| `feature-graphic-1024x500.png` | Google Play feature graphic | `art/` ✅ |
| `play-hi-res-icon-512x512.png` | Google Play hi-res icon | `art/` ✅ |
| `crazygames-landscape-1920x1080.png` | CrazyGames landscape cover | `art/` ✅ |
| `crazygames-portrait-800x1200.png` | CrazyGames portrait cover | `art/` ✅ |
| `crazygames-square-800x800.png` | CrazyGames square cover | `art/` ✅ |
| `itch-cover-630x500.png` | itch.io cover | `art/` ✅ |
| `youtube-playables-cover-1920x1080.png` | YouTube Playables cover | `art/` ✅ |
| `youtube-playables-icon-512x512.png` | YouTube Playables icon | `art/` ✅ |

The App Store icon (1024x1024) already ships in the app (`apps-games/crowd-cannon/resources/icon.png`).

## Notes for the owner

- On a desktop-sized window (aspect ratio 1.2 or wider) the game now shows the arena framed in the middle at full height, the HUD in two panels beside it
  (level, hearts, Spire and pause on the left; crowd, swap and champion on the right) and the world's backdrop carried on behind. The CrazyGames and itch.io
  screenshots and the video were re-captured with this layout (issue #67). The phone sets are unchanged: the portrait layout is byte-identical, and only the
  real-time gameplay scenes differ from run to run, so they were not re-committed. See `../decisions-log.md` (D-L1 to D-L9).
- The leaderboard is not on the daily screen in the dev build (it has no online config), so the daily screenshot shows the offline view and the history list.
- Open questions are listed at the end of `listing.md` and `compliance.md` (support mailbox, name suffix, Play category, trademark search).
