export const meta = {
  name: 'web-solitaire',
  description: 'Solitaire pack (Klondike, Spider, FreeCell) web game, offline-first with online support, in a worktree, delivered as a PR; Opus review gate per milestone',
  whenToUse: 'Epic 28 on feat/web-solitaire. Milestones M0-M6 + Art, each implemented by Sonnet, checked by Haiku, gated by an Opus review (max 2 fix rounds).',
  phases: [
    { title: 'M0 Preflight', model: 'haiku' },
    { title: 'M1 Scaffold', model: 'sonnet' },
    { title: 'M2 Rules core', model: 'sonnet' },
    { title: 'Art', model: 'sonnet' },
    { title: 'M3 App', model: 'sonnet' },
    { title: 'M4 Backend', model: 'sonnet' },
    { title: 'M5 Online client', model: 'sonnet' },
    { title: 'M6 Release', model: 'sonnet' },
    { title: 'Final review', model: 'opus' },
    { title: 'Ship', model: 'haiku' },
  ],
}

const REPO = '/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge'
const WT = '/Users/ashutosh/Dev/W3DevMobile/aqf-wt/web-solitaire'
const BRANCH = 'feat/web-solitaire'
const DAY = (args && args.date) || '2026-12-13'
const EVID = `${WT}/.agents/resources/${DAY}/solitaire`
const ART_INBOX = '/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/solitaire'
const EPIC = 'tasks/epics/28-web-solitaire'
const KB = '.agents/games/solitaire'

const CTX = `
You work ONLY inside the git worktree ${WT} (branch ${BRANCH}, based on origin/main of AI-GenApps/amber-quantum-forge). Never touch the main checkout ${REPO} (it has unrelated uncommitted changes). Never switch branches, never force-push, never use --no-verify, never run db:push / db:migrate against any remote database, never add/change/pull Vercel env vars, never deploy.
GAME: a new web game "Solitaire pack" with THREE variants: Klondike (draw 1 and draw 3), Spider (1, 2 and 4 suits) and FreeCell. Packages: apps-games/solitaire-core (@web-games/solitaire-core: headless rules, no DOM) and apps-games/solitaire (@web-games/solitaire: Vite + Preact 11 + Capacitor 8 on the shared kit apps-games/web-kit @web-games/kit). Model everything on the Chess game, which is the "full-fledged" reference: apps-games/chess, apps-games/chess-core, packages/api/src/games/chess, packages/db/src/schema-chess.ts, apps/web/app/chess, .agents/games/chess, tasks/epics/25-web-chess .. 27-chess-accounts. Read the relevant chess code before writing yours and reuse its patterns (save with migrations, daily + streak, stars/unlocks, audio/haptics, onboarding/how-to, a11y, art slots with code-drawn fallbacks, Firebase guest + Apple/Google linking in apps-games/chess/src/online/net/firebase-identity.ts, API JWT exchange, account deletion, legal pages, store listing). Do NOT modify chess files; copy/adapt into solitaire instead.
OWNER DECISIONS (final, do not re-ask):
- Variants: Klondike + Spider + FreeCell, all three full quality.
- Scope "full-fledged like chess": stats, daily deals with streaks, progression/cosmetic unlocks, onboarding, how-to-play, settings, audio, haptics, accessibility, responsive mobile + desktop, Capacitor Android + iOS projects, store copy. No ads, no IAP, no analytics.
- OFFLINE-FIRST with ONLINE SUPPORT: the game is fully playable with no network. Optional online: Firebase anonymous guest -> Apple/Google sign-in linking (reuse chess approach), cloud save sync, daily-deal leaderboard, account deletion. The owner tests against the LIVE backend (Vercel project "mobile-games-backend", apps/web hosts the Hono API at /api/*) after merge, so server code must be production-safe and any DB migration must be ADDITIVE ONLY (new tables/indexes; never alter or drop existing objects).
- Card faces, pips and court cards are drawn in code as SVG (original designs, readable corner indices). Generated art (Codex subagent) only for: app icon, card backs, table backdrops, key art, variant tiles, daily medallion, store feature graphic.
- Brand name: none chosen yet. M1 proposes three ORIGINAL names (not "Microsoft Solitaire", "Solitaire Collection", "Spider Solitaire" or any existing product's brand/look), uses the first one via a single source of truth (apps-games/solitaire/src/brand.ts), and logs all three in ${KB}/decisions-log.md + open-questions.md for owner confirmation. Never copy the look, art, animations or text of any existing solitaire product; the win celebration must be original.
- Graphics never from stock/downloads; no text/logos/watermarks in generated art.
REPO RULES: bun 1.4.3. Pre-commit hooks run check:max-lines (keep files short; split modules), banned deps, doc-path checks, mintlify validation of staged docs, lint-staged. If the mintlify hook crashes with a missing module, delete the stale bunx cache dir $TMPDIR/bunx-501-mintlify@latest and retry. Evidence (screenshots, logs) goes under ${EVID}/<milestone>/ and is committed, never /tmp. Keep ${KB}/ (README, product.md, economy.md, store-listing.md, assets-index.md, decisions-log.md, open-questions.md) updated with every decision. Internal docs only in docs-internal/, public docs in docs-public/.
PRE-EXISTING FAILURES: M0 records the baseline of checks on untouched origin/main. A failure that is in the baseline and unrelated to solitaire is NOT yours to fix and not blocking; anything new is.
`

