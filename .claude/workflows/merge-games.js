export const meta = {
  name: 'merge-games',
  description: 'Five original swipe-merge web games (Tide Tiles, Hex Hive, Drop & Fuse, Merge Trails, Element Forge) with chess-style sign-in, delivered as a gh stack of PRs; TestFlight only after owner approval',
  whenToUse: 'Epic 29. args.mode="build" (default): shared base + 5 games to "TestFlight-ready", Opus gate per milestone, stacked PRs. args.mode="testflight" with args.games=[slugs] (and optional args.names={slug:"Store Name"}) after the owner approves.',
  phases: [
    { title: 'B0 Preflight', model: 'haiku' },
    { title: 'B1 Shared scaffold', model: 'sonnet' },
    { title: 'B2 Arcade backend', model: 'sonnet' },
    { title: 'B3 Arcade online client', model: 'sonnet' },
    { title: 'Game worktrees', model: 'haiku' },
    { title: 'G1 Rules core', model: 'sonnet' },
    { title: 'G2 Playable app', model: 'sonnet' },
    { title: 'G3 Art', model: 'sonnet' },
    { title: 'G4 Online wiring', model: 'sonnet' },
    { title: 'G5 Web QA', model: 'sonnet' },
    { title: 'G6 iOS packaging', model: 'sonnet' },
    { title: 'Final review', model: 'opus' },
    { title: 'Ship stack', model: 'sonnet' },
    { title: 'TestFlight', model: 'sonnet' },
  ],
}

// ---------------------------------------------------------------- constants
const A = args || {}
const MODE = A.mode || 'build'
const REPO = '/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge'
const WT_ROOT = '/Users/ashutosh/Dev/W3DevMobile/aqf-wt'
const DAY = A.date || '2026-12-13'
const EPIC = 'tasks/epics/29-merge-games'
const EPIC_TAG = '29-merge-games'
const ART_ROOT = '/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/merge-games'
const IMAGE_GEN = '/Users/ashutosh/.nvm/versions/node/v22.12.0/bin/image-gen'
const ART_DRY_RUN = `${REPO}/.agents/resources/2026-12-13/merge-games-art-dry-run/README.md`
const BASE = { slug: 'base', wt: `${WT_ROOT}/merge-games-base`, branch: 'feat/merge-games/base' }
const TEAM = '54GU9HH6YU'
const FIREBASE_PROJECT = 'w3dev-games'

const GAMES = [
  {
    slug: 'tide-tiles', name: 'Tide Tiles', port: 4031, apiPort: 4131,
    pitch: 'Classic 4x4 swipe-to-slide merge (equal tiles merge into the next tier, one new tile spawns per move from a seeded RNG). Twist: every 8 swipes the tide rises one row from the bottom (max 2 rows). Tiles under water are frozen: they cannot move or merge and block sliding. Merging a tile of tier >= 6 makes the tide recede one row and thaws those tiles. Game over when no legal move exists.',
    mechanic: 'tide rise cadence, frozen tiles block movement and cannot merge, recede on a big merge, thaw order, game-over with frozen rows',
  },
  {
    slug: 'hex-hive', name: 'Hex Hive', port: 4032, apiPort: 4132,
    pitch: 'Swipe merge on a hexagonal board of radius 2 (19 cells, axial coordinates). Six slide directions: swipe angle bucketed into 60-degree sectors; keyboard Q W E A S D. Equal tiles merge once per move, one seeded spawn per move. Honeycomb visual theme (original).',
    mechanic: '6-direction sliding and merge order on hex lines of different lengths, swipe-angle to direction mapping, spawn only on empty cells, game over detection on hex board',
  },
  {
    slug: 'drop-fuse', name: 'Drop & Fuse', port: 4033, apiPort: 4133,
    pitch: 'Tap-to-drop merge: 5 columns x 7 rows. The next tile (with a 2-tile preview queue from a seeded RNG) is dropped into the tapped column. Equal tiles touching orthogonally fuse into one tile of the next tier at the landing cell, gravity settles, and fusing repeats as chain reactions with a combo multiplier. Game over when a drop would overflow a column.',
    mechanic: 'gravity, multi-neighbour fuse (3+ equal tiles fuse in one step and jump tiers accordingly), chain reactions and combo scoring, preview queue determinism, overflow game over',
  },
  {
    slug: 'merge-trails', name: 'Merge Trails', port: 4034, apiPort: 4134,
    pitch: 'Level-based sliding-merge puzzle campaign: 40 handcrafted levels on 4x4 and 5x5 boards with obstacles: ice (breaks when a merge happens next to it), stones (immovable), locks (opened when a key tile merges into them). Goals per level: reach tier X, clear all ice, or reach a score within N moves; 1-3 stars. Plus endless mode and a seeded daily board.',
    mechanic: 'ice/stone/lock rules, goal evaluation, move limits, star thresholds, every one of the 40 levels proven solvable by a bounded solver script',
  },
  {
    slug: 'element-forge', name: 'Element Forge', port: 4035, apiPort: 4135,
    pitch: 'Sliding merge on 4x4 where tiles are an original chain of 12 materials instead of numbers (e.g. pebble -> sand -> glass -> lens -> prism -> crystal -> ... ; the M1 agent finalises the chain). Collection book of discovered elements. A seeded catalyst tile appears every 25 moves; merging any tile with the catalyst upgrades it one tier.',
    mechanic: 'element chain order and names as data, catalyst spawn cadence and upgrade rule, discovery tracking, game over',
  },
]
const gameBySlug = Object.fromEntries(GAMES.map((g) => [g.slug, g]))
for (const g of GAMES) {
  g.wt = `${WT_ROOT}/merge-${g.slug}`
  g.branch = `feat/merge-games/${g.slug}`
  g.core = `apps-games/${g.slug}-core`
  g.app = `apps-games/${g.slug}`
  g.kb = `.agents/games/${g.slug}`
  g.epicDir = `${EPIC}/${g.slug}`
  g.apiTest = `packages/api/src/games/arcade/__tests__/${g.slug}.test.ts`
  g.bundle = `app.w3dev.${g.slug.replace(/-/g, '')}`
  g.evid = `.agents/resources/${DAY}/merge-games/${g.slug}`
  g.art = `${ART_ROOT}/${g.slug}`
}

const CTX = `
REPO: AI-GenApps/amber-quantum-forge. The main checkout ${REPO} has unrelated uncommitted changes: NEVER edit files there, never switch its branch. Work only in the worktree named in your task. Never force-push, never use --no-verify, never run db:push / db:migrate against any remote database, never change Vercel env vars, never deploy.
EPIC 29 "merge games": five ORIGINAL swipe/drop-merge web games built like chess (apps-games/chess + chess-core is the reference: Vite + Preact 11 + Capacitor 8 on the shared kit apps-games/web-kit @web-games/kit). Read chess code before writing yours and reuse its patterns; never modify chess or web-kit files (copy/adapt instead).
SHARED BASE (branch ${BASE.branch}): @web-games/arcade-contract (apps-games/arcade-contract: pure types + contract every game core implements), @web-games/arcade-online (apps-games/arcade-online: Firebase guest -> Apple/Google linking adapted from apps-games/chess/src/online/net/firebase-identity.ts, API JWT exchange, cloud save sync, daily leaderboard client, account deletion, Preact account/leaderboard components), generic backend packages/api/src/games/arcade + packages/db/src/schema-arcade.ts, legal pages apps/web/app/arcade/[game]. Each game lives in apps-games/<slug>-core (@web-games/<slug>-core, headless) and apps-games/<slug> (@web-games/<slug>).
GAMES: ${GAMES.map((g) => `${g.slug} ("${g.name}", bundle ${g.bundle}): ${g.pitch}`).join('\n')}
OWNER DECISIONS (final, do not re-ask):
- Stack: web (like chess). Delivery: worktrees + a linear gh stack of PRs (base, then one PR per game). Nothing is merged by agents.
- v1 scope: full game + sign-in like chess (Firebase guest, Apple/Google linking), cloud save sync, seeded daily board with a server-validated leaderboard (server replays the move list with the game core), account deletion, privacy/support pages. No ads, no IAP, no analytics.
- Offline-first: every game is fully playable with no network; online UI hides gracefully without env config.
- Originality: do not copy the name, look, art, text or animations of any existing game or brand (never call anything "2048", "Threes" or similar, never imitate their tile colours/fonts). Original palettes, original celebration effects.
- Art: Codex image generation first (${IMAGE_GEN}), OpenArt via the executor-dezi MCP as fallback when Codex output is rejected. Exact commands are in ${ART_DRY_RUN}. No stock/downloaded images; no text/logos/watermarks in generated art.
- Brand: each game proposes three original store names; the working name is used via a single source of truth (apps-games/<slug>/src/brand.ts); the owner confirms names at the approval gate.
- TestFlight upload ONLY in mode "testflight" after the owner approves. In build mode nothing is uploaded and no Apple/Firebase resources are created.
REPO RULES: bun 1.4.3. Pre-commit hooks run check:max-lines (keep files short; split modules), banned deps, doc-path checks, mintlify validation of staged docs, lint-staged. If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-501-mintlify@latest and retry. Evidence (screenshots, logs) is committed under .agents/resources/${DAY}/merge-games/<slug>/<milestone>/ inside the worktree, never /tmp. Keep .agents/games/<slug>/ (README, product.md, store-listing.md, assets-index.md, decisions-log.md, open-questions.md) updated with every decision. Internal docs in docs-internal/, public docs in docs-public/.
PRE-EXISTING FAILURES: B0 records a baseline on origin/main. A failure in the baseline and unrelated to this epic is not blocking; anything new is.
`

