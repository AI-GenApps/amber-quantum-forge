---
epic: 30-roblox
task: 00-foundation
status: completed
commit_scope: roblox
depends_on: []
estimate: M
owner: agent
---

# roblox-ts and Rojo foundation

## Goal

Provide a working roblox-ts project template, a pinned standalone Bun and
Rokit toolchain, executable rule tests, build output exclusions, and CI that
discovers every installed Roblox project without relying on root workspaces.

## Setup

Install Rokit following its [official instructions](https://github.com/rojo-rbx/rokit)
and add `~/.rokit/bin` to `PATH`. From the template directory, install its
locked Bun dependencies and Rojo version:

```sh
cd apps-roblox/template
bun install --frozen-lockfile
rokit install
bun run check
```

Each project owns its `package.json`, `bun.lock`, `rokit.toml`, TypeScript
configuration, Rojo mapping, and tests. The template pins roblox-ts 3.0.0,
TypeScript 5.5.3, Roblox type packages, and Rojo 7.7.1. Use an unscoped npm
package name so roblox-ts generates the game's `include/` runtime folder. Its
`check` script runs Bun tests and builds an `.rbxlx` place into ignored
`build/` output.

## Implementation checklist

- [x] Add `apps-roblox/template` with a standalone Bun package and committed
  lockfile, pinned roblox-ts compiler, and game-local Rokit manifest.
- [x] Map compiled server, shared, and client output into the Roblox DataModel
  and include roblox-ts runtime files in ReplicatedStorage.
- [x] Add executable Bun tests for a deterministic shared TypeScript rule.
- [x] Add a local `check` command that tests and builds the template place.
- [x] Add CI that discovers project folders with package, lock, Rokit, and Rojo
  manifests, then runs each project independently in a matrix.
- [x] Add roblox-ts setup and project layout instructions in
  `apps-roblox/README.md` and this task file.
- [x] Ignore generated Rojo places, compiler output, and local Rokit state.

## Files touched

- `apps-roblox/README.md` and `apps-roblox/template/**`
- `.github/workflows/roblox-ci.yml`, `.gitignore`
- `package.json`, `tasks/STATUS.md`, and `tasks/epics/30-roblox/**`
- Removed the former shared Roblox wrappers and root tool manifest.

## Verification

```sh
bun install --cwd apps-roblox/template --frozen-lockfile
rokit install
bun run --cwd apps-roblox/template check
```

## Commit

`feat(roblox): add roblox-ts project foundation [30-roblox/00]`
