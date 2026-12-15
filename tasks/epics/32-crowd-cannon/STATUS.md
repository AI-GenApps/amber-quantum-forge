# Epic 32 — Crowd cannon (original web game, working name Glimmerhorn)

Status: in progress (task 01 built, awaiting review)

## Purpose

Build an **original crowd-cannon game** as a full web game on the shared kit and the generic arcade online stack: offline v1 with 60
handcrafted levels in 4 worlds, cannon upgrades, 5 champions, coins, a light base-building meta and a daily challenge, plus optional online
(Firebase guest to Google or Apple, cloud save, daily leaderboard validated by replaying the input log). PixiJS renders the arena only; the
rules live in a deterministic headless core.

## Decisions (owner, 2026-12-16)

These are final. Do not reopen them.

| # | Decision |
|---|---|
| 1 | Rendering: PixiJS (WebGL) for the arena; Preact + kit UI for everything else; 60 fps on a mid phone with about 400 live units (pooled sprites, no per-frame allocation) |
| 2 | Scope: offline v1 (60 levels in 3 to 4 worlds, cannon upgrades, 4+ champions, coins, light base-building meta, daily challenge) PLUS online: optional Firebase guest to Google or Apple sign-in via `@web-games/arcade-online`, cloud save sync, daily-challenge leaderboard validated server-side by replay. Fully playable offline; online never blocks play. No ads, no IAP, no analytics |
| 3 | Name: M1 proposes three original names, picks the first, records all three in `decisions-log.md` and `open-questions.md` (Q1) for owner confirmation |
| 4 | Delivery: web only (no Capacitor projects), registered for the Cloudflare static deploy, one PR against `main`, never merged by the workflow |
| 5 | Graphics priority: 1) Codex subagent, 2) agy (Antigravity) subagent, 3) MCP image tools; a code-drawn fallback for every slot; never stock or downloaded images; no text, logos or watermarks in generated art |
| 6 | Never copy the name, characters, art, UI, level layouts, sounds or look of "Mob Control" (Voodoo) or any other existing game |

## Scope fence

Each task lists the files it owns in its own file. Shared wiring (`bun.lock`, `knip.json`, `tasks/STATUS.md`) belongs to task 01; the
scaffold already declares the full dependency set. Registry, CI and backend wiring belong to tasks 06 and 07. If a task needs an out-of-fence
change it stops and reports the file and the change.

Never touch another game, `apps-games/web-kit`, the main checkout, Vercel environment variables, remote databases (`db:push` or
`db:migrate` against any database), or deploys. Never `--no-verify`, never force-push.

## Rules that apply to every task

- Core purity: `apps-games/crowd-cannon-core/src` never mentions `window`, `document`, `pixi`, `Date.now`, `performance.now`, `Math.random`,
  `Math.sin`, `Math.cos` or `localStorage` (an architecture test scans for them); the sim is integer and Q8 fixed point only; time and
  randomness are injected or seeded.
- TypeScript strict, no `any`, keep files short (the pre-commit hook runs `check:max-lines`).
- Fonts OFL with `OFL.txt`; audio synthesised or CC0 with source and SHA-256 recorded; graphics never from stock or downloads.
- Evidence (screenshots, logs) under `.agents/resources/2026-12-16/crowd-cannon/<task>/`, committed, never in `/tmp`.
- The knowledge base `.agents/games/crowd-cannon/` is updated in the same commit as any decision or number change.
- Pre-existing failures: the baseline of checks on untouched `origin/main` is recorded in M0 of the workflow
  (`bun run web-games:test` fails on tide-tiles online tests on `main`); a failure in the baseline and unrelated to this game is not
  blocking. Anything new is.

## Tasks

| ID | Task | Owner | Status |
|---|---|---|---|
| 01 | Design, brand, knowledge base, epic docs, package scaffolds ([01](01-design.md)) | agent | [x] built |
| 02 | Headless deterministic core, levels, economy, contract ([02](02-core.md)) | agent | [ ] not started |
| 03 | PixiJS renderer and input ([03](03-renderer-and-input.md)) | agent | [ ] not started |
| 04 | App screens, meta, save ([04](04-app-screens-and-meta.md)) | agent | [ ] not started |
| 05 | Art and audio ([05](05-art-and-audio.md)) | agent | [ ] not started |
| 06 | Online: registry, backend, sign-in, cloud save, leaderboard ([06](06-online.md)) | agent | [ ] not started |
| 07 | Release: registry, Cloudflare deploy, legal, QA, PR ([07](07-release.md)) | agent | [ ] not started |