// ---------------------------------------------------------------- schemas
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
    last_migration: { type: 'string' },
    baseline: { type: 'array', items: { type: 'object', properties: { command: { type: 'string' }, passed: { type: 'boolean' }, tail: { type: 'string' } }, required: ['command', 'passed', 'tail'] } },
    problems: { type: 'array', items: { type: 'string' } },
  },
  required: ['ok', 'head_sha', 'branch', 'last_migration', 'baseline', 'problems'],
}
const SIMPLE_SCHEMA = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, output: { type: 'string' } },
  required: ['ok', 'output'],
}

// ---------------------------------------------------------------- concurrency
function makeSem(n) {
  let active = 0
  const q = []
  return async (fn) => {
    if (active >= n) await new Promise((r) => q.push(r))
    else active++
    try {
      return await fn()
    } finally {
      const next = q.shift()
      if (next) next()
      else active--
    }
  }
}
const SONNET = makeSem(4) // owner rule: at most 4 Sonnet agents at once
const OPUS = makeSem(3)
const XCODE = makeSem(1) // one Xcode build/archive at a time
function run(prompt, opts) {
  if (opts.model === 'sonnet') return SONNET(() => agent(prompt, opts))
  if (opts.model === 'opus') return OPUS(() => agent(prompt, opts))
  return agent(prompt, opts)
}
const gitLocks = {}
function withGitLock(key, fn) {
  const prev = gitLocks[key] || Promise.resolve()
  const p = prev.then(fn, fn)
  gitLocks[key] = p.catch(() => {})
  return p
}

const minorFindings = []
const report = []
let BASELINE = '[]'

// ---------------------------------------------------------------- milestone runner
function ownedBlock(m) {
  return `FILES YOU OWN (edit nothing else; other agents may be editing other paths in parallel):\n- ${m.owns.join('\n- ')}\nIf you need a change outside these paths, do NOT make it: list it in out_of_scope_needs.${m.parallel ? '\nA parallel agent is active in this worktree: do NOT run repo-wide "bun run check" (it rewrites other agents\' files); use "bunx biome check --write <your owned paths>". Do not add or change dependencies unless bun.lock is in your owned list.' : ''}`
}

const scopeNeeds = []

// Commit a reviewed milestone. A hook-fix (if needed) is re-reviewed by Opus before the retry commit.
async function commitMilestone(m, ctx, round, review) {
  const P = m.phase
  const label = `${ctx.slug}:${m.id}`
  const evid = `${ctx.evid}/${m.id}`
  const stagePaths = [...m.owns, evid]
  const commitPrompt = (attempt) =>
    `In ${ctx.wt}: FIRST run "git log --format='%H %s' -60"; if a commit whose subject is exactly the message below already exists, do nothing else and report committed=true with that sha. Otherwise stage ONLY these paths (and new files under them), skipping any that do not exist: ${stagePaths.join(' ')}. Use "git add -- <paths>". Never stage other paths. Then commit with message:\n"${m.commit}"\nRun the commit normally (hooks must run; never --no-verify). If ONLY commitlint rejects the message (e.g. subject-case), lowercase the offending words in the subject, keep the [${EPIC_TAG}/...] tag, and retry once. If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-501-mintlify@latest and retry once. If any other hook fails, report its output and committed=false. Report the new HEAD sha.${attempt ? `\n(Retry ${attempt} after a hook fix.)` : ''}`
  let commit = await withGitLock(ctx.wt, () =>
    run(commitPrompt(0), { label: `${label} commit`, phase: P, model: 'haiku', effort: 'low', schema: COMMIT_SCHEMA }),
  )
  for (let attempt = 1; attempt <= 2 && (!commit || !commit.committed); attempt++) {
    log(`${label}: commit hook failed, fixing (attempt ${attempt})`)
    const fix = await withGitLock(ctx.wt, () =>
      run(
        `${CTX}\n\nWORKTREE: ${ctx.wt}. The pre-commit hook blocked the commit for milestone ${label}. Hook output:\n${commit && commit.output}\n\nFix the cause WITHOUT changing behaviour (split an over-long file into a new module and re-export; fix lint errors; fix doc frontmatter). Stay inside these paths: ${stagePaths.join(', ')}. Then run the failing hook script(s) and the milestone's typecheck/tests until they pass. Do not commit, do not use --no-verify.`,
        { label: `${label} hook fix ${attempt}`, phase: P, model: 'sonnet', schema: IMPL_SCHEMA },
      ),
    )
    const recheck = await run(
      `Review ONLY the hook-fix changes for milestone ${label} in ${ctx.wt} (review only, no edits): "git -C ${ctx.wt} diff -- ${stagePaths.join(' ')}" compared with the already-approved intent. Confirm behaviour is unchanged (pure refactor/lint/doc fixes) and the milestone's tests still pass (run them). Fixer claims: ${JSON.stringify(fix)}. pass=false if the fix changed behaviour or broke tests.`,
      { label: `${label} hook-fix review`, phase: P, model: 'opus', schema: REVIEW_SCHEMA },
    )
    if (!recheck || !recheck.pass) throw new Error(`${label}: hook fix rejected by review: ${JSON.stringify(recheck && recheck.blocking)}`)
    commit = await withGitLock(ctx.wt, () =>
      run(commitPrompt(attempt), { label: `${label} commit retry ${attempt}`, phase: P, model: 'haiku', effort: 'low', schema: COMMIT_SCHEMA }),
    )
  }
  if (!commit || !commit.committed) throw new Error(`${label}: commit failed: ${commit && commit.output}`)
  report.push({ slug: ctx.slug, milestone: m.id, sha: commit.sha, fixRounds: round, criteria: review.criteria.map((c) => ({ criterion: c.criterion, met: c.met })) })
  log(`${label}: passed review (fix rounds: ${round}), committed ${commit.sha.slice(0, 8)}`)
  return commit
}

// Implement -> check -> Opus review -> fix (max 2 rounds) -> commit. With opts.deferCommit, returns a thunk that commits.
async function runMilestone(m, ctx, opts) {
  const P = m.phase
  const label = `${ctx.slug}:${m.id}`
  const evid = `${ctx.evid}/${m.id}`
  log(`${label}: implementing`)
  const impl = await run(
    `${CTX}\n\nWORKTREE: ${ctx.wt} (branch ${ctx.branch}). Run every command inside it.\n${ctx.gameBrief || ''}\n# Milestone ${label}: ${m.title}\n${m.task}\n\n${ownedBlock(m)}\n\nACCEPTANCE CRITERIA (an Opus reviewer checks each one against the real code and by running commands, not against your summary):\n- ${m.criteria.join('\n- ')}\n\nBaseline of pre-existing check results on origin/main: ${BASELINE}\nRun the checks yourself before finishing. Do not commit; the orchestrator commits after review. Save evidence under ${ctx.wt}/${evid}/.`,
    { label: `${label} implement`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA },
  )
  if (!impl) throw new Error(`${label}: implementer returned nothing`)
  let last = impl
  const noteNeeds = (r) => {
    if (r && r.out_of_scope_needs && r.out_of_scope_needs.length) {
      scopeNeeds.push(...r.out_of_scope_needs.map((x) => `${label}: ${x}`))
      log(`${label}: out-of-scope needs: ${r.out_of_scope_needs.join(' | ').slice(0, 300)}`)
    }
  }
  noteNeeds(impl)
  for (let round = 0; round <= 2; round++) {
    const checks = await run(
      `In ${ctx.wt}, run each command below from the worktree root (each in a fresh shell starting at ${ctx.wt}) and report pass/fail with the last ~25 lines of output for each. Do not edit any file. Report only what the output shows.\n${m.checks.map((c) => `- ${c}`).join('\n')}`,
      { label: `${label} checks r${round}`, phase: P, model: 'haiku', effort: 'low', schema: CHECK_SCHEMA },
    )
    const review = await run(
      `${CTX}\n\nYou are the independent Opus reviewer for milestone ${label}: ${m.title}, in worktree ${ctx.wt} (branch ${ctx.branch}). You REVIEW ONLY; do not edit files.\n${ctx.gameBrief || ''}\nOriginal task:\n${m.task}\n\nAcceptance criteria:\n- ${m.criteria.join('\n- ')}\n\nScope of this milestone (only these paths belong to it): ${m.owns.join(', ')}\nInspect the real output yourself: "git -C ${ctx.wt} status --short -- <paths>", "git -C ${ctx.wt} diff -- <paths>", read new untracked files, read the code, re-run the commands you need (tests, builds, scripts). Evidence folder: ${ctx.wt}/${evid}/ (open images with Read and judge them yourself).\nBaseline of pre-existing failures (not blocking if unrelated): ${BASELINE}\nA Haiku agent ran these checks (verify anything suspicious yourself): ${JSON.stringify(checks)}\nThe implementer claims (do not trust without checking): ${JSON.stringify(last)}\nKnown out-of-scope needs the implementer could not make (files owned by another milestone/branch): ${JSON.stringify((last && last.out_of_scope_needs) || [])}. These are NOT blocking by themselves; block only if an acceptance criterion of THIS milestone cannot be met without them, and say so explicitly.\n\nAlso check against the owner's original request: original 2048-like games (no copying of any existing game or brand), web stack like chess, sign-in like chess, offline-first, delivered as stacked PRs, TestFlight only after approval.\nRate each finding: BLOCKING = an acceptance criterion is not met, or something is wrong, broken, insecure, non-additive in a migration, infringing, or untested where tests were required. MINOR = style or small improvement. pass=true only if every criterion is met with evidence and there are no blocking findings.`,
      { label: `${label} review r${round}`, phase: P, model: 'opus', schema: REVIEW_SCHEMA },
    )
    if (!review) throw new Error(`${label}: reviewer returned nothing`)
    minorFindings.push(...(review.minor || []).map((x) => `${label}: ${x}`))
    if (review.pass && review.blocking.length === 0) {
      const doCommit = () => commitMilestone(m, ctx, round, review)
      if (opts && opts.deferCommit) return { review, impl: last, doCommit }
      const commit = await doCommit()
      return { review, commit, impl: last }
    }
    if (round === 2) {
      report.push({ slug: ctx.slug, milestone: m.id, failed: true, blocking: review.blocking })
      throw new Error(`${label}: blocking findings remain after 2 fix rounds: ${JSON.stringify(review.blocking)}`)
    }
    log(`${label}: ${review.blocking.length} blocking finding(s), fix round ${round + 1}`)
    last = await run(
      `${CTX}\n\nWORKTREE: ${ctx.wt} (branch ${ctx.branch}).\n${ctx.gameBrief || ''}\n# Fix round ${round + 1} for milestone ${label}: ${m.title}\nOriginal task:\n${m.task}\n\nAcceptance criteria:\n- ${m.criteria.join('\n- ')}\n\nThe Opus reviewer found these BLOCKING problems; fix all of them, with tests where relevant:\n${JSON.stringify(review.blocking, null, 2)}\n\n${ownedBlock(m)}\nRun the checks yourself. Do not commit.`,
      { label: `${label} fix r${round + 1}`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA },
    )
    if (!last) throw new Error(`${label}: fixer returned nothing`)
    noteNeeds(last)
  }
}