const IMPL_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    files_changed: { type: 'array', items: { type: 'string' } },
    commands_run: { type: 'array', items: { type: 'string' }, description: 'commands with their pass/fail result' },
    out_of_scope_needs: { type: 'array', items: { type: 'string' }, description: 'changes needed outside your owned files that you did NOT make' },
    notes: { type: 'string' },
  },
  required: ['summary', 'files_changed', 'commands_run', 'out_of_scope_needs'],
}
const CHECK_SCHEMA = {
  type: 'object',
  properties: {
    all_passed: { type: 'boolean' },
    results: { type: 'array', items: { type: 'object', properties: { command: { type: 'string' }, passed: { type: 'boolean' }, tail: { type: 'string' } }, required: ['command', 'passed', 'tail'] } },
  },
  required: ['all_passed', 'results'],
}
const REVIEW_SCHEMA = {
  type: 'object',
  properties: {
    pass: { type: 'boolean', description: 'true only if every acceptance criterion is met with evidence and there are no blocking findings' },
    criteria: { type: 'array', items: { type: 'object', properties: { criterion: { type: 'string' }, met: { type: 'boolean' }, evidence: { type: 'string' } }, required: ['criterion', 'met', 'evidence'] } },
    blocking: { type: 'array', items: { type: 'object', properties: { problem: { type: 'string' }, where: { type: 'string' }, evidence: { type: 'string' }, fix_hint: { type: 'string' } }, required: ['problem', 'where', 'evidence'] } },
    minor: { type: 'array', items: { type: 'string' } },
  },
  required: ['pass', 'criteria', 'blocking', 'minor'],
}
const COMMIT_SCHEMA = {
  type: 'object',
  properties: { committed: { type: 'boolean' }, sha: { type: 'string' }, output: { type: 'string' } },
  required: ['committed', 'sha', 'output'],
}
const PREFLIGHT_SCHEMA = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    head_sha: { type: 'string' },
    branch: { type: 'string' },
    baseline: { type: 'array', items: { type: 'object', properties: { command: { type: 'string' }, passed: { type: 'boolean' }, tail: { type: 'string' } }, required: ['command', 'passed', 'tail'] } },
    problems: { type: 'array', items: { type: 'string' } },
  },
  required: ['ok', 'head_sha', 'branch', 'baseline', 'problems'],
}

// Serialize every git commit in the shared worktree (parallel tracks share one index).
let gitLock = Promise.resolve()
function withGitLock(fn) {
  const run = gitLock.then(fn, fn)
  gitLock = run.catch(() => {})
  return run
}

const minorFindings = []
const report = []
let BASELINE = '[]'

function ownedBlock(m) {
  return `FILES YOU OWN (edit nothing else; another agent may be editing other parts of this worktree in parallel):\n- ${m.owns.join('\n- ')}\nIf you need a change outside these paths, do NOT make it: list it in out_of_scope_needs.${m.parallel ? '\nA parallel agent is active: do NOT run repo-wide "bun run check" (it rewrites other agents\' files); use "bunx biome check --write <your owned paths>" instead, and do not add or change dependencies unless your owned list includes bun.lock.' : ''}`
}

