---
epic: 26-chess-release
task: M0-sync-and-plan
status: done
commit_scope: chess
depends_on: []
estimate: S
owner: agent
---

# M0 Sync with main and plan epic 26

## Goal

Merge `origin/main` into `feat/web-chess` (merge commit, no rebase, no force), write this epic plan,
record every owner decision in the knowledge base, and install dependencies.

## Acceptance Criteria

- [x] `origin/main` is an ancestor of HEAD (`git merge-base --is-ancestor origin/main HEAD`), via a merge commit.
- [x] `tasks/epics/26-chess-release/` has `STATUS.md` and M1 to M6 task files with acceptance criteria; `tasks/STATUS.md` lists epic 26.
- [x] `.agents/games/chess/decisions-log.md` and `product.md` reflect every owner decision; `open-questions.md` closes Q8 as scheduled.
- [x] chess and chess-core suites pass after the merge; `bun run check` passes.

## Commit message

`chore(chess): sync main and plan epic 26 release [26-chess-release/M0]`