// ---------------------------------------------------------------- check sets
const REGISTRY_CHECKS = [
  'bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts scripts/games/affected.test.ts scripts/games/codegen.test.ts 2>&1 | tail -40',
  'bunx biome check apps-games scripts/games 2>&1 | tail -30',
]
const API_CHECKS = [
  'bunx biome check packages/api/src/games/arcade packages/db/src apps/web/app/arcade 2>&1 | tail -30',
  'cd packages/api && bun test src/games/arcade 2>&1 | tail -60',
  'cd packages/api && bunx tsc --noEmit 2>&1 | tail -40',
  'cd packages/db && bunx tsc --noEmit 2>&1 | tail -20',
  'cd apps/web && bun run build 2>&1 | tail -40',
]
const FULL_CHECKS = [
  'bun run check 2>&1 | tail -30',
  'bun run typecheck 2>&1 | tail -40',
  'bun run web-games:test 2>&1 | tail -40',
  'bun run web-games:build 2>&1 | tail -40',
  ...REGISTRY_CHECKS,
]
const coreChecks = (g) => [
  `cd ${g.core} && bun run typecheck && bun run test:coverage 2>&1 | tail -40`,
  `bunx biome check ${g.core} 2>&1 | tail -20`,
  `grep -rnE "document\\.|window\\.|fetch\\(" ${g.core}/src | head -20; echo "(empty above = no DOM/network)"`,
  `cd packages/api && bun test ${g.apiTest.replace('packages/api/', '')} 2>&1 | tail -30`,
]
const appChecks = (g) => [
  `cd ${g.app} && bun run typecheck && bun run test 2>&1 | tail -40`,
  `cd ${g.app} && bun run build 2>&1 | tail -30`,
  `bunx biome check ${g.app} 2>&1 | tail -20`,
]

// ---------------------------------------------------------------- base milestones
const BASE_OWNS_SCAFFOLD = [
  'apps-games/arcade-contract', 'apps-games/arcade-online',
  ...GAMES.flatMap((g) => [g.core, g.app, g.kb]),
  'scripts/games', 'knip.json', '.github/workflows/web-games-ci.yml', 'bun.lock', 'package.json',
  EPIC, 'tasks/STATUS.md', 'packages/api/package.json', 'docs-internal/gaming',
]
const B1 = {
  id: 'B1', phase: 'B1 Shared scaffold', title: 'Contract package, online package skeleton, 5 game skeletons, registry, CI, epic 29 plan, knowledge bases',
  commit: `feat(merge-games): scaffold arcade contract, online package and five merge game skeletons [${EPIC_TAG}/B1]`,
  owns: BASE_OWNS_SCAFFOLD,
  task: `Follow how chess was scaffolded (find its scaffold commit with "git log --oneline --diff-filter=A -- apps-games/chess/package.json", then "git show --stat <sha>" and read its diffs for scripts/games/*, knip.json, .github/workflows/web-games-ci.yml).
1) apps-games/arcade-contract (@web-games/arcade-contract, pure TS, zero runtime deps): types and docs for the contract EVERY game core implements: GAME_ID; Move type (serialisable); newGame(seed, options); applyMove(state, move) -> {state, events}; legalMoves/isOver; replay(seed, moves, options) -> {valid, finished, score, best, movesCount, reason?}; encodeMoves/decodeMoves (compact string, max 20 KB for a long game); SAVE_VERSION + validateSave(unknown) -> {ok, value|error}; dailySeed(utcDate: "YYYY-MM-DD") -> seed. Also the online API contract types (profile, save {revision, version, payload}, daily result submission {date, moves}, leaderboard response) used by both server and client. Unit tests for any helpers.
2) apps-games/arcade-online (@web-games/arcade-online): package skeleton only (package.json with ALL deps it will need: firebase, @capacitor-firebase/authentication, @capacitor/core, preact, @web-games/kit, @web-games/arcade-contract, same versions as chess; tsconfig; vitest; placeholder index). B3 fills it.
3) Five game skeletons, for each slug in GAMES: <slug>-core (package.json with test/typecheck/build scripts like chess-core and dependency on @web-games/arcade-contract; a STUB implementing the full contract that type-checks, with GAME_ID set, and a contract test) and <slug> app (copy chess's Vite + Preact + Capacitor shell; package.json with dev/build/test/typecheck/e2e/cap:sync scripts and EVERY dependency later milestones need: kit, arcade-online, its core, Capacitor plugins + @capacitor-firebase/authentication + firebase as chess, playwright, sharp for art conversion; vite dev port per game: ${GAMES.map((g) => `${g.slug}=${g.port}`).join(', ')}; src/brand.ts with the working name; minimal boot screen). Do NOT create android/ios native projects (G6 does).
   Every core package and arcade-contract also gets "@vitest/coverage-v8" as a devDependency pinned to the SAME version as the repo's vitest, and a "test:coverage" script (vitest run --coverage) so G1 can prove >= 90% coverage.
4) Add @web-games/arcade-contract and all five <slug>-core packages as dependencies of packages/api (like chess-core). Run bun install so bun.lock covers everything; later parallel milestones must never touch bun.lock.
5) Register all five games like chess: scripts/games/registry-games.ts (engine web, lifecycle concept, appId = bundle id ${GAMES.map((g) => g.bundle).join(', ')}), registry-types.ts GAME_IDS, fixtures/counts in registry-web.test.ts, web-games-ci-workflow.test.ts, affected.test.ts, codegen.test.ts; knip.json entries for every new package (for each game app include up front the entry/project globs later milestones add: e2e/**, scripts/**, playwright.config.ts, test/**, so knip never flags them); add every new folder to BOTH push and pull_request path filters in .github/workflows/web-games-ci.yml, plus an arcade API test step mirroring the chess API step.
6) ${EPIC}/: README (goal, architecture, stack order), STATUS.md, base milestone files B1-B3, and one folder per game ${EPIC}/<slug>/ with STATUS.md and one file per milestone G1-G6 (goal, owned files, acceptance criteria copied from this workflow). Game agents later only edit their own ${EPIC}/<slug>/ folder. Add epic 29 to tasks/STATUS.md.
7) For each game create .agents/games/<slug>/ (README, product.md with the pitch and owner decisions, store-listing.md skeleton, assets-index.md with the art slot list: app icon 1024 opaque, icon foreground transparent, splash 2732, key art 1600x1000, board backdrop 1290x2796, tile/piece set (transparent), daily medallion 512 transparent, store feature graphic 1024x500), decisions-log.md, open-questions.md) and a docs-internal/gaming/merge-games.md overview.`,
  criteria: [
    'apps-games/arcade-contract defines the full game-core contract and the online API types; it has no runtime deps and its tests pass',
    'apps-games/arcade-online exists with all needed deps declared; five <slug>-core packages implement the contract as type-checked stubs with GAME_ID set; five app skeletons build with vite on their assigned ports',
    'packages/api depends on arcade-contract and all five cores; bun install --frozen-lockfile succeeds',
    'All five games registered like chess (registry, types, knip); registry/CI/affected/codegen script tests pass with updated counts; CI path filters (push + pull_request) include every new folder and an arcade API test step exists',
    `${EPIC} has README, STATUS, B1-B3 files and a per-game folder with G1-G6 files; tasks/STATUS.md lists epic 29; each .agents/games/<slug>/ has all six knowledge-base files`,
    'No chess or web-kit file modified (git diff origin/main --stat shows none)',
  ],
  checks: [
    'bun install --frozen-lockfile 2>&1 | tail -5',
    ...REGISTRY_CHECKS,
    'cd apps-games/arcade-contract && bun run typecheck && bun run test 2>&1 | tail -20',
    `cd ${GAMES[0].core} && bun run test:coverage 2>&1 | tail -15`,
    'bunx knip 2>&1 | tail -30',
    ...GAMES.map((g) => `cd ${g.core} && bun run typecheck && bun run test 2>&1 | tail -10 && cd ../${g.slug} && bun run typecheck && bun run build 2>&1 | tail -10`),
    'git diff origin/main --stat -- apps-games/chess apps-games/chess-core apps-games/web-kit | tail -5; echo END',
  ],
}