async function runMilestone(m, opts) {
  const P = m.phase
  const pre = opts && opts.initialBlocking
  log(`${m.id}: ${pre ? 'fixing carried-over blocking findings' : 'implementing'}`)
  const impl = await agent(
    `${CTX}\n\n# Milestone ${m.id}: ${m.title}${pre ? `\nThe implementation is ALREADY in the worktree (uncommitted). A previous Opus review left these BLOCKING findings; fix exactly these and anything they imply, do not redo the milestone:\n${JSON.stringify(pre, null, 2)}\nAlso restore unrelated files that test runs modified outside your owned paths (e.g. chess evidence under .agents/resources/2026-12-10 and 2026-12-11) with git checkout -- <file>.\n\nFor reference, the original task was:` : ''}\n${m.task}\n\n${ownedBlock(m)}\n\nACCEPTANCE CRITERIA (an Opus reviewer will check each one against the real code and by running commands, not against your summary):\n- ${m.criteria.join('\n- ')}\n\nBaseline of pre-existing check results on origin/main: ${BASELINE}\nRun the checks yourself before finishing. Do not commit; the orchestrator commits after review. Save evidence under ${EVID}/${m.id}/.`,
    { label: `${m.id} implement`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA },
  )
  let implOut = impl
  if (!implOut) {
    log(`${m.id}: implementer returned nothing (likely a transient API error), retrying once`)
    implOut = await agent(
      `${CTX}\n\n# Milestone ${m.id}: ${m.title} (RETRY: a previous attempt was interrupted; inspect "git -C ${WT} status --short" and continue from any partial work)\n${m.task}\n\n${ownedBlock(m)}\n\nACCEPTANCE CRITERIA:\n- ${m.criteria.join('\n- ')}\n\nBaseline of pre-existing check results on origin/main: ${BASELINE}\nRun the checks yourself before finishing. Do not commit. Save evidence under ${EVID}/${m.id}/.`,
      { label: `${m.id} implement retry`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA },
    )
  }
  if (!implOut) throw new Error(`${m.id}: implementer returned nothing twice`)
  let last = implOut
  for (let round = 0; round <= 2; round++) {
    const checks = await agent(
      `In ${WT}, run each command below from the worktree root (each in a fresh shell starting at ${WT}) and report pass/fail with the last ~25 lines of output for each. Do not edit any file. Report only what the output shows.\n${m.checks.map((c) => `- ${c}`).join('\n')}`,
      { label: `${m.id} checks r${round}`, phase: P, model: 'haiku', schema: CHECK_SCHEMA },
    )
    const review = await agent(
      `${CTX}\n\nYou are the independent Opus reviewer for milestone ${m.id}: ${m.title}. You REVIEW ONLY; do not edit files.\nOriginal task:\n${m.task}\n\nAcceptance criteria:\n- ${m.criteria.join('\n- ')}\n\nScope of this milestone (only these paths belong to it): ${m.owns.join(', ')}\nInspect the real output yourself: "git -C ${WT} status --short -- <paths>", "git -C ${WT} diff -- <paths>" and read new untracked files; read the code; re-run the commands you need (tests, builds, scripts). Evidence folder: ${EVID}/${m.id}/ (images can be opened with Read).\nBaseline of pre-existing failures on origin/main (not blocking if unrelated): ${BASELINE}\nA Haiku agent ran these checks (verify anything suspicious yourself): ${JSON.stringify(checks)}\nThe implementer claims (do not trust without checking): ${JSON.stringify(last)}\n\nAlso check against the owner's original request: Klondike + Spider + FreeCell pack, full-fledged like chess, offline-first with online support, original (non-infringing) look, delivered as a PR.\nRate each finding: BLOCKING = an acceptance criterion is not met, or something is wrong, broken, insecure, non-additive in a migration, or untested where tests were required. MINOR = style or small improvement. pass=true only if every criterion is met with evidence and there are no blocking findings.`,
      { label: `${m.id} review r${round}`, phase: P, model: 'opus', schema: REVIEW_SCHEMA },
    )
    if (!review) throw new Error(`${m.id}: reviewer returned nothing`)
    minorFindings.push(...(review.minor || []).map((x) => `${m.id}: ${x}`))
    if (review.pass && review.blocking.length === 0) {
      const stagePaths = [...m.owns, ...(m.extraStage || [])]
      const commitPrompt = (attempt) =>
        `In ${WT}: FIRST run "git log --format='%H %s' -40"; if a commit whose subject is exactly the message below already exists, do nothing else and report committed=true with that sha. Otherwise stage ONLY these paths (and new files under them), skipping any that do not exist: ${stagePaths.join(' ')} ${EVID}/${m.id}${m.parallel ? '' : ' ' + KB}. Use "git add -- <paths>". Never stage other paths. Then commit with message:\n"${m.commit}"\nRun the commit normally (hooks must run; never --no-verify). If ONLY commitlint rejects the message (e.g. subject-case), lowercase the offending words in the subject, keep the [28-web-solitaire/${m.id}] tag, and retry once. If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-501-mintlify@latest and retry once. If any other hook fails, report its output and committed=false. Report the new HEAD sha.${attempt ? `\n(Retry ${attempt} after a hook fix.)` : ''}`
      let commit = await withGitLock(() =>
        agent(commitPrompt(0), { label: `${m.id} commit`, phase: P, model: 'haiku', schema: COMMIT_SCHEMA }),
      )
      for (let attempt = 1; attempt <= 2 && (!commit || !commit.committed); attempt++) {
        log(`${m.id}: commit hook failed, fixing (attempt ${attempt})`)
        await withGitLock(() =>
          agent(
            `${CTX}\n\nThe pre-commit hook blocked the commit for milestone ${m.id} in ${WT}. Hook output:\n${commit && commit.output}\n\nFix the cause WITHOUT changing behaviour (e.g. split an over-long file into a new module and re-export so imports keep working; fix lint errors; fix doc frontmatter). Stay inside these paths: ${stagePaths.join(', ')}. Then run the failing hook script(s) and the milestone's typecheck/tests yourself until they pass. Do not commit, do not use --no-verify.`,
            { label: `${m.id} hook fix ${attempt}`, phase: P, model: 'sonnet', schema: IMPL_SCHEMA },
          ),
        )
        commit = await withGitLock(() =>
          agent(commitPrompt(attempt), { label: `${m.id} commit retry ${attempt}`, phase: P, model: 'haiku', schema: COMMIT_SCHEMA }),
        )
      }
      if (!commit || !commit.committed) throw new Error(`${m.id}: commit failed: ${commit && commit.output}`)
      report.push({ milestone: m.id, sha: commit.sha, rounds: round, criteria: review.criteria })
      log(`${m.id}: passed review (round ${round}), committed ${commit.sha}`)
      return { review, commit, impl: last }
    }
    if (round === 2) {
      report.push({ milestone: m.id, failed: true, blocking: review.blocking })
      throw new Error(`${m.id}: blocking findings remain after 2 fix rounds: ${JSON.stringify(review.blocking)}`)
    }
    log(`${m.id}: ${review.blocking.length} blocking finding(s), fix round ${round + 1}`)
    last = await agent(
      `${CTX}\n\n# Fix round ${round + 1} for milestone ${m.id}: ${m.title}\nOriginal task:\n${m.task}\n\nAcceptance criteria:\n- ${m.criteria.join('\n- ')}\n\nThe Opus reviewer found these BLOCKING problems; fix all of them, with tests where relevant:\n${JSON.stringify(review.blocking, null, 2)}\n\n${ownedBlock(m)}\nRun the checks yourself. Do not commit.`,
      { label: `${m.id} fix r${round + 1}`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA },
    )
    if (!last) throw new Error(`${m.id}: fixer returned nothing`)
  }
}

// ---------------- Check sets ----------------
const CORE_CHECKS = [
  'cd apps-games/solitaire-core && bun run typecheck && bun run test',
  'cd apps-games/solitaire-core && bun run verify',
  'bunx biome check apps-games/solitaire-core',
]
const APP_CHECKS = [
  'cd apps-games/solitaire && bun run typecheck && bun run test',
  'cd apps-games/solitaire && bun run build',
  'bunx biome check apps-games/solitaire',
]
const API_CHECKS = [
  'bunx biome check packages/api/src/games/solitaire packages/db/src apps/web/app/solitaire',
  'cd packages/api && bun test src/games/solitaire 2>&1 | tail -60',
  'cd packages/api && bunx tsc --noEmit 2>&1 | tail -40',
  'cd packages/db && bunx tsc --noEmit 2>&1 | tail -20',
  'cd apps/web && bun run build 2>&1 | tail -40',
]
const REGISTRY_CHECKS = [
  'bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts scripts/games/affected.test.ts scripts/games/codegen.test.ts 2>&1 | tail -40',
  'bunx biome check apps-games scripts/games',
]
const FULL_CHECKS = [
  'bun run check 2>&1 | tail -30',
  'bun run typecheck 2>&1 | tail -40',
  'bun run web-games:test 2>&1 | tail -40',
  'bun run web-games:build 2>&1 | tail -40',
  ...REGISTRY_CHECKS,
]

