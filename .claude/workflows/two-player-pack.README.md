# two-player-pack workflow (epic 30)

Builds the "Duo Arcade (working title)" two-player pack: 103 original two-player games
(same-device split screen plus vs Bot, offline only) as a base shell PR followed by ten
stacked batch PRs (`gh stack`). No physical device is needed; everything is verified with
unit tests, bot-vs-bot simulations and Playwright (Chromium, emulated touch).

Files in this folder:

- `two-player-pack.js` is the workflow script.
- `two-player-pack-batches.json` is the game list (103 games, batch assignment). The same
  data is embedded in the script; a dry run and every real run compare them by checksum.
- The plan is `.agents/games/two-player-pack/plan.md` (research, legend, batches, shared modules, risks).

## Server setup (Ubuntu 24.04, 8 vCPU / 16 GB RAM / 60 GB disk)

1. Clone the repo and check out this branch. The workflow files only live on the carrier branch:
   `git clone git@github.com:AI-GenApps/amber-quantum-forge.git && cd amber-quantum-forge && git checkout chore/two-player-pack-workflow`
2. GitHub CLI with push rights: `gh auth login`, then `gh extension install github/gh-stack` (needs v0.3.0; check with `gh stack --version`).
3. Bun 1.4.3 exactly (`bun --version`). Node LTS (20 or newer).
4. Playwright browser: after the first `bun install`, `bunx playwright install --with-deps chromium`.
5. Claude Code installed and logged in.
6. Optional, only for `art: "codex"`: Codex CLI installed and logged in (`codex login`).
7. Run everything inside `tmux` (runs last hours). No secrets or env vars are needed (offline games, no Firebase, no migrations).
8. Optional: copy the study material `.agents/references/2-player-games/` into the clone. If it is absent, step B1 (rules check) falls back to plan.md only and says so in each rules file. The references are study-only and are never copied into the app.

Keep the clone checked out on `chore/two-player-pack-workflow`. The workflow never switches the branch of this clone.
Game branches and worktrees are created from `origin/main` (base) or from the previous batch branch, NOT from this
branch: worktrees live in `<root>/../aqf-wt/two-player-<suffix>` (`base`, `b01` ... `b10`, plus a temporary `dryrun`).
The carrier branch only has to exist in the clone so that the script and `plan.md` are there (the base step copies `plan.md` into the base branch).

## Arguments

| arg | meaning |
| --- | --- |
| `root` | required, absolute path of the clone on the machine running the workflow |
| `mode` | `"base"` or `"batch"` |
| `batch` | 1-10, required in batch mode |
| `art` | `"code"` (default, all art drawn in SVG/Canvas code) or `"codex"` (only if codex is logged in) |
| `date` | date string used in evidence paths (default `2026-12-14`) |
| `dryRun` | default **true**; the real run needs `false` explicitly |
| `startAt` | resume at a milestone id (`M1`-`M3` in base mode, `B1`-`B4` in batch mode) |
| `finalOnly` | skip milestones and run only the final review and ship |
| `baseline` | baseline array from the previous run (skips re-running the baseline when resuming) |
| `report` | milestone report array from the previous run (kept for the PR body) |

## Dry run first, then the real run

`dryRun` defaults to true. A dry run makes NO commits, pushes, PRs or `gh stack` calls and edits no tracked file.
It only:

1. validates the args and that the embedded game data equals `two-player-pack-batches.json` (103 unique ids, batch sizes 10 x 7 + 11 x 3);
2. checks tools with parallel haiku agents and reports the exact outputs: `bun --version` must be 1.4.3, node version, `gh auth status`, push rights (`gh repo view --json viewerPermission`), `gh stack --version` must be 0.3.0, Playwright Chromium launches headless (about:blank, scratch dir outside the repo), `codex --version` and login status when `art` is `codex`, free disk of at least 20 GB, CPU and RAM;
3. checks repo readiness: `git fetch origin`, `apps-games/web-kit` and `chess-core` on origin/main, no `tasks/epics/30-*` yet (base mode), in batch mode the branch below exists locally or on origin and carries the base, and the target branch/worktree are either absent or will be reused (reported);
4. creates a throwaway worktree `<root>/../aqf-wt/two-player-dryrun` detached at origin/main, runs `bun install` and the baseline checks there (pre-existing reds are recorded as WARN, not blamed on the epic), and removes only that worktree afterwards;
5. returns a report with PASS/WARN/FAIL per check, the planned branches and worktrees, the milestones with acceptance criteria, the batch's games, the estimated agent counts, and a last line `DRY RUN OK — rerun with dryRun:false` or `DRY RUN FAILED — fix: ...`.

Recommended sequence for every run: dry run, read the report, fix any FAIL, then the same args with `"dryRun": false`.

In a Claude Code session at the repo root, ask it to run the Workflow tool with `scriptPath: .claude/workflows/two-player-pack.js`:

```
1. dry run  {"root":"/home/you/amber-quantum-forge","mode":"base"}
2. real run {"root":"/home/you/amber-quantum-forge","mode":"base","dryRun":false}
3. dry run  {"root":"/home/you/amber-quantum-forge","mode":"batch","batch":1}
4. real run {"root":"/home/you/amber-quantum-forge","mode":"batch","batch":1,"dryRun":false}
   ... repeat 3 and 4 for batches 2 ... 10, in order
```