const B2 = {
  id: 'B2', phase: 'B2 Arcade backend', title: 'Generic arcade backend: profiles, cloud saves, server-validated daily leaderboard, account deletion, legal pages, dev server',
  commit: `feat(api): arcade profiles, cloud saves, validated daily leaderboard and account deletion [${EPIC_TAG}/B2]`,
  parallel: true,
  owns: ['packages/api/src/games/arcade', 'packages/api/src/games/index.ts', 'packages/api/src/index.ts', 'packages/api/scripts/arcade-dev-server.ts', 'packages/db/src/schema-arcade.ts', 'packages/db/src/schema.ts', 'packages/db/src/index.ts', 'packages/db/migrations', 'apps/web/app/arcade', 'docs-public/legal/arcade-privacy-policy.md', 'docs-public/docs.json', 'docs-internal/architecture/arcade-online.md', 'docs-internal/openapi/api.yaml', 'docs-internal/docs.json'],
  task: `Implement ONE generic backend for all five games, modelled on packages/api/src/games/chess (routes, account deletion, mount in packages/api/src/index.ts) and packages/db/src/schema-chess.ts. Auth: existing Bearer API JWT from POST /api/auth/exchange; reuse the chess identity helper. Server types come from @web-games/arcade-contract.
- Tables (packages/db/src/schema-arcade.ts, re-exported like schema-chess): arcade_players (uid, game_id, display_name, created/updated; pk(uid, game_id)), arcade_saves (uid, game_id, revision int, save_version int, payload jsonb, updated_at; pk(uid, game_id)), arcade_daily_results (uid, game_id, date, seed, moves text, score, best, moves_count, created_at; unique(uid, game_id, date); index for leaderboard by (game_id, date, score desc)).
- Migration: generate ONE new migration with drizzle-kit generate (next number after the last existing one), ADDITIVE ONLY (CREATE TABLE / CREATE INDEX; no ALTER/DROP of existing objects); drizzle meta journal/snapshot consistent. Never apply to any remote DB.
- Game registry packages/api/src/games/arcade/registry.ts mapping game_id -> core module for the five <slug>-core packages (they are stubs now; each game fills its core later without touching this file). Unknown game_id -> 404.
- Routes under /api/games/arcade/:gameId: GET/PUT profile; GET/PUT save (optimistic concurrency: client sends baseRevision; 409 with server copy on conflict; payload size limit; validated with the core validateSave); POST daily (server derives seed = core.dailySeed(date), only today or yesterday UTC accepted, runs core.replay(seed, decodeMoves(moves)); rejects invalid, unfinished-when-required, duplicate, absurd move counts; stores score from the REPLAY, never from the client); GET daily leaderboard (top 50 + caller rank). DELETE /api/games/arcade/:gameId/account and DELETE /api/games/arcade/account (all games) mirroring chess deletion.
- Tests (bun test, follow how chess API tests get a database; never a remote DB) using a test-only fake core injected into the registry: auth required, unknown game 404, validation, 409 conflict, forged daily result rejected because replay disagrees, score taken from replay, leaderboard ordering, deletion completeness. Each game will add packages/api/src/games/arcade/__tests__/<slug>.test.ts later; create the __tests__ folder with a README note.
- packages/api/scripts/arcade-dev-server.ts: local API for e2e like chess-dev-server.ts (pglite or the chess approach), port from env ARCADE_API_PORT, fake-auth support matching chess E2E.
- Legal: apps/web/app/arcade/[game]/privacy and /support pages (legal-page pattern from apps/web/app/chess), text from docs-public/legal/arcade-privacy-policy.md; only the five game ids are valid (others 404). Internal doc docs-internal/architecture/arcade-online.md; OpenAPI entries in docs-internal/openapi/api.yaml. Register the new public page in docs-public/docs.json (like the chess privacy policy entry) and the internal doc in docs-internal/docs.json.`,
  criteria: [
    'Schema file + exactly one new migration that only CREATEs tables/indexes (reviewer reads the SQL); journal/snapshot consistent; nothing applied to any remote DB',
    'All routes require a valid API JWT; unknown gameId 404; save conflict returns 409 with server copy; payload limits enforced',
    'Daily submissions are validated by replaying the move list with the game core against the server-derived daily seed; stored score comes from the replay; forged results rejected (tested)',
    'Per-game and all-games account deletion remove every arcade row for the user (tested)',
    'arcade-dev-server.ts starts a local API usable by Playwright with fake auth',
    'Privacy/support pages for the five games under apps/web/app/arcade; privacy policy source in docs-public/legal; internal doc and OpenAPI entries added',
    'arcade API tests pass; api/db typecheck show no new errors vs baseline; apps/web builds (or fails only with a baseline-recorded pre-existing error)',
  ],
  checks: [...API_CHECKS, 'ls packages/db/migrations | tail -4', 'cat $(ls -t packages/db/migrations/*.sql | head -1) | head -80'],
}

const B3 = {
  id: 'B3', phase: 'B3 Arcade online client', title: 'Shared online client: Firebase guest + Apple/Google linking, JWT exchange, cloud sync, daily submit queue, leaderboard + account UI',
  commit: `feat(merge-games): shared arcade online client with sign-in, cloud sync and leaderboard [${EPIC_TAG}/B3]`,
  parallel: true,
  owns: ['apps-games/arcade-online/src', 'apps-games/arcade-online/test', 'apps-games/arcade-online/README.md'],
  task: `Fill apps-games/arcade-online by copying and adapting apps-games/chess/src/online (net/firebase-identity.ts with initializeAuth for WKWebView, auth.ts exchange/refresh/reexchange, account linking of two logins) into a GENERIC module parameterised by gameId (do not import from chess). Talk to the B2 API contract from @web-games/arcade-contract (/api/games/arcade/:gameId/...).
- Config from VITE_* env exactly like chess (VITE_API_BASE_URL, VITE_FIREBASE_*, VITE_ONLINE_FAKE_AUTH for e2e); when config is missing, every online feature reports "unavailable" and never throws.
- Identity: Firebase anonymous guest -> API JWT; optional Sign in with Apple / Google via linking (same uid upgrade as chess); sign out; delete account (calls DELETE, clears local online state, keeps offline progress unless the user chooses to wipe).
- Cloud save sync: offline-first; local save is the source of truth offline; sync on start/resume/after a game; revision-based 409 handling with a pluggable merge(local, server) supplied by each game (default: keep the copy with more progress, ask the user when ambiguous); never blocks play.
- Daily: submit {date, encoded moves}; queue offline and retry with backoff; leaderboard fetch with own rank.
- Preact components using @web-games/kit UI: AccountSheet (sign-in buttons, linked providers, sign out, delete), LeaderboardView, SyncBadge. Each game mounts them with its gameId.
- Tests with mocked Firebase and fetch: auth state transitions, linking, 409 conflict merge, offline queue retry, missing config, deletion.`,
  criteria: [
    'Generic, gameId-parameterised module; no imports from chess; uses arcade-contract types that match B2 routes',
    'Guest -> Apple/Google linking keeps the same uid (mirrors chess); sign out and delete account implemented and tested with mocks',
    'Cloud sync uses revision/409 with a game-supplied merge; offline queue for daily results retries; all tested',
    'With no env config nothing throws and online UI reports unavailable (tested)',
    'AccountSheet, LeaderboardView, SyncBadge exist; typecheck, tests and biome pass for arcade-online',
  ],
  checks: ['cd apps-games/arcade-online && bun run typecheck && bun run test 2>&1 | tail -40', 'bunx biome check apps-games/arcade-online 2>&1 | tail -20', 'grep -rnE "from [\'\\"][^\'\\"]*chess" apps-games/arcade-online/src | head -10; echo "(empty above = no chess imports)"'],
}

