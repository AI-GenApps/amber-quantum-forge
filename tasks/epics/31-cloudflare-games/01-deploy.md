---
status: completed
commit_scope: games
depends_on: []
---

# Deploy the 14 browser games

- [x] Build the 14 regular Vite sites and validate static-only Worker configurations.
- [x] Add deployment on pushes to main with GitHub Actions and a manual retry.
- [x] Run the tooling tests, Wrangler dry runs and `bun run check`.
- [x] Add live checks for the game pages and hashed entry modules.

Use `bun run games:cloudflare build`, then `bun run games:cloudflare dry-run` or
`bun run games:cloudflare deploy`. Wrangler 4.111.0, Bun 1.4.3 and Node 24 are used in CI.
For CLI deployment export both values in the deployment environment. For CI set the repository variable `CLOUDFLARE_ACCOUNT_ID` and the Actions secret
`CLOUDFLARE_API_TOKEN` for the target account with Workers Scripts Edit and Account Settings Read. Configure the workers.dev subdomain before publishing.
Each game is published to its own w3games-<folder> Worker on workers.dev.
No Worker code, routes on custom domains, paid services or backend are provisioned.