// ---------------- Milestones ----------------
const M1 = {
  id: 'M1', phase: 'M1 Scaffold', title: 'Scaffold packages, registry, CI, epic plan, knowledge base, brand + art direction',
  commit: 'feat(solitaire): scaffold solitaire packages, registry, ci and epic 28 plan [28-web-solitaire/M1]',
  owns: ['apps-games/solitaire', 'apps-games/solitaire-core', 'scripts/games', 'knip.json', '.github/workflows/web-games-ci.yml', 'bun.lock', EPIC, 'tasks/STATUS.md', KB],
  task: `Follow how chess was scaffolded (commit 859f19cb: "git show --stat 859f19cb" and read its diffs for scripts/games/*, knip.json, .github/workflows/web-games-ci.yml).
1) Create apps-games/solitaire-core (package.json with test/typecheck/build/prove/verify scripts like chess-core; tsconfig, vitest config, src/index.ts placeholder exports) and apps-games/solitaire (copy chess's Vite + Preact + Capacitor app shell, package.json scripts incl. dev/build/test/typecheck/e2e/cap:sync/brand:*; add EVERY dependency the app will need later, including the same Capacitor plugins and @capacitor-firebase/authentication + firebase versions chess uses, so later parallel milestones never touch bun.lock). Minimal boot screen that renders the brand name. Do NOT create android/ios native projects yet (M6 does).
2) Register the game: scripts/games/registry-games.ts (id "solitaire", engine web, lifecycle concept, appId app.w3dev.solitaire), registry-types.ts GAME_IDS, update the fixtures/counts in registry-web.test.ts, web-games-ci-workflow.test.ts SLUGS, affected.test.ts, codegen.test.ts as chess did; knip.json entries; add apps-games/solitaire/** and apps-games/solitaire-core/** to BOTH push and pull_request path filters in .github/workflows/web-games-ci.yml. Run bun install so bun.lock is updated.
3) Brand: propose three original names, pick the first, put name + tagline in apps-games/solitaire/src/brand.ts (single source of truth). Write a visual direction (palette hex values, typography with OFL fonts, card style, table themes, mood) in ${KB}/art-direction.md; it must not imitate any existing solitaire product.
4) Write ${EPIC}/ (README + STATUS.md + one file per milestone M1..M6 and Art with goal, owned files and acceptance criteria copied from this workflow) in the format of tasks/epics/25-web-chess, and add epic 28 to tasks/STATUS.md.
5) Create ${KB}/ (README, product.md with the three variants and all owner decisions, economy.md (no IAP/ads; cosmetic unlocks), store-listing.md skeleton, assets-index.md with the art slot list, decisions-log.md, open-questions.md with the brand-name confirmation as Q1).`,
  criteria: [
    'apps-games/solitaire-core and apps-games/solitaire exist as workspace packages @web-games/solitaire-core and @web-games/solitaire; both typecheck, test and build (core build, app vite build)',
    'The game is registered exactly like chess: registry-games.ts, registry-types.ts, knip.json; registry/CI/affected/codegen script tests pass with updated counts',
    'Both push and pull_request path filters in web-games-ci.yml include both solitaire folders',
    'All app dependencies needed later (Capacitor plugins, Firebase auth) are declared now and bun.lock is consistent (bun install --frozen-lockfile succeeds)',
    'brand.ts is the single source of the name; three original candidate names are logged in decisions-log.md and open-questions.md; art-direction.md defines an original palette/typography',
    `${EPIC} has README, STATUS and per-milestone files with acceptance criteria; tasks/STATUS.md lists epic 28; ${KB} has all seven knowledge-base files`,
  ],
  checks: [
    'bun install --frozen-lockfile 2>&1 | tail -5',
    ...REGISTRY_CHECKS,
    'cd apps-games/solitaire-core && bun run typecheck && bun run test && bun run build',
    'cd apps-games/solitaire && bun run typecheck && bun run build',
    'grep -n "solitaire" .github/workflows/web-games-ci.yml',
  ],
}

const M2 = {
  id: 'M2', phase: 'M2 Rules core', title: 'Headless rules for Klondike, Spider, FreeCell + solver, certified deals, daily, progress, save',
  commit: 'feat(solitaire): klondike, spider and freecell rules, solver, certified deals and progress [28-web-solitaire/M2]',
  parallel: true,
  owns: ['apps-games/solitaire-core', `${KB}/decisions-log.md`, `${KB}/economy.md`],
  task: `Build apps-games/solitaire-core (pure TypeScript, no DOM, no network). Study chess-core's layout (src/daily.ts, progress/*, content proving scripts scripts/prove-content.ts) and mirror it.
- Cards, seeded RNG (deterministic shuffle from a seed; reuse web-kit rng if suitable), immutable game state, move types, legal-move generation, apply/undo/redo, hints, auto-move to foundations (safe-move rule), auto-complete detection, win/stuck detection, timer-independent scoring per variant, move counting.
- Klondike: draw 1 and draw 3, unlimited redeals (option for limited), foundation-to-tableau moves allowed, kings only to empty columns.
- Spider: 1, 2 and 4 suits; 104 cards; 10 columns (6x5 + 4x4 + 50 stock); move same-suit descending runs; complete K..A same-suit runs auto-remove; dealing a row requires no empty columns (classic rule, documented option).
- FreeCell: 4 free cells, 4 foundations, 8 columns; supermove capacity (cells+1) * 2^(empty columns) (halved when moving into an empty column).
- Solver per variant (bounded DFS/A* with heuristics) and an offline script "prove" that searches seeds and writes CERTIFIED deal lists (seed + full winning move list) to src/content/certified-<variant>.ts; "verify" replays every certificate through the rules and fails on any mismatch. Certify at least 400 deals each for Klondike draw-1, FreeCell and Spider 1-suit, and at least 200 for Spider 2-suit (if Spider 2-suit certification is infeasible in reasonable time, certify 1-suit only, log the decision in ${KB}/decisions-log.md and explain in notes). Keep content files under the max-lines limit (split into chunks).
- "Winnable deals" mode draws from certified lists; random deals use any seed.
- Daily deal: one per variant per UTC date (Klondike draw 1, Spider = highest certified suit count, FreeCell), deterministic index into certified lists; streak with weekly freeze and medallions modelled on chess progress/streak.ts + daily.ts.
- Progress: per-variant stats (played, won, win rate, current/best streak, best time, fewest moves, best score), stars/unlocks for cosmetic card backs and table themes (economy in ${KB}/economy.md, update it), versioned save schema with migrations and a validator, and a compact move-list encoding used later for server-side replay validation (export a pure replay(variant, seed, moves) -> result function).
- Thorough vitest suites: rule edge cases for every variant, undo/redo round trips, determinism, supermove limits, Spider run removal, Klondike recycle and draw-3 stock order, scoring, daily/streak, save migrations, replay. Property-style tests over many seeds (cards conserved, no illegal states).`,
  criteria: [
    'All three variants implemented with the listed rules; each rule edge case named in the task has at least one test',
    'Same seed always produces the same deal (tested); card conservation invariant holds across random play on >= 200 seeds per variant (tested)',
    'prove/verify scripts exist; "bun run verify" replays every certified deal to a win; certified counts meet the task (or the Spider 2-suit fallback is logged)',
    'Daily deal per variant per UTC date is deterministic and points to a certified deal; streak/freeze logic tested',
    'Versioned save schema with migrations and validation; pure replay() exported for server use; package has no DOM or network imports',
    'typecheck, tests and biome pass for solitaire-core',
  ],
  checks: [...CORE_CHECKS, 'grep -rn "document\\.\\|window\\.\\|fetch(" apps-games/solitaire-core/src | head -20 || true'],
}