// ---------------------------------------------------------------- game milestones
function gameMilestones(g) {
  const common = [g.kb, g.epicDir]
  return [
    {
      id: 'G1', phase: 'G1 Rules core', title: 'Headless rules implementing the arcade contract, daily seed, save schema, server replay test',
      commit: `feat(${g.slug}): headless rules, replay and save schema [${EPIC_TAG}/${g.slug}/G1]`,
      owns: [g.core, g.apiTest, ...common],
      task: `Replace the stub in ${g.core} with the real rules for "${g.name}". Pure TypeScript, no DOM, no network. Implement the full @web-games/arcade-contract: seeded deterministic RNG (reuse web-kit rng if suitable), immutable state, moves, legal moves, merge/spawn/score rules, game-over and win, undo (client-side, not part of replay), encode/decode moves, replay(), dailySeed(), versioned save schema with migration hook and validateSave().
Game rules: ${g.pitch}
Tests (vitest, >= 90% line coverage of src): every rule edge case for: ${g.mechanic}; determinism (same seed + moves -> same state); replay of a recorded game equals live play; replay rejects illegal moves and tampered encodings; property tests over >= 200 seeds (no illegal states, score monotonic, tile conservation where applicable); save migration and validation.
Also write ${g.apiTest}: run the arcade API daily-submission flow against THIS real core (play a seeded game with a simple bot, submit, expect the stored score to equal replay; tamper one move, expect rejection), following the B2 test setup.
Update ${g.kb}/product.md (final rules) and decisions-log.md.`,
      criteria: [
        'Core implements the whole arcade contract with the rules described in the pitch; no stub code remains',
        `Every listed mechanic (${g.mechanic}) has explicit tests; line coverage >= 90% (coverage output shown)`,
        'Determinism, replay-equals-live, tamper rejection and >= 200-seed property tests exist and pass',
        `${g.apiTest} proves the server validates a real game of this core and rejects a tampered one`,
        'No DOM/network imports in the core; typecheck and biome pass',
      ],
      checks: coreChecks(g),
    },
    {
      id: 'G2', phase: 'G2 Playable app', title: 'Playable offline app: screens, input, animation, save/resume, daily, stats, settings, a11y',
      commit: `feat(${g.slug}): playable offline app with daily board and progress [${EPIC_TAG}/${g.slug}/G2]`,
      owns: [`${g.app}/src`, `${g.app}/test`, `${g.app}/index.html`, `${g.app}/public`, `${g.app}/vite.config.ts`, `${g.app}/vitest.config.ts`, ...common],
      task: `Build the full offline client in ${g.app} on @web-games/kit and ${g.core}, mirroring chess's app structure (app, screens, board, save, audio, haptics, motion, a11y, howto, onboarding, theme, art slots with code-drawn fallbacks). No new dependencies (bun.lock is frozen). Leave a clean seam for G4 online (an "Account" entry in settings hidden for now).
- Board rendering with smooth slide/merge/spawn animations (CSS transforms or canvas), reduced-motion support, original merge celebration; code-drawn tiles until G3 art lands (tile art slots fall back to code-drawn).
- Input: swipe (pointer events with threshold; for hex-hive 6 sectors; for drop-fuse tap a column), keyboard on desktop, undo (1 per move, limited count), haptics on merge.
- Screens: home (continue, new game, daily board), game (score, best, moves, undo, menu), game over / win sheet with share text (kit share), daily board (seeded via core.dailySeed, one attempt per day, streak), stats, settings (sound, haptics, reduced motion, high contrast, colour-blind friendly palette), how-to-play, onboarding (first launch), credits. merge-trails also: level map with stars and unlock order; element-forge also: collection book.
- Save/resume via the core save schema; resume after reload.
- Layout: mobile-first portrait 360-430px, landscape, tablet, desktop (>=1024px uses width sensibly); safe areas; no horizontal scroll; 44px hit targets; text contrast >= 4.5:1; screen-reader labels for tiles and controls.
- Unit/component tests: input mapping (swipe directions, keyboard), resume round trip, daily one-attempt rule, settings persistence.`,
      criteria: [
        'Game fully playable offline from the UI with animated slides/merges and the game-specific mechanic visible',
        'All listed screens exist and work (plus level map / collection where applicable); save/resume after reload tested',
        'Swipe/keyboard/tap input mapping tested; undo works; daily board is seeded by core.dailySeed with one attempt per day',
        'No horizontal overflow at 360px; 44px targets; contrast >= 4.5:1; reduced motion honoured',
        'No network calls; typecheck, tests, build and biome pass',
      ],
      checks: appChecks(g),
    },
    {
      id: 'G3', phase: 'G3 Art', title: 'Generated art (Codex first, OpenArt fallback), strict review, integrated with fallbacks',
      commit: `feat(${g.slug}): generated icon, tiles, backdrop and key art [${EPIC_TAG}/${g.slug}/G3]`,
      owns: [`${g.app}/src/art`, `${g.app}/resources`, `${g.app}/scripts`, ...common],
      task: `Produce generated art for "${g.name}". Work files go ONLY under ${g.art}/ (outside the repo; create it); accepted files are copied into the repo paths you own.
1) Write ${g.art}/art-bible.md: an ORIGINAL visual direction (palette hex values, tile shape, lighting, mood) matching the game theme, with a strict rubric: style consistency across all slots, no text/logos/watermarks, no pure #000/#FFF, readable at small sizes, no artifacts, nothing resembling any existing game or brand.
2) Slots (from ${g.kb}/assets-index.md): app icon 1024 opaque, icon foreground 1024 transparent, splash 2732 (light and dark), key art 1600x1000, board backdrop 1290x2796 (low detail, never fights the tiles), tile/piece set (one image per tier or a themed frame set; transparent), daily medallion 512 transparent, store feature graphic 1024x500.
3) Generate with CODEX FIRST, exactly as proven in ${ART_DRY_RUN} (read it): "timeout 240 ${IMAGE_GEN} --prompt ..." for opaque art (resize with sips); for transparent pieces run from an empty work dir and ask Codex to save the final transparent PNG at a given path, then verify alpha with "sips -g hasAlpha". Generate the icon + key art first as the style anchor, then the rest.
4) Review every image yourself (open it with Read) against the rubric. Up to 3 Codex rounds per slot; re-brief only rejected slots. If a slot is still rejected after 2 Codex rounds, or Codex fails/hangs, FALL BACK TO OPENART via the executor-dezi MCP (ToolSearch "executor-dezi", then its search/describe/call tools; tool paths and arguments are in ${ART_DRY_RUN}; prefer byte-plus-seedream-5-5 with background "transparent" for pieces; tighten prompts as noted there). If a call pauses for approval, record it in notes and keep the code-drawn fallback for that slot.
5) Convert accepted images with sharp (a script in ${g.app}/scripts like apps-games/lantern-loops/scripts/convert-art.ts) to WebP at 2x display size (q82) into ${g.app}/src/art/files/, icon/splash PNG sources into ${g.app}/resources/. Per-file caps: tiles <= 40 KB, others <= 400 KB. Wire them into the art slots with code-drawn fallbacks kept. Record per slot in assets-index.md: generator (codex/openart), round, status (accepted/placeholder). Contact sheet of accepted art saved to the evidence folder.`,
      criteria: [
        'art-bible.md with an original direction and strict rubric exists; every slot listed in assets-index.md with generator, size and status',
        'Accepted files were generated (round folders in the art dir prove it; Codex first, OpenArt only after Codex rejection/failure) and pass the rubric when the reviewer opens them: consistent, no text/logos/watermarks, no artifacts, nothing resembling an existing game or brand',
        'Files are WebP at slot sizes within the byte caps; icon 1024 and splash 2732 PNG sources exist; the app still builds and falls back to code-drawn art when a file is missing',
        'Contact sheet in the evidence folder; any slot not accepted is marked placeholder (no stock or hand-made images presented as generated)',
      ],
      checks: [`ls -la ${g.app}/src/art/files ${g.app}/resources 2>&1 | head -40`, `ls -R ${g.art} | head -60`, `head -60 ${g.kb}/assets-index.md`, ...appChecks(g)],
    },
    {
      id: 'G4', phase: 'G4 Online wiring', title: 'Sign-in like chess, cloud save sync, daily leaderboard, account deletion in the game',
      commit: `feat(${g.slug}): sign-in, cloud save sync and daily leaderboard [${EPIC_TAG}/${g.slug}/G4]`,
      owns: [`${g.app}/src`, `${g.app}/test`, `${g.app}/.env.example`, `${g.app}/vite.config.ts`, `${g.app}/capacitor.config.ts`, ...common],
      task: `Wire @web-games/arcade-online into ${g.app} with gameId "${g.slug}": show the Account entry in settings (AccountSheet: Apple/Google sign-in, sign out, delete account), SyncBadge, cloud save sync with a game-specific merge(local, server) (keep max best score, union of unlocks/levels/collection, newer in-progress game), submit the daily board move list (core.encodeMoves) after a daily game and show LeaderboardView on the daily screen. Capacitor Firebase auth config in capacitor.config.ts like chess. Document VITE_* env in .env.example (no secrets). Network failures must never break play; without env config all online UI is hidden.
Tests: merge function cases, daily submission payload equals core encoding, app works with network disabled, online UI hidden without config.`,
      criteria: [
        'Account sheet with Apple/Google sign-in, sign out and delete account is reachable from settings when configured',
        'Cloud sync uses arcade-online with a tested game-specific merge; daily results submitted with the core move encoding; leaderboard shown',
        'Without env config or network the game is fully playable and no online UI blocks it (tested)',
        '.env.example documents env; no secrets committed; typecheck, tests, build and biome pass',
      ],
      checks: [...appChecks(g), `git grep -nE "AIza|sk-[A-Za-z0-9]{20}|BEGIN PRIVATE KEY" -- ${g.app}; echo "(empty above = no secrets)"`],
    },
    {
      id: 'G5', phase: 'G5 Web QA', title: 'Playwright web testing with screenshots on phone and desktop viewports',
      commit: `test(${g.slug}): playwright web qa and screenshots [${EPIC_TAG}/${g.slug}/G5]`,
      owns: [`${g.app}/e2e`, `${g.app}/playwright.config.ts`, `${g.app}/src`, `${g.app}/test`, ...common],
      task: `Web-test the game like chess (apps-games/chess/playwright.config.ts and e2e/). Playwright config: Vite on port ${g.port}, the arcade dev server (packages/api/scripts/arcade-dev-server.ts) on ARCADE_API_PORT=${g.apiPort} with fake auth, chromium, workers 1. Specs: first-launch onboarding -> play a full seeded game to game over (or level win for merge-trails) driven by a deterministic bot through real input events; undo; reload resumes the same board; daily board plays once, submits, appears on the leaderboard; sign-in (fake auth) -> cloud save round trip on a second browser context; delete account; offline context (network disabled) still playable; settings persist; how-to and credits reachable. Run at 390x844 and 1280x800. Save screenshots of every screen (home, game mid-play, the game-specific mechanic visible, game over/win, daily + leaderboard, stats, settings, account sheet, how-to) for both viewports into the evidence folder, plus the Playwright report summary. Fix any UI bugs found (you own ${g.app}/src for this).`,
      criteria: [
        'Playwright suite covers: full game, undo, resume after reload, daily + leaderboard, fake-auth sign-in with cloud save round trip, account deletion, offline play, settings persistence',
        'Suite passes at 390x844 and 1280x800 (reviewer re-runs it)',
        'Screenshots of every listed screen at both viewports exist in the evidence folder and show a polished, original, readable UI with no overflow or clipped text (reviewer opens them)',
        'Unit tests, typecheck, build still pass',
      ],
      checks: [...appChecks(g), `cd ${g.app} && bunx playwright test 2>&1 | tail -40`, `ls ${g.evid}/G5 | head -60`],
    },
    {
      id: 'G6', phase: 'G6 iOS packaging', title: 'Capacitor iOS (and Android) projects, brand assets, store copy, release tests; local builds only',
      commit: `chore(${g.slug}): capacitor projects, brand assets and store copy [${EPIC_TAG}/${g.slug}/G6]`,
      owns: [g.app, ...common],
      task: `Make the game TestFlight-ready WITHOUT uploading or creating any Apple/Firebase resource.
- Capacitor: capacitor.config.ts appId ${g.bundle}, appName from brand.ts. Add ios and android projects the way chess has them (chess ios uses XcodeGen project.yml in ios/App: copy that approach): all settings live in ios/App/project.yml and the Xcode project is regenerated with "xcodegen generate" (never hand-edit project.pbxproj): bundle id ${g.bundle}, team ${TEAM}, automatic signing, MARKETING_VERSION 1.0.0, CURRENT_PROJECT_VERSION 1, portrait on iPhone, Sign in with Apple entitlement (App.entitlements like chess), Info.plist URL scheme placeholder for the Google REVERSED_CLIENT_ID (filled in TestFlight mode), GoogleService-Info.plist gitignored with a committed .template like chess. "bun run cap:sync" succeeds.
- Brand assets: icon foreground/background and splash (light/dark) from resources/ like chess (scripts + iOS AppIcon set).
- Builds (local only; other games may build in parallel, so always pass -derivedDataPath ${g.art}/DerivedData): "xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath ${g.art}/DerivedData build" succeeds, and a Release archive with CODE_SIGNING_ALLOWED=NO succeeds (archivePath under ${g.art}/build). Save trimmed logs to evidence.
- Store copy: ${g.kb}/store-listing.md complete (three original name candidates with the working name first, subtitle, description, keywords, category Games/Puzzle, age rating answers, privacy nutrition labels matching the online features actually built, privacy URL path /arcade/${g.slug}/privacy, support URL path /arcade/${g.slug}/support) and a release test like apps-games/chess/test/release/storeListing.test.ts. open-questions.md lists: confirm store name, create App Store Connect app record for ${g.bundle}.
- Update ${g.epicDir}/STATUS.md (built, awaiting owner approval).`,
      criteria: [
        `iOS and Android Capacitor projects exist; bundle id ${g.bundle}, team ${TEAM}, version 1.0.0 (1), Sign in with Apple entitlement, URL scheme placeholder; bun run cap:sync succeeds`,
        'Simulator Debug build and unsigned Release archive both succeed (logs in evidence); nothing uploaded; no Apple/Firebase resources created',
        'Icons/splash generated from the accepted art (or code fallback); store-listing.md complete with three original names and accurate privacy labels; release test passes',
        'open-questions.md and the per-game epic STATUS are updated; app typecheck/tests/build still pass',
      ],
      checks: [...appChecks(g), `cd ${g.app} && bun run cap:sync 2>&1 | tail -15`, `grep -rn "${g.bundle}" ${g.app}/ios/App/project.yml ${g.app}/capacitor.config.ts | head`, `ls ${g.evid}/G6`],
    },
  ]
}

