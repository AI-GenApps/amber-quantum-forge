# Roblox projects

Each Roblox game under `apps-roblox/<slug>` is a standalone roblox-ts package.
It owns its Bun lockfile, Rojo project, and local Rokit manifest. Roblox
projects are not part of the root Bun workspaces and do not share a lockfile.
Use an unscoped package name so roblox-ts treats the project as a game and
generates the `include/` runtime folder.

## Setup and checks

Install Bun and Rokit on your machine, then add `~/.rokit/bin` to `PATH`. From
the project directory, install the pinned dependencies and tools and run the
local checks:

```sh
cd apps-roblox/template
bun install --frozen-lockfile
rokit install
bun run test
bun run build
```

`bun run check` runs the tests and builds the Rojo place. It writes
`build/<slug>.rbxlx`; build output is ignored by Git. Tests use Bun's built-in
runner and live in `tests/*.test.js`. Keep deterministic game rules in shared
TypeScript modules so they can run in Bun without Roblox engine services.

## Project layout

```text
apps-roblox/<slug>/
  package.json
  bun.lock
  rokit.toml
  tsconfig.json
  default.project.json
  src/
    client/     # StarterPlayerScripts entry points
    server/     # ServerScriptService entry points
    shared/     # ReplicatedStorage.TS modules
  tests/        # Bun tests for deterministic game rules
```

`template/` is a working copyable example with the pinned compiler setup and
Rojo mapping. Keep each game package self-contained so its PR builds without
root workspace configuration. The CI workflow discovers projects containing
their package manifest, Bun lockfile, local Rokit manifest, and Rojo project.

Each game task implements a playable slice only: Parcel Hop, Harbour Lunch, or
Mossling. Full-game parity and persistent player data are deferred. Keep the
server authoritative for gameplay state and results in the active session.