const ART = {
  id: 'Art', phase: 'Art', title: 'Generated art via Codex subagent, strict review, accepted files in the app',
  commit: 'feat(solitaire): generated icon, card backs, backdrops and key art [28-web-solitaire/Art]',
  parallel: true,
  owns: ['apps-games/solitaire/src/art/files', 'apps-games/solitaire/resources/icon.png', `${KB}/assets-index.md`],
  task: `Produce the generated art. An earlier run was interrupted: if ${ART_INBOX} already contains art-bible.md, round-N folders or accepted/ files, review and reuse them (continue from the next round) instead of starting over. Work files go ONLY under ${ART_INBOX}/ (outside the repo; create it); final accepted files are copied into the repo paths you own.
1) Write ${ART_INBOX}/art-bible.md from ${WT}/${KB}/art-direction.md, modelled on /Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/chess/art-bible.md including its strict rubric section (style consistency, no text/logos/watermarks, no pure #000/#FFF, readable at small size, no artifacts, nothing resembling any existing solitaire product).
2) Slots (write them into ${KB}/assets-index.md with sizes/format): app icon 1024x1024 PNG (opaque) + icon foreground (transparent) ; 4 card backs (portrait 5:7, 750x1050, must read at 60px wide); 3 table backdrops (2048x2048, low-detail texture that never fights with cards); key art for the home hero (1600x1000); 3 variant tiles (Klondike, Spider, FreeCell; 800x600, symbolic, no text); daily medallion (512x512, transparent); store feature graphic (1024x500).
3) Generate with a Codex subagent: load T3 tools via ToolSearch("select:mcp__t3-code__orchestrator_capabilities,mcp__t3-code__delegate_task,mcp__t3-code__task_status"), call orchestrator_capabilities once, then delegate_task to provider codex, model gpt-6.2-sol (reasoning medium), mode sync, one batch per call (icon + key art first to set the style anchor, then the rest), with a precise brief per batch quoting the art bible and asking it to save PNGs into ${ART_INBOX}/round-<n>/. If ToolSearch/delegate_task is unavailable, fall back to running "codex exec" in ${ART_INBOX} with the same brief and its image generation tool. If both fail, report provider_errors in notes and leave code-drawn fallbacks in place (do NOT substitute stock or hand-drawn images and call them generated).
4) Review every image yourself (open it with Read) against the rubric; up to 4 rounds; re-brief only rejected slots. Convert accepted images to WebP (sharp via bun) at slot sizes into ${ART_INBOX}/accepted/ and copy them into apps-games/solitaire/src/art/files/ (icon PNG to apps-games/solitaire/resources/icon.png). Keep per-file sizes reasonable (< 400 KB each). Record status per slot (accepted / placeholder) in assets-index.md. Put a contact sheet of accepted art in ${EVID}/Art/.`,
  criteria: [
    'art-bible.md with a strict rubric exists in the inbox; every slot is listed in assets-index.md with size and status',
    'Every accepted file in apps-games/solitaire/src/art/files and resources/icon.png was generated by the Codex subagent (round folders in the inbox prove it) and passes the rubric when the reviewer opens it: consistent style, no text/logos/watermarks, no artifacts, nothing resembling an existing solitaire product',
    'Card backs read clearly at 60px width; files are WebP at slot sizes and under 400 KB each (icon PNG 1024)',
    'Any slot not accepted is marked placeholder in assets-index.md (no stock or non-generated images presented as generated); contact sheet in the evidence folder',
  ],
  checks: [
    'ls -la apps-games/solitaire/src/art/files apps-games/solitaire/resources 2>&1',
    `ls -R ${ART_INBOX} | head -80`,
    `cat ${KB}/assets-index.md | head -80`,
  ],
}