// ================================================================ BUILD MODE
async function buildMode() {
  if (A.finalOnly) {
    // Continuation after a completed build: milestones already committed; run final review + ship only.
    BASELINE = JSON.stringify(A.baseline || [])
    report.push(...(A.report || []))
    minorFindings.push(...(A.minor || []))
    log('finalOnly: skipping base and game milestones (already committed); running final review and ship')
    return finishAndShip(GAMES.map((g) => ({ slug: g.slug, passed: true })))
  }
  phase('B0 Preflight')
  const pre = await run(
    `Set up the base worktree for epic 29. Run from ${REPO} (do not modify the main checkout's files or branch):
1) git -C ${REPO} fetch origin
2) If ${BASE.wt} already exists as a worktree on ${BASE.branch}, reuse it. Else if local branch ${BASE.branch} exists, "git -C ${REPO} worktree add ${BASE.wt} ${BASE.branch}". Else "git -C ${REPO} worktree add -b ${BASE.branch} ${BASE.wt} origin/main".
3) cd ${BASE.wt} && bun install --frozen-lockfile
4) Report the last migration file name in packages/db/migrations (ls | sort | tail -1) as last_migration.
5) Baseline (do not fix anything; record pass/fail + last ~20 lines each), run inside ${BASE.wt}:
   - bun run check 2>&1 | tail -20 (then "git -C ${BASE.wt} checkout -- ." ONLY IF this created changes; status must be clean afterwards)
   - bun run typecheck 2>&1 | tail -30
   - bun run web-games:test 2>&1 | tail -30
   - bun run web-games:build 2>&1 | tail -20
   - cd packages/api && bun test 2>&1 | tail -30
   - cd apps/web && bun run build 2>&1 | tail -30
   - ${REGISTRY_CHECKS[0]}
6) Also check tooling (report output, no changes): "gh stack --help | head -5", "which xcodebuild && xcodebuild -version", "ls ${IMAGE_GEN}".
ok=true if the worktree exists on ${BASE.branch} with a clean status and bun install succeeded (baseline failures do not make ok false).`,
    { label: 'base preflight', phase: 'B0 Preflight', model: 'haiku', schema: PREFLIGHT_SCHEMA },
  )
  if (!pre || !pre.ok) throw new Error(`Preflight failed: ${JSON.stringify(pre)}`)
  BASELINE = JSON.stringify(pre.baseline.map((b) => ({ command: b.command, passed: b.passed, tail: b.passed ? '' : b.tail.slice(-600) })))
  log(`Base worktree ready at ${pre.head_sha.slice(0, 8)}; last migration ${pre.last_migration}`)

  const baseCtx = { slug: 'base', wt: BASE.wt, branch: BASE.branch, evid: `.agents/resources/${DAY}/merge-games/base` }
  await runMilestone(B1, baseCtx)
  // B2 and B3 implement/review in parallel (disjoint files) but commit only after BOTH pass, one at a time,
  // so a lint-staged rollback in one commit can never wipe the other agent's in-progress edits.
  const [b2, b3] = await Promise.allSettled([runMilestone(B2, baseCtx, { deferCommit: true }), runMilestone(B3, baseCtx, { deferCommit: true })])
  if (b2.status === 'rejected' || b3.status === 'rejected') {
    throw new Error(`Base milestones failed: ${[b2, b3].filter((x) => x.status === 'rejected').map((x) => String(x.reason && x.reason.message || x.reason)).join(' || ')}`)
  }
  await b2.value.doCommit()
  await b3.value.doCommit()
  const baseNeeds = scopeNeeds.filter((x) => x.startsWith('base:'))
  if (baseNeeds.length) log(`Base out-of-scope needs (reported to owner, not auto-applied): ${baseNeeds.join(' | ').slice(0, 500)}`)

  phase('Game worktrees')
  const wts = await run(
    `From ${REPO} (do not touch the main checkout's files or branch), create one worktree per game branched from the CURRENT tip of local branch ${BASE.branch}:
${GAMES.map((g) => `- ${g.wt} on new branch ${g.branch} (if the worktree already exists on that branch, reuse it; if the branch exists without a worktree, add a worktree for it)`).join('\n')}
Command shape: git -C ${REPO} worktree add -b <branch> <path> ${BASE.branch}. Then in each worktree run "bun install --frozen-lockfile". Report ok=true only if all five exist on the right branches with clean status, and list each with its HEAD sha in output.`,
    { label: 'create game worktrees', phase: 'Game worktrees', model: 'haiku', schema: SIMPLE_SCHEMA },
  )
  if (!wts || !wts.ok) throw new Error(`Game worktrees failed: ${JSON.stringify(wts)}`)

  // Each game runs its milestones in order; games run concurrently (Sonnet capped at 4 overall).
  const results = await pipeline(GAMES, async (g) => {
    const ctx = { slug: g.slug, wt: g.wt, branch: g.branch, evid: g.evid, gameBrief: `GAME FOR THIS TASK: ${g.slug} ("${g.name}"), core ${g.core}, app ${g.app}, bundle ${g.bundle}. Rules: ${g.pitch}\n` }
    for (const m of gameMilestones(g)) {
      try {
        await runMilestone(m, ctx)
      } catch (e) {
        log(`${g.slug}: stopped at ${m.id}: ${String(e.message || e).slice(0, 300)}`)
        return { slug: g.slug, passed: false, stoppedAt: m.id, error: String(e.message || e) }
      }
    }
    return { slug: g.slug, passed: true }
  })
  return finishAndShip(results.filter(Boolean))
}