Run batch N only after the PR for the branch below exists (base PR before batch 1, batch N-1 PR before batch N). A batch dry run fails on
`branch-below` if the previous branch does not exist locally or on origin. Passing `"art":"codex"` and `"date":"YYYY-MM-DD"` is optional.

## What a real run does

Base (`mode: "base"`, branch `feat/two-player/base` from origin/main). Each milestone ends with an Opus review against the acceptance criteria, max 2 fix rounds; the run stops if blocking findings remain.

- M0 Preflight (haiku): fetch, create or reuse the worktree, `bun install`, baseline checks (pre-existing reds are recorded).
- M1 Scaffold: both packages, registry entry (engine web), CI path lists and their test, root scripts, epic folder and STATUS line, `.agents/games/two-player-pack/` (plan.md, decisions.md, status.md, brand.md with three original brand name proposals). Criteria: `bun run check`, `typecheck`, `web-games:test`, `web-games:build`, registry and CI tests pass; the app boots to an empty home.
- M2 Shell: plan modules 1-5 and 11-12 (shell, match controller, split-screen with rotated top seat, per-seat multi-touch input layer, loop/clock/rng, bot interface, feel). Criteria: unit tests for match controller, input mirror mapping and bot interface; a Playwright test emulating two simultaneous touches (CDP `Input.dispatchTouchEvent`) in the two seat zones; long-press exit works; settings persist.
- M3 Kits: modules 6-10 and 13 (grid, card/dice, physics, aim, reaction, test harness), 3 parallel agents. Criteria: at least 90 percent line coverage on core kits, physics determinism test, bot-vs-bot harness runs.
- Base final review (opus), then Ship (sonnet): merge origin/main if needed, full checks, push, `gh stack` with the base branch on main, `gh stack submit --auto --open`, PR body. Never merges.

Batch N (`mode: "batch"`, branch `feat/two-player/bNN` created from the branch below: base for batch 1, b(N-1) otherwise).

- B0 Preflight (haiku): worktree from the branch below, `bun install`, baseline checks. Fails clearly if the branch below does not exist locally or on origin.
- B1 Rules check (sonnet): `.agents/games/two-player-pack/rules/<id>.md` for every game of the batch (games marked unclear or of archetype OT are checked against the reference screenshots). Checked mechanically (win condition, turn/round structure, controls per seat, bot behaviour per level).
- B2 Cores (up to 4 parallel sonnet agents, each owning only its games' `two-player-core/src/games/<id>-<slug>/`): rules, bots, tests. Criteria: win/draw/illegal-move tests, at least 90 percent coverage per game core, a 50-match bot-vs-bot simulation that terminates without exceptions. Opus review.
- B3 Views (same grouping, each owning only `two-player/src/games/<id>-<slug>/`): split-screen view, vs Friend and vs Bot, built on the shell kits. Opus review.
- B4 Register + QA (one sonnet agent, the only one touching shared files): catalog/registry entries, Playwright smoke per game (start vs Friend and vs Bot, play to a result or 60 s with scripted inputs, no console errors), knowledge base status per game. Opus review.
- Batch final review (opus), then Ship (sonnet): push the branch, add it on top of the stack, `gh stack submit --auto --open`, PR body with the game list. Never merges, never force-pushes.

Concurrency: at most 4 sonnet agents and 3 Opus reviews at a time; haiku unlimited. No two parallel agents write the same file (owned paths are named in every prompt). Evidence is committed under `.agents/resources/<date>/two-player-pack/<base|bNN>/<milestone>/`.

## Resume

A real run that stops (blocking findings, hook failure, crash) can be resumed with the same args plus:

- `"startAt":"M2"` (or `B3` ...) to continue at that milestone; milestones before it must already be committed in the worktree. Optionally pass `"baseline":[...]` and `"report":[...]` from the earlier run's result so they are reused;
- `"finalOnly":true` to run only the final review and ship (all milestones already committed).

Resuming reuses the existing worktree and branch. Delete nothing by hand; a dry run first is still recommended.

## Notes

- The workflow uses the read-only `bun run check:ci` (the same Biome checks as `bun run check` without `--write`) for verification, so verification never rewrites files; the scaffold agent runs `bun run check` once while it is the only agent active.
- Pre-commit hooks run for every commit (no `--no-verify`).
- Nothing is merged by the workflow. Merge the stack from the bottom up after review.

## Overlapping batches (faster)

A dry run is only needed once per machine (tools check). After that, batches can overlap two at a time:

1. While batch N-1 is in its B4 / final review, draft batch N's rules: `{"mode":"batch","batch":N,"prepRules":true}` (no git, writes to `<root>/../aqf-wt/two-player-rules-stage/bNN/`; B1 starts from these drafts).
2. Once batch N-1 has committed B3, build batch N's B1-B3 on top of the unfinished branch below:
   `{"mode":"batch","batch":N,"dryRun":false,"stopBefore":"B4"}`. The result carries `baseline` and `report`.
3. Once batch N-1's PR is open, finish batch N:
   `{"mode":"batch","batch":N,"dryRun":false,"startAt":"B4","mergeBelow":true,"baseline":[...],"report":[...]}`.
   It merges the finished branch below with a normal merge commit (shared files such as the catalog, counts and status docs keep both sides), then runs B4, the final review and ship as usual.

Never run more than two batches at once.