const M3 = {
  id: 'M3', phase: 'M3 App', title: 'Playable app: SVG cards, input, screens, progression, audio, a11y, responsive',
  commit: 'feat(solitaire): playable klondike, spider and freecell app with progression and code-drawn cards [28-web-solitaire/M3]',
  parallel: true,
  owns: ['apps-games/solitaire/src', 'apps-games/solitaire/test', 'apps-games/solitaire/e2e', 'apps-games/solitaire/index.html', 'apps-games/solitaire/public', 'apps-games/solitaire/vite.config.ts', 'apps-games/solitaire/vitest.config.ts', 'apps-games/solitaire/playwright.config.ts'],
  task: `Build the full offline game client in apps-games/solitaire on @web-games/kit and @web-games/solitaire-core, mirroring chess's app structure (src/app, screens, board, save, audio, haptics, motion, a11y, howto, onboarding, theme, art with slots + code-drawn fallbacks). Do not add dependencies (bun.lock is frozen for this milestone); do NOT create src/online (M5 does) but leave a clean seam (an "account" entry in settings that is hidden for now).
- Cards: original code-drawn SVG deck: corner index + suit readable at 40px card width, pips for 2-10, original stylised court cards (J/Q/K) and aces, four-colour deck option, large-index option; card backs use art files with a code-drawn fallback; table backdrops use art with CSS fallback.
- Input: drag and drop (pointer events, multi-card runs), tap-to-move (auto picks best legal target), double-tap to foundation, keyboard play on desktop; invalid moves snap back; smooth motion with reduced-motion support; original win celebration.
- Screens: home (key art hero, continue game, daily deals), variant picker with options (Klondike draw 1/3, Spider 1/2/4 suits, FreeCell; random vs winnable deal), game screen (stock/waste/foundations/tableau/free cells layouts per variant, timer, moves, score, undo, redo, hint, auto-complete, restart, new deal, menu), win sheet with stats + share text (web-kit share), daily screen (three daily deals, streak, medallions, 30-day archive), stats per variant, cosmetics (card backs/table themes with unlock state), settings (sound, haptics, left-handed layout, four-colour deck, draw mode defaults, auto-move toggle, reduced motion, high contrast), how-to-play per variant, onboarding, credits (fonts/art).
- Save/resume: in-progress game per variant and progress persisted through the core save schema; resume after reload.
- Layout: mobile-first portrait (360-430px wide), landscape, tablet and desktop (>=1024px uses the extra width, never stretched); safe areas; no horizontal scroll; Spider's 10 columns must fit 360px with readable indices (overlap tuning).
- Accessibility: screen-reader labels for every card/pile, focus order, 44px hit targets for buttons, contrast >= 4.5:1 for text.
- Tests: component/unit tests for input mapping, tap-to-move target choice, resume round trip, settings, layout fit; a Playwright e2e that plays a certified deal of each variant to a win through the UI (drive it by the certificate move list) at 390x844 and 1280x800, saving screenshots of home, picker, each variant mid-game and the win sheet to ${EVID}/M3/.`,
  criteria: [
    'All three variants (with their options) are playable from the UI; Playwright e2e wins one certified deal per variant at 390x844 and 1280x800, and screenshots exist in the evidence folder',
    'Cards are original code-drawn SVG with readable indices at 40px; four-colour and large-index options work; art slots fall back to code-drawn art when a file is missing',
    'Drag, tap-to-move, double-tap to foundation, keyboard input, undo/redo, hint, auto-complete work and are tested',
    'Daily, stats, cosmetics, settings, how-to, onboarding and credits screens exist and use core progress; in-progress games resume after reload (tested)',
    'No horizontal overflow at 360px including Spider; desktop layout uses width sensibly (screenshots prove it); controls >= 44px; text contrast >= 4.5:1 (tested)',
    'App makes no network calls in this milestone; typecheck, tests, build and biome pass for the app',
  ],
  checks: [...APP_CHECKS, 'cd apps-games/solitaire && bunx playwright test 2>&1 | tail -40', `ls ${EVID}/M3 | head -40`],
}

const M4 = {
  id: 'M4', phase: 'M4 Backend', title: 'Online backend: profile, cloud save, daily leaderboard with replay validation, account deletion, legal pages',
  commit: 'feat(api): solitaire profiles, cloud save, daily leaderboard and account deletion [28-web-solitaire/M4]',
  parallel: true,
  extraStage: ['packages/db/migrations'],
  owns: ['packages/api/src/games/solitaire', 'packages/api/src/games/index.ts', 'packages/api/src/index.ts', 'packages/api/package.json', 'packages/db/src/schema-solitaire.ts', 'packages/db/src/schema.ts', 'packages/db/src/index.ts', 'packages/db/migrations', 'apps/web/app/solitaire', 'docs-public/legal/solitaire-privacy-policy.md', 'docs-internal/architecture/solitaire-online.md', 'docs-internal/openapi/api.yaml', 'bun.lock', 'apps-games/solitaire-core/package.json'],
  task: `Implement the optional online backend, modelled on packages/api/src/games/chess (routes, account.ts, contracts, mount in packages/api/src/index.ts) and packages/db/src/schema-chess.ts. Auth: existing Bearer API JWT from POST /api/auth/exchange (Firebase guest and linked users); reuse packages/api/src/lib/identity.ts.
- Tables (new file packages/db/src/schema-solitaire.ts, exported like schema-chess): solitaire_players (uid pk, display name, created/updated), solitaire_saves (uid pk, schema version, jsonb payload, revision int, updated_at), solitaire_daily_results (uid, date, variant, seed, moves count, time_ms, score, move list, created_at; unique (uid, date, variant); index for leaderboard queries).
- Migration: generate ONE new migration with drizzle-kit generate (next number after 0014), ADDITIVE ONLY (CREATE TABLE / CREATE INDEX only; no ALTER/DROP of existing objects); make sure the drizzle meta journal/snapshot are consistent. Never apply it to any remote DB.
- Routes under /api/games/solitaire: GET/PUT profile; GET/PUT save with optimistic concurrency (client sends base revision; 409 with server copy on conflict; payload size limit, validated with the core save validator); POST daily result (server re-derives the certified seed for the date+variant and validates the submitted move list with solitaire-core replay(); rejects invalid/duplicate; time sanity bounds); GET daily leaderboard (top N + caller's rank, by fewest moves then time); DELETE account (removes all solitaire rows for the uid; mirror chess account deletion). Add @web-games/solitaire-core as a dependency of packages/api (like chess-core) and adjust solitaire-core package.json exports/build only if needed for server import.
- Tests (bun test) for every route: auth required, validation, conflict handling, replay rejection of forged results, leaderboard ordering, deletion completeness. Follow how chess API tests get a database (pglite or test DB); never touch a remote DB.
- Legal: apps/web/app/solitaire/privacy and support pages mirroring apps/web/app/chess (legal-page pattern) with text sourced from docs-public/legal/solitaire-privacy-policy.md (what data is stored online, deletion). Internal doc docs-internal/architecture/solitaire-online.md and OpenAPI entries in docs-internal/openapi/api.yaml.
- If the web-games CI needs a solitaire API test job, do NOT edit the workflow; list it in out_of_scope_needs (M6 adds it).`,
  criteria: [
    'Schema file + exactly one new migration that only CREATEs tables/indexes (reviewer reads the SQL); drizzle journal/snapshot consistent; nothing applied to a remote DB',
    'All routes require a valid API JWT; save conflict returns 409 with server copy; payload limits enforced',
    'Daily result submission is validated server-side by replaying the move list with solitaire-core against the certified seed; forged/invalid results are rejected (tested)',
    'Account deletion removes every solitaire row for the user (tested)',
    'Privacy and support pages exist under apps/web/app/solitaire; privacy policy source in docs-public/legal; internal architecture doc and OpenAPI entries added',
    'packages/api solitaire tests pass; api and db typecheck show no new errors vs baseline; apps/web builds (or fails only with a baseline-recorded pre-existing error)',
  ],
  checks: [...API_CHECKS, 'ls packages/db/migrations | tail -3', 'cat $(ls -d packages/db/migrations/0015* 2>/dev/null | head -1) 2>/dev/null | head -80'],
}