async function finishAndShip(games) {
  const passed = GAMES.filter((g) => games.find((r) => r.slug === g.slug && r.passed))
  const failed = games.filter((r) => !r.passed)
  if (failed.length) log(`Games stopped: ${failed.map((f) => `${f.slug}@${f.stoppedAt}`).join(', ')}`)

  phase('Final review')
  const finalChecks = await run(
    `FINAL CHECKS (round 2, after final-fix commits). For each game branch, ALSO verify on a FRESH checkout because local worktree state can mask failures: "git -C ${REPO} worktree add --detach ${WT_ROOT}/tmp-final-<slug> <branch>", then there "bun install --frozen-lockfile && cd apps-games/<slug> && bun run test 2>&1 | tail -15 && cd ../<slug>-core && bun run test 2>&1 | tail -8", then "git -C ${REPO} worktree remove --force ${WT_ROOT}/tmp-final-<slug>". Report each fresh-clone run as its own result. Never git stash.\nFor each worktree below, run the commands from its root and report pass/fail with the last ~20 lines. Do not edit files.\n${[BASE, ...passed].map((x) => `WORKTREE ${x.wt}:\n${(x === BASE ? FULL_CHECKS : [...appChecks(x), `cd ${x.core} && bun run test 2>&1 | tail -10`, `cd ${x.app} && bunx playwright test 2>&1 | tail -20`, 'bun run web-games:build 2>&1 | tail -20', 'git status --short']).map((c) => `- ${c}`).join('\n')}`).join('\n')}`,
    { label: 'final checks', phase: 'Final review', model: 'haiku', schema: CHECK_SCHEMA },
  )
  const finalReview = await run(
    `${CTX}\n\nFinal independent review of the WHOLE epic 29 result (round 2). The previous final review blocked on two fresh-clone test failures (tide-tiles test/art.test.tsx fallback slot; element-forge test/release/nativeProject.test.ts .gradle check-ignore); final-fix commits were added for them, plus element-forge finished-only daily submit, neutral fixture numbers, and drop-fuse's trademarked reserve name replaced; a later round-2 review blocked on element-forge e2e/daily.spec.ts expecting a POST for a given-up daily, now fixed in 6eb7c14b to assert no submission (re-run the whole element-forge Playwright suite on both projects). Round 3 blocked because origin/main gained PR #16 (solitaire, migration 0015_solitaire_online): base was then merged with origin/main in c1445b0c, keeping both solitaire and arcade entries in registry/CI/knip/api/openapi/STATUS, regenerating bun.lock, and renumbering our migration to 0016_arcade_online (meta/0016_snapshot.json, journal idx 16). REVIEW THIS CAREFULLY: the 0016 SQL must be additive only (3 arcade_* tables + indexes), the journal/snapshot chain must follow 0015_solitaire, solitaire files/tests must be intact (run packages/api solitaire tests with API_JWT_SECRET set to a dummy, as CI does), and "git merge-tree --write-tree origin/main feat/merge-games/base" must be conflict-free. The five game branches still fork from 90623ae2 (pre-merge base); the Ship step re-chains them onto the new base, so that is expected, but DO verify each game merges cleanly onto the new base (git merge-tree). Verify those fixes on a FRESH detached worktree (git worktree add --detach under ${WT_ROOT}/tmp-review-<slug>, bun install --frozen-lockfile, run the tests, then remove it). The stack is linearised in the Ship step after this review, so siblings-off-base is expected here, not blocking. Uncommitted test-run rewrites of .agents/resources/*/budgets.json, no-data-audit.txt and apps/web/next-env.d.ts in the worktrees are known noise and must not be committed; not blocking. Review only, do not edit.
Base: ${BASE.wt} ("git -C ${BASE.wt} log --oneline origin/main..HEAD", "git -C ${BASE.wt} diff origin/main...HEAD"). Games that passed: ${passed.map((g) => `${g.slug} in ${g.wt} ("git -C ${g.wt} diff ${BASE.branch}...HEAD")`).join('; ')}. Games stopped: ${JSON.stringify(failed)}.
Check against the owner's request: five original merge games, web stack like chess, sign-in like chess, art from Codex (OpenArt fallback), web-tested, stacked PRs, TestFlight-ready but not uploaded.
Look for problems that only appear when the parts combine: a game branch touching files outside its own folders (would conflict in the linear stack: run "git -C <wt> diff --stat ${BASE.branch}...HEAD" for each), client/server contract mismatches (save revision/409, daily encoding vs server replay), core packages whose replay disagrees with the app's move encoding, rules duplicated between games instead of shared where sensible, offline mode making network calls, migration not additive or not matching schema, secrets committed, broken art paths, registry/CI gaps, any resemblance to an existing game's brand or look. Run what you need yourself.
Baseline pre-existing failures: ${BASELINE}
Haiku final checks: ${JSON.stringify(finalChecks)}
Milestone results: ${JSON.stringify(report)}
Minor findings so far: ${JSON.stringify(minorFindings.slice(0, 80))}`,
    { label: 'final review', phase: 'Final review', model: 'opus', schema: REVIEW_SCHEMA },
  )
  if (finalReview) minorFindings.push(...(finalReview.minor || []).map((x) => `final: ${x}`))

  let ship = null
  if (finalReview && finalReview.pass && finalReview.blocking.length === 0 && passed.length) {
    phase('Ship stack')
    const prep = await run(
      `${CTX}\n\nPrepare the linear stack for epic 29 WITHOUT pushing yet. Do the noise cleanup in step 2b FIRST, before any merge or rebase.
1) git -C ${REPO} fetch origin. In ${BASE.wt}: "git merge --no-edit origin/main" (never rebase the base, never force). If the merge conflicts ONLY because another branch (e.g. solitaire) landed a migration with the same number or registry/CI/test fixture lines: resolve by keeping both sides' entries; for a migration number clash delete our migration files + journal entry and re-run drizzle-kit generate so ours becomes the next number (still additive only); set migration_renumbered=true. Any other conflict: "git merge --abort" and report ok=false.
2) Re-run in ${BASE.wt}: ${REGISTRY_CHECKS[0]} ; cd packages/api && bun test src/games/arcade ; bun run web-games:typecheck. Report failures and stop (ok=false) if any are new.
2b) Test runs leave known noise in tracked files (rewritten .agents/resources/*/budgets.json, *no-data-audit.txt, apps/web/next-env.d.ts, and evidence screenshots/reports under .agents/resources/${DAY}/merge-games/** re-captured by review re-runs; the committed versions are the reviewed ones; untracked new files there may be deleted). In the base and each game worktree, run "git status --short"; restore ONLY those noise files with "git checkout -- <file>" (inspect the diff first; never discard anything else, never git stash). If any other uncommitted change exists, report it and stop with ok=false.
3) Chain the passing games in this order on top of the base: ${passed.map((g) => g.branch).join(' -> ')}. For the first: in its worktree "git rebase ${BASE.branch}"; for each next: "git rebase <previous game branch>". Games only touch their own folders, so conflicts are unexpected: on any conflict "git rebase --abort", leave that game out of the stack (report it) and continue with the next on top of the last good branch.
4) After chaining, in each chained game worktree run its core tests ("cd apps-games/<slug>-core && bun run test"), its API test ("cd packages/api && bun test src/games/arcade/__tests__/<slug>.test.ts") and "cd apps-games/<slug> && bun run typecheck && bun run build". A game whose checks newly fail is dropped from the stack (and every game above it is re-chained onto the last good branch).
5) Report ok, migration_renumbered, the final ordered branch list, and each branch HEAD sha.`,
      { label: 'stack prepare', phase: 'Ship stack', model: 'sonnet', schema: { type: 'object', properties: { ok: { type: 'boolean' }, migration_renumbered: { type: 'boolean' }, branches: { type: 'array', items: { type: 'string' } }, output: { type: 'string' } }, required: ['ok', 'migration_renumbered', 'branches', 'output'] } },
    )
    let prepOk = prep && prep.ok
    if (prepOk && prep.migration_renumbered) {
      const mig = await run(
        `Review ONLY the renumbered migration in ${BASE.wt}: read the newest SQL in packages/db/migrations and the drizzle meta journal/snapshot; confirm it is additive only (CREATE TABLE/INDEX), matches packages/db/src/schema-arcade.ts, follows the latest origin/main migration in order, and the journal is consistent; run "cd packages/api && bun test src/games/arcade". Do not edit.`,
        { label: 'migration re-review', phase: 'Ship stack', model: 'opus', schema: REVIEW_SCHEMA },
      )
      if (!mig || !mig.pass) prepOk = false
      if (mig) minorFindings.push(...(mig.minor || []).map((x) => `migration: ${x}`))
    }
    if (prepOk) {
      ship = await run(
        `Publish the epic 29 stack with gh stack (github/gh-stack v0.3.0; linear chains only). Work in ${BASE.wt} (gh stack can operate across branches).
Branches bottom -> top: ${prep.branches.join(' -> ')}, trunk main.
1) Read "gh stack init --help", "gh stack link --help" and "gh stack submit --help". Adopt the EXISTING branches as one stack on trunk main in that order (prefer "gh stack link" / "gh stack init" with existing branch names; never recreate or reset branches, never force).
2) "gh stack submit --auto --open" to push and open one PR per branch, each based on the one below (base PR -> main). If gh stack cannot adopt existing branches, fall back to "git push -u origin <branch>" for each and "gh pr create --base <branch below> --head <branch>" in order.
3) Set PR bodies (gh pr edit --body-file): base PR = shared contract, online client, arcade backend (owner actions: apply the additive migration on deploy, VITE_* env for the games); each game PR = the game summary, its milestone shas from ${JSON.stringify(report.filter((r) => !r.failed).map((r) => ({ slug: r.slug, m: r.milestone, sha: r.sha })))}, screenshot folder path, three name candidates from its store-listing.md, owner actions (confirm name, create App Store Connect app for its bundle id, approve TestFlight). Do not merge anything.
4) Report each PR URL with its head/base branch.`,
        { label: 'gh stack submit', phase: 'Ship stack', model: 'sonnet', schema: { type: 'object', properties: { prs: { type: 'array', items: { type: 'object', properties: { branch: { type: 'string' }, base: { type: 'string' }, url: { type: 'string' } }, required: ['branch', 'base', 'url'] } }, output: { type: 'string' } }, required: ['prs', 'output'] } },
      )
      if (ship) {
        const verify = await run(
          `Verify the stacked PRs exist with the right bases. Run "gh pr view <url> --json url,headRefName,baseRefName,state" for each: ${JSON.stringify(ship.prs)}. Report ok=true only if every PR is OPEN and its base is the branch below it (the bottom one based on main). Output the raw JSON lines.`,
          { label: 'verify PRs', phase: 'Ship stack', model: 'haiku', effort: 'low', schema: SIMPLE_SCHEMA },
        )
        ship.verified = verify
      }
    } else {
      log('Stack preparation failed; nothing pushed. See ship.prep.')
    }
    ship = ship || { prep }
  } else {
    log('Final review did not pass (or no game passed); nothing pushed.')
  }

  return {
    mode: 'build',
    base: BASE,
    games: GAMES.map((g) => ({ slug: g.slug, name: g.name, bundle: g.bundle, worktree: g.wt, branch: g.branch, screenshots: `${g.wt}/${g.evid}/G5`, result: games.find((r) => r.slug === g.slug) })),
    milestones: report,
    finalReview,
    ship,
    minorFindings,
    outOfScopeNeeds: scopeNeeds,
    ownerNext: [
      'Review the screenshots and PRs; confirm each store name (store-listing.md / open-questions.md).',
      `Create App Store Connect app records for: ${GAMES.map((g) => g.bundle).join(', ')} (agents register bundle IDs, but Apple's API cannot create app records).`,
      'Then run this workflow with args {"mode":"testflight","games":[...approved slugs],"names":{"slug":"Store Name"}}.',
      'Online features in TestFlight builds need the base PR merged, the additive migration applied and the backend deployed.',
    ],
  }
}

