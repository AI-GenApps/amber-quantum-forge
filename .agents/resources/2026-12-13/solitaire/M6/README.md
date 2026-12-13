# M6 evidence

| File | What |
|---|---|
| `cap-sync.log` | `bun run cap:sync` (vite build, then `cap sync` for android and ios): exit 0 |
| `budgets.json` | JS gzip, art, audio and font sizes written by `test/release/budgets.test.ts` |
| `no-data-audit.txt` | offline no-data audit written by `test/release/noData.test.ts` (Result: PASS) |
| `solitaire-api-postgres-local.log` | solitaire API suite incl. the Drizzle store on a throwaway local PostgreSQL 16 (93 tests) |
| `android-assembleDebug.log` | Android debug build attempt: resources and manifest pass, Java compile needs JDK 21 (not installed here), see open question Q18 |
| `checks/` | logs of the repo-wide checks run at the end of M6 |