const M5 = {
  id: 'M5', phase: 'M5 Online client', title: 'Online support in the app: guest + Apple/Google linking, cloud sync, leaderboard, deletion',
  commit: 'feat(solitaire): optional sign-in, cloud save sync and daily leaderboard [28-web-solitaire/M5]',
  owns: ['apps-games/solitaire/src', 'apps-games/solitaire/test', 'apps-games/solitaire/e2e', 'apps-games/solitaire/.env.example', 'apps-games/solitaire/vite.config.ts', 'apps-games/solitaire/capacitor.config.ts', KB],
  task: `Add optional online features to the app, adapting apps-games/chess/src/online (net/firebase-identity.ts, account*.ts, session.ts) into apps-games/solitaire/src/online (copy and adapt; do not import from chess).
- API base URL and Firebase web config come from VITE_* env exactly like chess (document them in .env.example); the default production base points at the live backend the same way chess does.
- Firebase anonymous guest -> API JWT exchange -> optional Sign in with Apple / Google via linking (same uid upgrade as chess); sign out; account screen with display name; "Delete account" (calls DELETE, clears local online state, keeps offline progress unless the user chooses to wipe).
- Cloud save sync: offline-first; local save is the source of truth while offline; sync on start/resume/after games when online and signed in; revision-based conflict handling against the M4 API (merge stats by max/union where safe, otherwise ask the user which copy to keep); never block play on network.
- Daily leaderboard: submit daily results (move list) when online; queue and retry when offline; leaderboard view per variant with own rank.
- Network failures must never break gameplay; all online UI hidden/disabled gracefully when env config is missing.
- Tests: sync conflict cases, offline queue, auth state transitions (mock Firebase and fetch), app works with network disabled (e2e with offline context).`,
  criteria: [
    'With network disabled or no env config, the full game works and no online UI blocks play (tested, incl. an offline e2e)',
    'Guest -> Apple/Google linking keeps the same uid, mirroring chess; sign out and delete account work against the M4 API contract (tested with mocks)',
    'Cloud save sync uses the M4 revision/409 contract; conflict and offline-queue logic covered by tests',
    'Daily results are submitted with move lists, queued offline and retried; leaderboard screen shows top N and own rank',
    'Env vars documented in .env.example; no secrets committed; app typecheck, tests, build and biome pass',
  ],
  checks: [...APP_CHECKS, 'cd apps-games/solitaire && bunx playwright test 2>&1 | tail -40', 'git -C ' + WT + ' grep -nE "AIza|sk-[A-Za-z0-9]{20}|BEGIN PRIVATE KEY" -- apps-games/solitaire || echo NO_SECRETS'],
}

const M6 = {
  id: 'M6', phase: 'M6 Release', title: 'Native packaging, brand assets, CI job, store copy, docs, final repo-wide checks',
  commit: 'chore(solitaire): capacitor projects, brand assets, store copy and release docs [28-web-solitaire/M6]',
  owns: ['apps-games/solitaire', '.github/workflows/web-games-ci.yml', 'scripts/games/web-games-ci-workflow.test.ts', 'docs-public/legal/solitaire-privacy-policy.md', 'docs-internal/gaming', EPIC, 'tasks/STATUS.md', KB],
  task: `Make the game release-ready like chess (epic 25 task 07/08 and epic 26 M6).
- Capacitor: capacitor.config.ts (appId app.w3dev.solitaire, appName from brand.ts), add android and ios projects (bunx cap add android / ios) and run cap sync; portrait-first with landscape allowed on tablets.
- Brand assets: render icon foreground/background and splash (light/dark) from resources/icon.png with scripts like chess (scripts/render-brand-sources.ts, brand:assets); iOS app icon set.
- CI: add a solitaire API test step/job to .github/workflows/web-games-ci.yml if M4 listed it (mirror chess_api), and make sure the CI workflow test still passes.
- Store copy: ${KB}/store-listing.md fully filled (short/long description, keywords, category, content rating answers, data safety answers reflecting optional online features, privacy URL path /solitaire/privacy) and a release test like apps-games/chess/test/release/storeListing.test.ts.
- Docs: docs-internal/gaming entry for the game (how to run, env vars, architecture, art pipeline); update ${EPIC}/STATUS.md and tasks/STATUS.md (epic 28 built, awaiting owner QA); knowledge base fully up to date (open questions: brand name confirmation, migration apply on deploy, store accounts).
- Run the full repo checks listed below and fix anything new.`,
  criteria: [
    'android and ios Capacitor projects exist and "bun run cap:sync" succeeds; icons/splash generated from the accepted icon (or the code fallback if art was not accepted)',
    'store-listing.md is complete and a release test checks it; data safety answers match the online features actually built',
    'web-games-ci.yml covers solitaire (paths + API tests if needed) and the CI workflow test passes',
    'docs-internal/gaming entry, epic 28 STATUS and tasks/STATUS.md updated; knowledge base reflects every decision and lists open questions',
    'Repo-wide: bun run check, bun run typecheck, web-games:test, web-games:build and the registry tests pass (or fail only with baseline-recorded pre-existing errors)',
  ],
  checks: [...FULL_CHECKS, 'cd apps-games/solitaire && bun run cap:sync 2>&1 | tail -15'],
}

