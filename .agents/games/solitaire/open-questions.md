# Solitaire pack — open questions

| # | Question or follow-up | Owner | Needed by | Status |
|---|---|---|---|---|
| Q1 | **Brand name confirmation.** Candidates: 1. Hearthfold (in use via `brand.ts`), 2. Plumeline, 3. Tidewell. Confirm one, or send your own. Before store submission also run a store and trademark search for the final name. Changing the name touches `brand.ts`, `capacitor.config.ts` (`appName`), `index.html` (title and noscript text), the registry titles if desired, and the store listing | Owner | Before store submission | Open |
| Q2 | Registry canonical and public title is the generic "Solitaire pack". Rename to the final brand once Q1 closes (registry tests then update) | Orchestrator | After Q1 | Open |
| Q3 | Public store name and subtitle must avoid "Solitaire" as the lead word if the owner wants a distinct brand; keep "solitaire" in keywords and the subtitle | Owner | Store submission | Open |
| Q4 | Art generator output and review rounds: which slots are accepted, which stay code-drawn (Art milestone) | Orchestrator, Art | Art | Open |
| Q5 | Privacy policy page, developer account and contact email for the store listing | Owner | Store submission | Open |
| Q6 | Firebase project and Apple and Google provider setup for `app.w3dev.solitaire` (reuse the chess Firebase project `w3dev-games` or create a separate app entry); needs owner console steps. M5 code is done; real Apple and Google sign-in and a real Firebase guest were NOT exercised (no `VITE_FIREBASE_*` values in this worktree). The owner puts the four public values and optionally `VITE_API_BASE_URL` in `apps-games/solitaire/.env.production.local` before `cap:sync` | Owner | Before the native build | Open |
| Q7 | Kit follow-ups found while building: none yet. Record any bug or missing helper here and work around it inside this game | Agents | Any milestone | Open |
| Q8 | `apps-games/solitaire/package.json` has no `e2e:online` script and `playwright.config.ts` does not start the API; the online specs run with `bunx playwright test -c e2e/online.config.ts`. Add `"e2e:online": "playwright test -c e2e/online.config.ts"` and, if wanted, a CI step | Orchestrator | M6 | Open |
| Q9 | `docs-internal/architecture/solitaire-online.md` and the privacy page describe the server; add a short "client" section (opt-in flow, queue, merge rule: see `decisions-log.md` M5-1 to M5-8) and check the privacy policy wording against "what is sent" on the Online account screen | Orchestrator | M6 | Open |
| Q10 | The Android template keeps the `INTERNET` permission (Capacitor default); with online off nothing uses it. iOS: the Apple sign-in entitlement and the reversed Google client id URL scheme are needed in the native projects (as chess A27-9); both belong to M6 | M6 | M6 | Open |
| Q11 | A player who wins a daily deal before turning online on is not sent to the leaderboard retroactively (only wins after enabling are queued) | Owner | Optional | Open |

