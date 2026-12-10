---
epic: 25-web-chess
task: 05-audio-haptics-onboarding
status: in-progress
commit_scope: chess
depends_on: [04]
estimate: L
owner: agent
---

# CC0 audio, haptics, motion polish, onboarding and how-to-play

## Goal

Make the game feel finished: CC0 sound effects and one music loop with a record of every source and
licence, haptics on the key moments, motion polish (piece slides, check pulse, win and puzzle-solved
flourishes, chapter unlock celebration) that respects reduced motion, the two-board onboarding, and the
six how-to-play pages.

## Context / Decisions

Read first: `content-plan.md` sections 8 and 9, `product.md` (onboarding, accessibility), the kit
audio, haptics and motion modules (`apps-games/web-kit/src/{audio,haptics,motion}`) and the
`lantern-loops` `src/audio`, `src/feedback`, `src/motion`, `src/onboarding`, `src/howto` as references.
Key facts:

- Audio is CC0 only. Use Kenney packs (kenney.nl, CC0) or sources that explicitly state CC0. Never
  synthesize audio and call it CC0. Record per file: source URL, licence text or link, SHA-256, size.
- Effects (at least 14): `move`, `capture`, `check`, `castle`, `promote`, `select`, `illegal`,
  `button`, `win`, `lose`, `draw`, `puzzle-solved`, `puzzle-wrong`, `star`; optional `unlock`. One calm
  music loop. Budget: audio <= 1.5 MB total, each effect <= 60 KB, music <= 1 MB. Prefer mono MP3.
- A single feedback bus (`src/feedback/events.ts`) maps game events to sound, haptic and visual
  responses so screens never call audio or haptics directly.
- Haptics (kit helper, silent on web): light on select, medium on capture, double pulse on check,
  success on win and puzzle solved, warning on illegal drop.
- Onboarding: first launch only, welcome card then two guided boards ("Move a piece", "Give
  checkmate"), a Skip button always visible, replayable from Settings.
- Throwaway downloads go under `/Users/ashutosh/Dev/W3DevMobile/aqf-wt/scratch/chess/` and are deleted afterwards.

## Implementation Checklist

- [x] Download the candidate CC0 packs into scratch, pick files, trim and convert to mono MP3 (record tooling), copy into `apps-games/chess/public/audio/`, delete scratch.
- [x] `src/audio/sounds.ts`: sound ids, file paths, buses, volumes, music bus level; `src/audio/preload.ts` hooks into boot progress.
- [x] `src/feedback/events.ts` and `haptics.ts`: the event bus and the haptic mapping; wire game, puzzle, daily and unlock events (move kinds from the core: capture, check, castle, promotion, mate).
- [x] `src/motion/`: piece slide tween (120 to 220 ms), capture fade, check ring pulse, win and puzzle-solved flourishes, star count-up, chapter unlock celebration; every tween reads the kit motion setting and collapses to instant when reduced.
- [x] `src/onboarding/OnboardingScreen.tsx` with the two guided boards, highlighted targets, one short sentence per step, Skip; sets the save flag; Settings row to replay.
- [x] `src/howto/HowToScreen.tsx` with the six pages from `content-plan.md` section 9, each with a small static board diagram drawn with the same SVG board component (no new art).
- [x] Settings: sound, music, haptics volumes and toggles are connected to the kit settings and persisted.
- [x] Record every audio file in `.agents/games/chess/assets-index.md` (source URL, licence, SHA-256, size) and add `public/audio/LICENCES.md` listing them.
- [x] Tests as in Acceptance Criteria.

## Files Touched

- `apps-games/chess/public/audio/**` and `LICENCES.md`
- `apps-games/chess/src/{audio,feedback,motion,onboarding,howto}/**`, updates to screens that fire events
- `apps-games/chess/test/{audio,feedback,motion,onboarding,howto,licences}.test.tsx`
- `.agents/games/chess/assets-index.md` (audio table), `product.md` only if behaviour changed
- `.agents/resources/2026-12-10/web-games/chess/05/README.md` (source list, sizes)

## Acceptance Criteria

- [x] Audio: every sound id has a file on disk; each effect is at most 60 KB and the music at most 1 MB; total at most 1.5 MB; `LICENCES.md` and `assets-index.md` list a source URL, a CC0 licence and a SHA-256 for every file, and a test recomputes each hash from disk.
- [x] Feedback bus: each game event (move, capture, check, castle, promote, illegal, win, lose, draw, puzzle solved, puzzle wrong, star, unlock) triggers exactly the planned sound and haptic once; muted or disabled settings suppress them; no screen imports the audio or haptics modules directly (architecture test).
- [x] Motion: with reduced motion on (setting or system), every tween duration is 0 and no flourish runs; with it off the durations are within the stated ranges.
- [x] Onboarding: shows on first launch only, a scripted run through both boards completes and sets the flag, Skip works at every step, replay from Settings works, the guided board only accepts the target move.
- [x] How to play: six pages render, each reachable from Home and the pause sheet, each diagram renders a legal position; copy comes from `strings.ts`.
- [x] Settings changes for sound, music and haptics persist across a reload of the save.
- [x] No file exceeds 300 lines; no `any`; all verification commands below pass.

## Verification Commands

```
bun run --filter '@web-games/chess*' typecheck
bun run --filter '@web-games/chess*' test
bun run --filter '@web-games/chess' build
bunx biome check apps-games/chess apps-games/chess-core
```

## Out of Scope

Generated art (task 06), Capacitor platform projects (task 07), release budgets, store listing checks and the QA checklist (task 08), any listening test, any browser or device run.

## Commit message

`feat(chess): CC0 audio, haptics, motion, onboarding and how to play [25-web-chess/05]`
