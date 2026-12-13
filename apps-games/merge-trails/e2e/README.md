# Merge Trails E2E

```bash
cd apps-games/merge-trails
bunx playwright test            # or: bun run e2e
```

`playwright.config.ts` starts both servers itself: the arcade dev server
(`packages/api/scripts/arcade-dev-server.ts`, in-memory store, fake `e2e.<uid>` sign-in, port 4134)
and Vite (port 4034, `VITE_ONLINE_FAKE_AUTH=1`). No database, Firebase project or Vercel env is
touched. Every spec runs on a phone (390x844, touch) and a desktop (1280x800) project.

The bot plays real input. Move lists come from `@web-games/merge-trails-core`; after every move the
board in the page must equal the core's board. Screenshots and `report-summary.txt` are written to
`.agents/resources/2026-12-13/merge-games/merge-trails/G5/`.