// ---------------- Run ----------------
const START = args && args.startAt
if (START === 'M6') {
  BASELINE = JSON.stringify(args.baseline || [])
  report.push(...(args.priorReport || []))
  log('Starting at M6 with carried-over blocking findings')
  await runMilestone(M6, { initialBlocking: args.m6Blocking })
} else {
phase('M0 Preflight')
const pre = await agent(
  `Set up the worktree for the Solitaire epic. Run from ${REPO} (do not modify the main checkout's files or branch):
1) git -C ${REPO} fetch origin
2) If ${WT} already exists as a worktree on ${BRANCH}, reuse it. Else if local branch ${BRANCH} exists, "git -C ${REPO} worktree add ${WT} ${BRANCH}". Else "git -C ${REPO} worktree add -b ${BRANCH} ${WT} origin/main".
3) cd ${WT} && bun install --frozen-lockfile
4) Baseline (do not fix anything; record pass/fail + last ~20 lines each), all run inside ${WT}:
   - bun run check 2>&1 | tail -20   (then run "git -C ${WT} checkout -- ." ONLY IF this created changes, and "git -C ${WT} status --short" must be empty afterwards)
   - bun run typecheck 2>&1 | tail -30
   - bun run web-games:test 2>&1 | tail -30
   - bun run web-games:build 2>&1 | tail -20
   - cd packages/api && bun test 2>&1 | tail -30
   - cd apps/web && bun run build 2>&1 | tail -30
   - bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts 2>&1 | tail -20
5) Report HEAD sha, branch, the baseline, and problems. ok=true if the worktree exists on ${BRANCH} at origin/main with a clean status and bun install succeeded (baseline failures do not make ok false).`,
  { label: 'preflight', phase: 'M0 Preflight', model: 'haiku', schema: PREFLIGHT_SCHEMA },
)
if (!pre || !pre.ok) throw new Error(`Preflight failed: ${JSON.stringify(pre)}`)
BASELINE = JSON.stringify(pre.baseline.map((b) => ({ command: b.command, passed: b.passed, tail: b.passed ? '' : b.tail.slice(-600) })))
log(`Worktree ready at ${pre.head_sha} on ${pre.branch}`)

await runMilestone(M1)

// Rules core and art run in parallel (disjoint files).
await Promise.all([runMilestone(M2), runMilestone(ART)])

// App and backend run in parallel (disjoint files; only M4 may touch bun.lock).
await Promise.all([runMilestone(M3), runMilestone(M4)])

await runMilestone(M5)
await runMilestone(M6)
}

phase('Final review')
const finalChecks = await agent(
  `In ${WT}, run each command from the worktree root and report pass/fail with the last ~25 lines. Do not edit files.\n${[...FULL_CHECKS, 'cd apps-games/solitaire-core && bun run verify', 'cd packages/api && bun test src/games/solitaire 2>&1 | tail -40', 'cd apps-games/solitaire && bunx playwright test 2>&1 | tail -40', 'git status --short'].map((c) => `- ${c}`).join('\n')}`,
  { label: 'final checks', phase: 'Final review', model: 'haiku', schema: CHECK_SCHEMA },
)
const finalReview = await agent(
  `${CTX}\n\nFinal independent review of the WHOLE epic 28 result in ${WT}: "git -C ${WT} log --oneline origin/main..HEAD" and full diff "git -C ${WT} diff origin/main...HEAD". Review only, do not edit.
Check against the owner's original request: (1) Klondike + Spider + FreeCell pack, (2) full-fledged like chess, (3) art from Codex/existing tools with code-drawn cards, (4) offline-first with online support that is safe to deploy on the live backend, (5) delivered from a worktree as a PR.
Look for problems that only appear when milestones combine: client/server contract mismatches (save revision/409, daily result payload, leaderboard), replay validation disagreeing with the client's move encoding, offline mode making network calls, migration not matching schema or not additive, secrets committed, art paths broken, registry/CI gaps, build or test failures, any resemblance to an existing solitaire product's brand/look. Run the suites and builds you need yourself.
Baseline pre-existing failures: ${BASELINE}
Haiku final checks: ${JSON.stringify(finalChecks)}
Milestone results: ${JSON.stringify(report)}
Minor findings so far: ${JSON.stringify(minorFindings)}`,
  { label: 'final review', phase: 'Final review', model: 'opus', schema: REVIEW_SCHEMA },
)
if (finalReview) minorFindings.push(...(finalReview.minor || []).map((x) => `final: ${x}`))

let ship = null
if (finalReview && finalReview.pass && finalReview.blocking.length === 0) {
  phase('Ship')
  ship = await agent(
    `In ${WT}:
1) "git fetch origin" then "git merge --no-edit origin/main" (never rebase or force). If there are conflicts, run "git merge --abort" and report pr_url="" with the conflict list in output; stop.
2) If the merge brought new commits, run "cd apps-games/solitaire && bun run typecheck && bun run test" and "bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts"; if they fail, report and stop without pushing.
3) "git push -u origin ${BRANCH}" (normal push; hooks must run).
4) Create the PR against main: load the tool via ToolSearch("select:mcp__t3-code__pull_request_create") and call pull_request_create({head: "${BRANCH}", base: "main", title, body}); if unavailable, use "gh pr create --base main --head ${BRANCH} --title ... --body-file <file>". If a PR for the branch already exists ("gh pr view ${BRANCH} --json url"), reuse it.
Title: "feat(solitaire): Solitaire pack web game - Klondike, Spider, FreeCell [epic 28]"
Body (markdown): summary of the game; milestones with commit shas from ${JSON.stringify(report)}; owner actions before release: confirm brand name (see .agents/games/solitaire/open-questions.md), apply the new additive DB migration on deploy, set VITE_* env for the solitaire client, browser QA; the minor findings ${JSON.stringify(minorFindings)}. Do not merge.
Report the pushed sha and the PR URL.`,
    { label: 'push + PR', phase: 'Ship', model: 'haiku', schema: { type: 'object', properties: { pushed_sha: { type: 'string' }, pr_url: { type: 'string' }, output: { type: 'string' } }, required: ['pushed_sha', 'pr_url', 'output'] } },
  )
} else {
  log('Final review did not pass; not pushing. See blocking findings in the result.')
}

return {
  worktree: WT,
  branch: BRANCH,
  milestones: report,
  finalReview,
  ship,
  minorFindings,
}