// ================================================================ TESTFLIGHT MODE
async function testflightMode() {
  const slugs = Array.isArray(A.games) ? A.games : []
  if (!slugs.length) throw new Error('testflight mode needs args.games = [approved slugs]; nothing uploaded')
  const unknown = slugs.filter((s) => !gameBySlug[s])
  if (unknown.length) throw new Error(`Unknown game slugs: ${unknown.join(', ')}`)
  const names = A.names || {}
  const out = []
  phase('TestFlight')
  for (const slug of slugs) {
    const g = gameBySlug[slug]
    const name = names[slug] || ''
    const res = await XCODE(async () => {
      const pre = await run(
        `Read-only TestFlight preflight for ${g.slug} (bundle ${g.bundle}). Report raw output; never print secrets.
- "git -C ${g.wt} status --short" (must be clean) and "git -C ${g.wt} log --oneline -3".
- "git -C ${g.wt} log --format=%s | grep -F '[${EPIC_TAG}/${g.slug}/G6]'" must find the G6 commit (the game passed every build milestone).
- "asc apps list" and find a row with bundle id ${g.bundle} (record its app id).
- "asc bundle-ids list" and find ${g.bundle}.
- "firebase apps:list --project ${FIREBASE_PROJECT}" and find an IOS app for ${g.bundle}.
ok=true only if the worktree is clean AND the G6 commit exists AND the App Store Connect app record for ${g.bundle} exists (the owner creates it by hand). In output give: app_id, bundle_id_registered yes/no, firebase_ios_app_id or none.`,
        { label: `${slug} tf preflight`, phase: 'TestFlight', model: 'haiku', schema: SIMPLE_SCHEMA },
      )
      if (!pre || !pre.ok) return { slug, uploaded: false, stop: 'preflight', detail: pre }
      const prep = await run(
        `${CTX}\n\nWORKTREE: ${g.wt} (branch ${g.branch}). The owner APPROVED TestFlight for ${g.slug}${name ? ` with store name "${name}"` : ''}. Preflight: ${pre.output}
Prepare the app (external writes below are approved by the owner; do each only if missing):
1) Bundle ID: "asc bundle-ids create" for ${g.bundle} (name "${name || g.name}", platform IOS) if not registered; enable the SIGN_IN_WITH_APPLE capability with "asc bundle-ids capabilities enable" (read --help first).
2) Firebase: "firebase apps:create IOS \\"${name || g.name}\\" --bundle-id ${g.bundle} --project ${FIREBASE_PROJECT}" if no iOS app exists; then "firebase apps:sdkconfig IOS <appId> --project ${FIREBASE_PROJECT}" written to ${g.app}/ios/App/App/GoogleService-Info.plist (gitignored; never commit it). If the plist has no REVERSED_CLIENT_ID (Google OAuth iOS client not created), report it in notes as an owner action (Firebase console > Authentication > Google) and keep the placeholder; Apple sign-in still works.
3) Set the real REVERSED_CLIENT_ID URL scheme in Info.plist if available; ${name ? `set the store name "${name}" in ${g.app}/src/brand.ts and the iOS display name;` : ''} set CURRENT_PROJECT_VERSION in ios/App/project.yml to the next build number above any existing build ("asc builds list" for the app), then "xcodegen generate" (never hand-edit project.pbxproj).
4) "bun run cap:sync" in ${g.app}; run app typecheck/tests/build.
Do not upload, do not commit.`,
        { label: `${slug} tf prepare`, phase: 'TestFlight', model: 'sonnet', schema: IMPL_SCHEMA },
      )
      if (!prep) return { slug, uploaded: false, stop: 'prepare' }
      const review = await run(
        `${CTX}\n\nOpus review before a TestFlight upload of ${g.slug} in ${g.wt}. Review only. Check "git -C ${g.wt} diff" (only Info.plist URL scheme, build number, brand name/display name and cap sync output may change; GoogleService-Info.plist must NOT be tracked: "git -C ${g.wt} ls-files | grep GoogleService"), entitlements include Sign in with Apple, bundle id ${g.bundle}, team ${TEAM}, no secrets committed, app builds/tests pass (run them). Preparer claims: ${JSON.stringify(prep)}. Blocking = anything that would ship a broken or insecure build or leak config.`,
        { label: `${slug} tf review`, phase: 'TestFlight', model: 'opus', schema: REVIEW_SCHEMA },
      )
      if (!review || !review.pass) return { slug, uploaded: false, stop: 'review', review }
      const commit = await run(
        `In ${g.wt}: stage only tracked changes under ${g.app} ("git add -u -- ${g.app}") and commit "chore(${g.slug}): testflight build prep [${EPIC_TAG}/${g.slug}/TF]" with hooks (never --no-verify). If there is nothing to commit, report committed=true with the current HEAD. Report the sha.`,
        { label: `${slug} tf commit`, phase: 'TestFlight', model: 'haiku', schema: COMMIT_SCHEMA },
      )
      if (!commit || !commit.committed) return { slug, uploaded: false, stop: 'commit', commit }
      const upload = await run(
        `Archive and upload ${g.slug} to TestFlight. Work in ${g.wt}/${g.app}/ios/App. Owner approved this upload.
1) xcodebuild -project App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath ${g.art}/build/App.xcarchive -allowProvisioningUpdates DEVELOPMENT_TEAM=${TEAM} archive
2) Write ${g.art}/build/ExportOptions.plist (method app-store-connect, destination export, teamID ${TEAM}, signingStyle automatic) and run xcodebuild -exportArchive -archivePath ${g.art}/build/App.xcarchive -exportPath ${g.art}/build/export -exportOptionsPlist ${g.art}/build/ExportOptions.plist -allowProvisioningUpdates
3) Upload the .ipa with "asc builds upload" (read --help; API key is at ~/.asc/keys, never print it). Poll "asc builds list"/"asc builds latest" for the app every 60s up to 45 minutes until processing state is VALID.
4) TestFlight internal testing: "asc testflight beta-groups --help"; add the build to an internal group for this app (create an internal group named "Internal" if none exists and the CLI supports it; otherwise report it as an owner action).
Do NOT submit for App Review. Save trimmed logs to ${g.wt}/${g.evid}/TF/. Report ok=true only if the build is VALID; include build number and group status in output.`,
        { label: `${slug} tf upload`, phase: 'TestFlight', model: 'sonnet', schema: SIMPLE_SCHEMA },
      )
      return { slug, uploaded: !!(upload && upload.ok), upload, commit: commit.sha, prepNotes: prep.notes }
    })
    out.push(res)
    log(`${slug}: ${res.uploaded ? 'uploaded to TestFlight' : `stopped at ${res.stop || 'upload'}`}`)
  }
  const done = out.filter((r) => r.commit)
  let stack = null
  if (done.length) {
    stack = await run(
      `The TestFlight prep commits for ${done.map((r) => r.slug).join(', ')} sit on stacked branches, and every game branch is checked out in its own worktree (so do NOT use "gh stack rebase", which needs to check branches out, and never rebase the base branch).
1) Find the stack order bottom -> top with "gh stack view" (run in ${BASE.wt}).
2) Walking up the stack, in EACH game worktree (${GAMES.map((g) => `${g.branch} = ${g.wt}`).join('; ')}) run "git rebase <branch directly below>" so every branch contains the commits below it. On a conflict: "git rebase --abort", stop, report ok=false.
3) Then "gh stack submit --auto" from ${BASE.wt} to push (gh stack uses force-with-lease for rebased branches; never run git push --force yourself) and update the PRs. Report ok and the output.`,
      { label: 'update stack', phase: 'TestFlight', model: 'sonnet', schema: SIMPLE_SCHEMA },
    )
  }
  return { mode: 'testflight', results: out, stack }
}

return MODE === 'testflight' ? await testflightMode() : await buildMode()
