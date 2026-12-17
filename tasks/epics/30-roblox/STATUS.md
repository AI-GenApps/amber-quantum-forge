# Epic 30 — Roblox games

Status: in progress

## Purpose

Create a roblox-ts and Rojo foundation, then deliver three independent Roblox
playable slices: Street Royale's Parcel Hop, Dress Rehearsal's Harbour Lunch,
and Pocket Biome's Mossling. Existing web and Flutter projects are the source
for each game's product requirements; TypeScript Roblox projects do not import
code from those runtimes. Full-game parity and persistence are deferred.

## Tasks

| ID | Task | Owner | Status |
|---|---|---|---|
| 00 | roblox-ts/Rojo foundation and reusable project template | agent | [x] |
| 01 | Street Royale playable slice: Parcel Hop (#44) | agent | [x] |
| 02 | Dress Rehearsal playable slice: Harbour Lunch (#42) | agent | [x] |
| 03 | Pocket Biome playable slice: Mossling (#43) | agent | [x] |
| 04 | Wobblecake! one-tap cake stacking (#48) | agent | [x] |

## Project and PR scope

The foundation and each game are separate pull requests targeting `main`.
Every game PR includes its own unscoped Bun package and lockfile, local
`rokit.toml`, TypeScript configuration, Rojo mapping, source, and runnable
tests. No game PR depends on the foundation or another game PR being merged
first. The task IDs
retain their numbered backlog order; the three game slices can be implemented
in parallel.

Each task owns only its game directory under `apps-roblox/` and its task
status. A task may read existing product files and handoffs named in its
context, but must not alter the web or Flutter implementation. Implement only
the named playable slice; full-game parity and persistent player data are
deferred.

Each project provides `bun run test`, `bun run build`, and `bun run check`.
Tests use Bun's built-in runner for deterministic shared TypeScript rules; the
build compiles with roblox-ts and creates the Rojo place. CI discovers project
folders from their local package, Bun lock, Rokit, and Rojo manifests.

## Commit format

`feat(roblox): <short imperative summary> [30-roblox/NN]`
