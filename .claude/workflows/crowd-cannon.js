export const meta = {
  name: 'crowd-cannon',
  description: 'Original crowd-cannon web game (PixiJS) with offline levels and arcade online leaderboard, built in a worktree and delivered as a PR; Opus review gate per milestone',
  whenToUse: 'Epic 32 on feat/crowd-cannon. Args: {date?, startAt?}. Milestones M0-M6 + Art; Sonnet implements, Haiku checks, Opus reviews (max 2 fix rounds), final Opus review, then push + PR (never merged).',
  phases: [
    { title: 'M0 Preflight', model: 'haiku' },
    { title: 'M1 Design + scaffold', model: 'sonnet' },
    { title: 'M2 Simulation core', model: 'sonnet' },
    { title: 'Art', model: 'sonnet' },
    { title: 'M3 Game app', model: 'sonnet' },
    { title: 'M4 Online server', model: 'sonnet' },
    { title: 'M5 Online client', model: 'sonnet' },
    { title: 'M6 Release wiring', model: 'sonnet' },
    { title: 'Final review', model: 'opus' },
    { title: 'Ship', model: 'haiku' },
  ],
}

const REPO = '/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge'
const WT = '/Users/ashutosh/Dev/W3DevMobile/aqf-wt/crowd-cannon'
const BRANCH = 'feat/crowd-cannon'
const DAY = (args && args.date) || '2026-12-16'
const SLUG = 'crowd-cannon'
const APP = `apps-games/${SLUG}`
const CORE = `apps-games/${SLUG}-core`
const EVID = `${WT}/.agents/resources/${DAY}/${SLUG}`
const ART_INBOX = `/Users/ashutosh/Dev/W3DevMobile/aqf-art-inbox/${SLUG}`
const EPIC = `tasks/epics/32-${SLUG}`
const KB = `.agents/games/${SLUG}`
const TAG = `32-${SLUG}`

const CTX = `
You work ONLY inside the git worktree ${WT} (branch ${BRANCH}, based on origin/main). Never touch the main checkout ${REPO} (never edit files there, never switch its branch). Never force-push, never use --no-verify, never run db:push / db:migrate against any database, never add/change/pull Vercel env vars, never deploy.
GAME: a NEW, ORIGINAL web game in the "crowd cannon" genre: the player slides a cannon left/right along the bottom of a vertical arena; it streams small units up the field; units pass through gates that change their count (x2, x3, +N, and harmful -N / /2 gates); enemy units and big brutes come down; units cancel one-for-one on contact (brutes absorb several); a charge meter fires a champion (special big unit with an ability); the goal is to destroy the enemy tower/base before enemies reach the cannon. It is inspired by the genre only: NEVER use the name, characters, art, UI, level layouts, sounds or look of "Mob Control" (Voodoo) or any other existing game. All names, art and levels are original.
Packages (working slug "${SLUG}"; the player-facing brand name lives only in ${APP}/src/brand.ts):
- ${CORE} (@web-games/${SLUG}-core): headless, DETERMINISTIC fixed-step simulation (integer/fixed-point math only: no Math.sin/cos/random/Date in the sim; seeded RNG from @web-games/arcade-contract or kit createRng), levels, economy rules, and an arcade-contract core (GAME_ID "${SLUG}") whose move list is the encoded per-tick input log, so the server can replay a run and verify the score.
- ${APP} (@web-games/${SLUG}): Vite + Preact on @web-games/kit for screens/menus, with a PixiJS (v8, pixi.js) renderer for the arena only. Render is driven by the core sim state (interpolated), never the other way round.
REFERENCES (read before writing; copy/adapt, never edit them): the merge games use the generic arcade online stack and are the closest match: apps-games/merge-trails + apps-games/merge-trails-core (package layout, tests, kit use, online via @web-games/arcade-online, arcade-contract conformance), apps-games/arcade-contract (core.ts, conformance.ts, replay.ts, games.ts), apps-games/arcade-online, packages/api/src/games/arcade (registry.ts, routes, daily), .agents/games/merge-trails (knowledge-base format), scripts/games/registry-games.ts + scripts/games/cloudflare.ts (registry and Cloudflare static deploy), apps/web/app/arcade (legal/support pages for arcade games).
OWNER DECISIONS (final, do not re-ask):
- Rendering: PixiJS (WebGL) for the arena; Preact + kit UI for everything else. Must hold 60fps on a mid phone with ~400 live units (pooled sprites / ParticleContainer, no per-frame allocation).
- Scope: offline v1 (60 handcrafted levels in 3-4 themed worlds with increasing mechanics; cannon upgrades; 4+ champions with distinct abilities; coins; a light base-building meta that spends coins; daily challenge) PLUS online: optional Firebase guest -> Google/Apple sign-in via @web-games/arcade-online, cloud save sync, and a daily-challenge leaderboard validated server-side by replaying the input log. Fully playable offline; online never blocks play. No ads, no IAP, no analytics.
- Name: M1 proposes three ORIGINAL names + theme, picks the first, records all three in ${KB}/decisions-log.md and open-questions.md for owner confirmation.
- Delivery: web only (no Capacitor projects in this PR); registered for the Cloudflare static deploy; delivered as one PR against main, never merged by the workflow.
- Graphics priority: 1) Codex subagent, 2) agy (Antigravity) subagent, 3) MCP tools with image generation capability; code-drawn fallbacks for every slot. Never stock/downloaded images; no text/logos/watermarks in generated art.
REPO RULES: bun 1.4.3. Pre-commit hooks: check:max-lines (keep files short, split modules), banned deps, doc-path checks, mintlify validation of staged docs, lint-staged, commitlint. If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-501-mintlify@latest and retry. Evidence (screenshots, logs) goes under ${EVID}/<milestone>/ and is committed, never /tmp. Keep ${KB}/ (README.md, product.md, game-design.md, economy.md, content-plan.md, assets-index.md, decisions-log.md, open-questions.md) updated with every decision. Internal docs only in docs-internal/, public docs in docs-public/.
PRE-EXISTING FAILURES: M0 records a baseline of checks on untouched origin/main. A failure in the baseline unrelated to this game is NOT yours to fix and not blocking; anything new is.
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
    art_providers: { type: 'object', properties: { codex: { type: 'string' }, agy: { type: 'string' }, mcp_image_tools: { type: 'array', items: { type: 'string' } } }, required: ['codex', 'agy', 'mcp_image_tools'] },
    free_dev_port: { type: 'number' },
    pixi_version: { type: 'string' },
    problems: { type: 'array', items: { type: 'string' } },
  },
  required: ['ok', 'head_sha', 'branch', 'baseline', 'art_providers', 'free_dev_port', 'pixi_version', 'problems'],
}

let gitLock = Promise.resolve()
function withGitLock(fn) {
  const run = gitLock.then(fn, fn)
  gitLock = run.catch(() => {})
  return run
}

const minorFindings = []
const report = []
let BASELINE = '[]'
let PRE_INFO = '{}'

function ownedBlock(m) {
  return `FILES YOU OWN (edit nothing else; another agent may be editing other parts of this worktree in parallel):\n- ${m.owns.join('\n- ')}\nIf you need a change outside these paths, do NOT make it: list it in out_of_scope_needs.${m.parallel ? '\nA parallel agent is active: do NOT run repo-wide "bun run check" (it rewrites other agents\' files); use "bunx biome check --write <your owned paths>" instead, and do not add or change dependencies unless your owned list includes bun.lock.' : ''}`
}

async function runMilestone(m) {
  const P = m.phase
  log(`${m.id}: implementing`)
  const brief = (extra) =>
    `${CTX}\n\nPreflight facts: ${PRE_INFO}\n\n# Milestone ${m.id}: ${m.title}${extra || ''}\n${m.task}\n\n${ownedBlock(m)}\n\nACCEPTANCE CRITERIA (an Opus reviewer will check each one against the real code and by running commands, not against your summary):\n- ${m.criteria.join('\n- ')}\n\nBaseline of pre-existing check results on origin/main: ${BASELINE}\nRun the checks yourself before finishing. Do not commit; the orchestrator commits after review. Save evidence under ${EVID}/${m.id}/.`
  let last = await agent(brief(), { label: `${m.id} implement`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA })
  if (!last) {
    log(`${m.id}: implementer returned nothing, retrying once`)
    last = await agent(brief(` (RETRY: a previous attempt was interrupted; inspect "git -C ${WT} status --short" and continue from any partial work)`), { label: `${m.id} implement retry`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA })
  }
  if (!last) throw new Error(`${m.id}: implementer returned nothing twice`)
  for (let round = 0; round <= 2; round++) {
    const checks = await agent(
      `In ${WT}, run each command below from the worktree root (each in a fresh shell starting at ${WT}) and report pass/fail with the last ~25 lines of output for each. Do not edit any file. Report only what the output shows.\n${m.checks.map((c) => `- ${c}`).join('\n')}`,
      { label: `${m.id} checks r${round}`, phase: P, model: 'haiku', schema: CHECK_SCHEMA },
    )
    const review = await agent(
      `${CTX}\n\nYou are the independent Opus reviewer for milestone ${m.id}: ${m.title}. You REVIEW ONLY; do not edit files.\nOriginal task:\n${m.task}\n\nAcceptance criteria:\n- ${m.criteria.join('\n- ')}\n\nScope of this milestone (only these paths belong to it): ${m.owns.join(', ')}\nInspect the real output yourself: "git -C ${WT} status --short -- <paths>", "git -C ${WT} diff -- <paths>" and read new untracked files; read the code; re-run the commands you need (tests, builds, scripts, Playwright). Evidence folder: ${EVID}/${m.id}/ (open images with Read).\nBaseline of pre-existing failures on origin/main (not blocking if unrelated): ${BASELINE}\nA Haiku agent ran these checks (verify anything suspicious yourself): ${JSON.stringify(checks)}\nThe implementer claims (do not trust without checking): ${JSON.stringify(last)}\n\nAlso check against the owner's original request: an original crowd-cannon web game (nothing copied from Mob Control or any other game), PixiJS arena, offline levels + meta, optional online with server-validated daily leaderboard, built in a worktree and delivered as a PR.\nRate each finding: BLOCKING = an acceptance criterion is not met, or something is wrong, broken, non-deterministic where determinism is required, insecure, or untested where tests were required. MINOR = style or small improvement. pass=true only if every criterion is met with evidence and there are no blocking findings.`,
      { label: `${m.id} review r${round}`, phase: P, model: 'opus', schema: REVIEW_SCHEMA },
    )
    if (!review) throw new Error(`${m.id}: reviewer returned nothing`)
    minorFindings.push(...(review.minor || []).map((x) => `${m.id}: ${x}`))
    if (review.pass && review.blocking.length === 0) {
      const stagePaths = [...m.owns, ...(m.extraStage || [])]
      const commitPrompt = (attempt) =>
        `In ${WT}: FIRST run "git log --format='%H %s' -40"; if a commit whose subject is exactly the message below already exists, do nothing else and report committed=true with that sha. Otherwise stage ONLY these paths (and new files under them), skipping any that do not exist: ${stagePaths.join(' ')} ${EVID}/${m.id}${m.parallel ? '' : ' ' + KB}. Use "git add -- <paths>". Never stage other paths. Then commit with message:\n"${m.commit}"\nRun the commit normally (hooks must run; never --no-verify). If ONLY commitlint rejects the message (e.g. subject-case), lowercase the offending words in the subject, keep the [${TAG}/${m.id}] tag, and retry once. If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-501-mintlify@latest and retry once. If any other hook fails, report its output and committed=false. Report the new HEAD sha.${attempt ? `\n(Retry ${attempt} after a hook fix.)` : ''}`
      let commit = await withGitLock(() => agent(commitPrompt(0), { label: `${m.id} commit`, phase: P, model: 'haiku', schema: COMMIT_SCHEMA }))
      for (let attempt = 1; attempt <= 2 && (!commit || !commit.committed); attempt++) {
        log(`${m.id}: commit hook failed, fixing (attempt ${attempt})`)
        await withGitLock(() =>
          agent(
            `${CTX}\n\nThe pre-commit hook blocked the commit for milestone ${m.id} in ${WT}. Hook output:\n${commit && commit.output}\n\nFix the cause WITHOUT changing behaviour (split over-long files into modules and re-export; fix lint errors; fix doc frontmatter). Stay inside these paths: ${stagePaths.join(', ')}. Then run the failing hook script(s) and the milestone's typecheck/tests until they pass. Do not commit, do not use --no-verify.`,
            { label: `${m.id} hook fix ${attempt}`, phase: P, model: 'sonnet', schema: IMPL_SCHEMA },
          ),
        )
        commit = await withGitLock(() => agent(commitPrompt(attempt), { label: `${m.id} commit retry ${attempt}`, phase: P, model: 'haiku', schema: COMMIT_SCHEMA }))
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
  `cd ${CORE} && bun run typecheck && bun run test`,
  `cd ${CORE} && bun run verify:levels`,
  `bunx biome check ${CORE}`,
]
const APP_CHECKS = [
  `cd ${APP} && bun run typecheck && bun run test`,
  `cd ${APP} && bun run build`,
  `bunx biome check ${APP}`,
]
const REGISTRY_CHECKS = [
  'bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts scripts/games/cloudflare.test.ts 2>&1 | tail -40',
]
const FULL_CHECKS = [
  'bun run check 2>&1 | tail -30',
  'bun run typecheck 2>&1 | tail -40',
  'bun run web-games:test 2>&1 | tail -40',
  'bun run web-games:build 2>&1 | tail -40',
  'cd packages/api && bun test src/games/arcade 2>&1 | tail -40',
  ...REGISTRY_CHECKS,
]

// ---------------- Milestones ----------------
const M1 = {
  id: 'M1', phase: 'M1 Design + scaffold', title: 'Game design, original brand, knowledge base, epic docs, package scaffolds',
  commit: `feat(${SLUG}): game design, brand and package scaffolds [${TAG}/M1]`,
  owns: [CORE, APP, KB, EPIC, 'tasks/STATUS.md', 'bun.lock', 'knip.json'],
  task: `1) Design (write into ${KB}): product.md (pitch, audience, pillars, what makes it ORIGINAL vs the genre leaders), game-design.md (units, gate types and maths, enemy types incl. brutes, collision rules, cannon fire rate/spread, charge meter, at least 4 champions with distinct abilities, tower HP, lose condition, camera/arena size in sim units, tick rate 60Hz), economy.md (coins per level/stars, upgrade costs and curves for cannon fire rate / unit HP / starting crowd / charge speed, champion unlocks, base-building meta: 6-10 buildings with levels that give small passive bonuses, no IAP/ads), content-plan.md (60 levels in 3-4 worlds, which mechanic each world introduces, difficulty curve, boss levels, daily challenge rules: one seeded level per UTC day, same for everyone, score = tower destroyed time + survivors + stars), decisions-log.md, open-questions.md, assets-index.md (art slots, see below), README.md.
2) Brand: propose three ORIGINAL names with a one-line theme each (check none is an existing well-known game title), pick the first, store it in ${APP}/src/brand.ts as the single source of truth (name, tagline, palette tokens), log all three.
3) Art slots in assets-index.md (size, format, transparency, status=pending): app icon 1024 (opaque) + transparent foreground; key art 1600x1000; one arena backdrop per world (1080x1920, low-detail so units stay readable); player unit, enemy unit, brute, 4+ champions, 3 cannon skins, enemy tower per world, gate frames (positive/negative), base buildings (one per building, 512x512 transparent), coin + gem icons, world tiles (800x600). Small sprites must read at 24px.
4) Epic docs: ${EPIC}/STATUS.md and numbered task files (01-design ... 07-release) mirroring tasks/epics/28-web-solitaire; add epic 32 to tasks/STATUS.md.
5) Scaffold ${CORE} exactly like apps-games/merge-trails-core (package.json name @web-games/${SLUG}-core, deps only @web-games/arcade-contract, exact-pinned devDeps, vitest node env, tsconfig, scripts test/typecheck/build plus "verify:levels" placeholder that exits 0 with a TODO count, a package.test.ts like merge-trails-core). Scaffold ${APP} like apps-games/merge-trails (Vite + Preact + kit, vitest happy-dom, playwright config, dev port = free_dev_port from the preflight facts) WITHOUT Capacitor, add pixi.js (exact pinned version from preflight) as a dependency, a boot screen that shows the brand name and mounts an empty Pixi Application in an arena view, and a smoke test. Run bun install so bun.lock updates. Add knip entries only if knip needs them.`,
  criteria: [
    `${KB} contains product.md, game-design.md, economy.md, content-plan.md, assets-index.md, decisions-log.md (three original names, the pick), open-questions.md, README.md; the design has concrete numbers (gate maths, costs, tick rate), not placeholders`,
    'Nothing in names, theme or design copies Mob Control or another existing game (names checked; reviewer agrees)',
    `${CORE} and ${APP} exist with the merge-trails package conventions; pixi.js is an exact-pinned dependency of the app only; bun.lock updated; core has no DOM/pixi dependency`,
    `"cd ${APP} && bun run build" succeeds and the dev boot screen renders the brand name with a Pixi canvas (Playwright screenshot in the evidence folder)`,
    `${EPIC}/STATUS.md + task files exist and tasks/STATUS.md lists epic 32`,
    'typecheck, tests and biome pass for both packages',
  ],
  checks: [...APP_CHECKS, `cd ${CORE} && bun run typecheck && bun run test`, `ls ${KB} ${EPIC}`, `ls ${EVID}/M1`],
}

const M2 = {
  id: 'M2', phase: 'M2 Simulation core', title: 'Deterministic simulation, 60 levels, daily generator, economy rules, arcade-contract replay',
  commit: `feat(${SLUG}): deterministic battle simulation, levels and replayable arcade core [${TAG}/M2]`,
  parallel: true,
  owns: [CORE],
  task: `Implement ${CORE} per ${KB}/game-design.md, economy.md and content-plan.md (read them first; if the design needs a change, list it in out_of_scope_needs and also explain in notes).
- Simulation: fixed 60Hz step, integer/fixed-point positions, spatial hash for collisions, unit pools (cap and degrade gracefully at a documented max, e.g. 600 live units), gates (multiply/add/subtract/divide, moving gates, one-shot vs persistent), enemy spawner waves, brutes, champion abilities, tower damage, win/lose. API: createBattle(level, loadout, seed) -> state; step(state, input) where input = {aimX (quantized 0..1023), fireChampion: boolean}; pure and allocation-light. Results: stars (0-3), coins earned, survivors, ticks.
- Determinism: same level + loadout + seed + input log => byte-identical final state hash. No Math.random/Date/trig in sim code (use lookup tables if needed).
- Levels: 60 handcrafted levels as data (typed), validated by a schema; plus generateDaily(dateUTC) producing a fair seeded level. "verify:levels" script: a scripted bot (sweeping aim + champion on full charge) must clear every level with >=1 star within the time limit, and an idle bot (never moves) must FAIL levels after the first world (proves the player matters); print a difficulty table.
- Economy: pure functions for upgrade costs, rewards, base buildings, champion unlocks; save schema with version + migrations + validator (mirror merge-trails-core save).
- Arcade contract: export \`core\` implementing the arcade-contract core interface with GAME_ID "${SLUG}": a move = one input record; encode/decode the input log compactly (run-length encoding of aimX + fire flags); replay() re-runs the daily level and returns score/best/movesCount/finished with ReplayFailure reasons; enforce a max length (too_long). Pass the arcade-contract conformance tests like merge-trails-core does.
- Tests: determinism (100 random input logs, hashes equal across two runs), gate maths, collision counts, champion abilities, win/lose, economy curves, save migration/validation, replay accepts a genuine log and rejects forged/tampered logs and impossible scores, conformance, package.test.ts rules.`,
  criteria: [
    'Sim is deterministic: tests prove identical state hashes for repeated runs; no Math.random/Date/Math.sin/cos in sim sources (reviewer greps)',
    '60 levels + daily generator exist; verify:levels passes: scripted bot clears all 60 with >=1 star, idle bot fails beyond world 1; difficulty table saved to evidence',
    'arcade-contract core with GAME_ID crowd-cannon passes conformance; replay validates genuine logs and rejects forged/tampered ones (tested)',
    'Economy, champions, base buildings and save schema (versioned, validated) implemented as pure functions with tests',
    'Core has no DOM/pixi imports; typecheck, tests, verify:levels and biome pass',
  ],
  checks: [...CORE_CHECKS, `cd ${CORE} && grep -rnE "Math\\.(random|sin|cos)|Date\\." src | grep -v test || echo NO_NONDETERMINISM`],
}

const ART = {
  id: 'Art', phase: 'Art', title: 'Generated art (Codex -> agy -> MCP image tools), strict review, sprite atlases',
  commit: `feat(${SLUG}): generated sprites, backdrops, icon and key art [${TAG}/Art]`,
  parallel: true,
  owns: [`${APP}/src/art/files`, `${APP}/resources`, `${KB}/assets-index.md`, `${KB}/art-bible.md`],
  task: `Produce every slot in ${KB}/assets-index.md. Work files ONLY under ${ART_INBOX}/ (outside the repo; create it). If ${ART_INBOX} already has art-bible.md, round folders or accepted/ files from an interrupted run, reuse them and continue.
1) Write ${ART_INBOX}/art-bible.md (and copy to ${KB}/art-bible.md) from the theme in ${KB}/product.md: palette, shape language, lighting, outline weight, camera angle (top-down 3/4), strict rubric (consistent style, readable silhouettes at 24px, team colours distinguishable for colour-blind players, no text/logos/watermarks, no pure #000/#FFF, no artifacts, transparent backgrounds where required, NOTHING resembling Mob Control or any existing game).
2) Generate in batches (icon + key art + player unit first as the style anchor, then the rest), saving PNGs into ${ART_INBOX}/round-<n>/<provider>/. Provider order, per batch; move to the next provider only if the current one is unavailable or fails/refuses twice for that batch; record which provider produced each file:
   a) CODEX subagent: ToolSearch("select:mcp__t3-code__orchestrator_capabilities,mcp__t3-code__delegate_task,mcp__t3-code__task_status"); call orchestrator_capabilities({}) once; delegate_task to providerInstanceId "codex", model gpt-6.2-sol, options {reasoningEffort: "medium"}, mode sync, instructions "Generate every asset in the brief using your image generation capability and save the final PNGs to the requested output path", with a precise brief quoting the art bible. If delegate_task is unavailable, run "codex exec --skip-git-repo-check --yolo -C ${ART_INBOX} '<brief>. Save each image as PNG to EXACTLY <abs path>. Respond only with the saved paths.' </dev/null" (images may also land under ~/.codex/generated_images/; copy them into the round folder).
   b) AGY subagent: delegate_task to providerInstanceId "antigravity", model gemini-4-neon, options {thought_level: "medium"}, instructions "Use your built-in image-generator subagent to generate every asset in the brief, then save the final PNGs to the requested output path."
   c) MCP image tools: ToolSearch for image generation tools (e.g. "generate_image", "higgsfield generate image", "figma generate_image") and use the first that works; for sprites needing transparency, use a background-removal tool if one exists (e.g. higgsfield remove_background) or chroma-key in code with sharp.
   If all three fail for a slot, leave it as placeholder (code-drawn fallback in the app) and say so; never substitute stock or hand-drawn images and call them generated.
3) Review every image yourself (open with Read) against the rubric; up to 4 rounds; re-brief only rejected slots. Post-process with sharp via bun (trim, resize to slot size, WebP for backdrops/key art, PNG for sprites), pack small sprites into one or two texture atlases (PNG + Pixi-compatible JSON spritesheet) under ${APP}/src/art/files/, icon PNG to ${APP}/resources/icon.png. Keep each file < 400 KB, atlases < 1.5 MB total.
4) Update ${KB}/assets-index.md per slot: status (accepted/placeholder), provider, round, file path. Save a contact sheet to ${EVID}/Art/.`,
  criteria: [
    'art-bible.md with a strict rubric exists (inbox and KB); every slot listed in assets-index.md with status, provider and path',
    'Provider order Codex -> agy -> MCP was followed (round folders by provider prove it; fallbacks explained)',
    'Accepted art passes the rubric when the reviewer opens it: consistent style, readable at 24px, distinguishable teams, no text/watermarks, nothing resembling an existing game',
    'Atlases load as valid Pixi spritesheet JSON (frames match image size); size budgets met; placeholders clearly marked; contact sheet in evidence',
  ],
  checks: [`ls -la ${APP}/src/art/files ${APP}/resources 2>&1`, `ls -R ${ART_INBOX} | head -80`, `cat ${KB}/assets-index.md | head -80`, `du -sh ${APP}/src/art/files`],
}

const M3 = {
  id: 'M3', phase: 'M3 Game app', title: 'Playable game: Pixi arena, controls, screens, meta, save, audio, a11y, responsive',
  commit: `feat(${SLUG}): playable pixi arena, campaign, upgrades, base meta and daily challenge [${TAG}/M3]`,
  parallel: true,
  owns: [`${APP}/src`, `${APP}/test`, `${APP}/e2e`, `${APP}/index.html`, `${APP}/public`, `${APP}/vite.config.ts`, `${APP}/vitest.config.ts`, `${APP}/playwright.config.ts`, `${APP}/package.json`],
  task: `Build the full offline client in ${APP} on @web-games/kit and @web-games/${SLUG}-core. Do NOT create src/online (M5 does); leave a hidden "Account" seam in settings. Do not add dependencies beyond what M1 added (bun.lock is frozen).
- Arena (PixiJS v8): renderer reads core state each frame with interpolation between fixed ticks; pooled sprites from the atlases with code-drawn fallbacks (Graphics) when an atlas/frame is missing (src/art/files may be filled in parallel by the Art milestone); gates with count labels, hit flashes, unit-cancel particles, tower damage states, champion ability effects, screen shake (off with reduced motion); 60fps target with 400 units: add an in-dev perf overlay and a Playwright perf check that records average frame time with a stress level.
- Controls: drag anywhere / mouse move to aim the cannon; tap/space to fire champion when charged; keyboard arrows; pause on blur (kit lifecycle).
- Screens: home (key art, play, daily, base), world map with 60 levels and stars, pre-level loadout (champion pick), battle HUD (crowd count, charge meter, tower HP, pause), win/lose sheet with stars, coins and retry/next, upgrades shop, champions, base-building screen, daily challenge (one try counts for the score, unlimited practice), stats, settings (sound, music, haptics, reduced motion, high contrast, left-handed HUD), how-to-play, onboarding (first level teaches aiming, gates, champion), credits.
- Save/resume via the core save schema in kit save store; audio + haptics via kit (original SFX made in code with WebAudio, no downloaded sounds).
- Layout: portrait-first mobile (360-430px), landscape and desktop (arena centered with side panels, never stretched); safe areas; no horizontal scroll; 44px targets; text contrast >= 4.5:1.
- Tests: unit tests for input mapping, interpolation, save round trip, shop/base flows; Playwright e2e at 390x844 and 1280x800 that completes level 1 (drive input deterministically via a test hook), buys an upgrade, builds a base building, and plays the daily practice; screenshots of home, map, battle mid-fight, win sheet, base, shop to ${EVID}/M3/.`,
  criteria: [
    'Level 1 is winnable through the real UI in Playwright at 390x844 and 1280x800; screenshots of all key screens exist and look complete (reviewer opens them)',
    'Pixi arena renders from core state with pooled sprites and code-drawn fallbacks; perf check with the stress level reports average frame time <= 20ms in headless Chromium (or documents the GPU limitation and shows the sim/render cost per frame)',
    'Campaign map (60 levels, stars), upgrades, champions, base building, daily practice, settings, how-to, onboarding exist and use core rules; progress survives reload (tested)',
    'No horizontal overflow at 360px; desktop layout uses width sensibly; 44px targets; contrast tested',
    'No network calls in this milestone; app typecheck, tests, build and biome pass',
  ],
  checks: [...APP_CHECKS, `cd ${APP} && bunx playwright test 2>&1 | tail -40`, `ls ${EVID}/M3 | head -40`],
}

const M4 = {
  id: 'M4', phase: 'M4 Online server', title: 'Register the game in the generic arcade backend with server-side replay',
  commit: `feat(api): add ${SLUG} to the arcade online backend with replay validation [${TAG}/M4]`,
  parallel: true,
  extraStage: [],
  owns: ['apps-games/arcade-contract/src/games.ts', 'apps-games/arcade-contract/test', 'packages/api/src/games/arcade', 'packages/api/package.json', 'apps/web/app/arcade', 'docs-public/legal', 'docs-internal/architecture', 'docs-internal/openapi/api.yaml', 'bun.lock'],
  task: `Wire the game into the existing generic arcade online stack (no new tables expected: check packages/db/migrations/0017_arcade_online.sql and packages/api/src/games/arcade/drizzle-store.ts; if the game id is a free text column no migration is needed. If a migration WOULD be needed, stop and report it in out_of_scope_needs instead of writing one).
- Add { id: "${SLUG}", bundleId: "app.w3dev.${SLUG.replace(/-/g, '')}" } to ARCADE_GAMES; add @web-games/${SLUG}-core as a workspace dependency of packages/api and register its core in packages/api/src/games/arcade/registry.ts like tideTiles; update any test that counts games.
- Make sure the server's replay limits fit this game (a daily run is up to N ticks of input; check body-limit and too_long handling); measure replay time for a max-length log and keep it under 250ms (test).
- Tests in packages/api for this game: daily submit with a genuine input log accepted and ranked; forged score, tampered log, wrong date seed rejected; leaderboard ordering; account deletion covers this game's rows; cloud save validated by the core save validator.
- Legal/support: add the game to apps/web/app/arcade (games.ts list and pages) with privacy text sourced from docs-public/legal (mirror an existing arcade game); internal doc docs-internal/architecture/${SLUG}-online.md; OpenAPI entries if the arcade paths enumerate game ids.`,
  criteria: [
    'Game registered in ARCADE_GAMES and the API arcade registry; no DB migration added (or the need was reported instead)',
    'Server replays submitted input logs with the core: genuine accepted, forged/tampered/wrong-seed rejected; max-length replay < 250ms (tested)',
    'Existing arcade tests still pass; new API tests pass; account deletion and save validation cover the new game',
    'Arcade legal/support pages include the game; internal doc added',
  ],
  checks: ['cd packages/api && bun test src/games/arcade 2>&1 | tail -60', 'cd packages/api && bunx tsc --noEmit 2>&1 | tail -30', 'cd apps-games/arcade-contract && bun run test 2>&1 | tail -30', 'bunx biome check packages/api/src/games/arcade apps-games/arcade-contract apps/web/app/arcade', 'cd apps/web && bun run build 2>&1 | tail -30'],
}

const M5 = {
  id: 'M5', phase: 'M5 Online client', title: 'Optional sign-in, cloud save sync and daily leaderboard in the app',
  commit: `feat(${SLUG}): optional sign-in, cloud save and daily leaderboard [${TAG}/M5]`,
  owns: [`${APP}/src`, `${APP}/test`, `${APP}/e2e`, `${APP}/.env.example`, `${APP}/vite.config.ts`, `${APP}/package.json`, 'bun.lock', KB],
  task: `Add optional online features using @web-games/arcade-online exactly like apps-games/merge-trails/src/online (createAuth, createAccount, createLeaderboard, daily queue, sync merge, ProviderButtons, AccountSheet, LeaderboardView). Env config via VITE_* like merge-trails (document in .env.example; no secrets).
- Guest -> Google/Apple linking, sign out, account sheet, delete account.
- Cloud save sync with the arcade sync-merge (offline-first; never blocks play).
- Daily challenge: the scored attempt submits the encoded input log from the core; queued offline and retried; leaderboard view with top N and own rank.
- With no env config or no network, online UI is hidden/disabled gracefully.
- Tests: auth transitions and sync conflicts with mocks; daily submit payload equals the core encoding and is accepted by the core replay in-test; offline e2e (Playwright offline context) proves the game works.`,
  criteria: [
    'Online built on @web-games/arcade-online mirroring merge-trails; app works fully with network off or no env (offline e2e passes)',
    'Daily submissions carry the core-encoded input log that the core replay accepts (tested); offline queue retries',
    'Account linking, sign out and delete work against the arcade API contract (mocked tests); leaderboard shows top N and own rank',
    'No secrets committed; env documented; app typecheck, tests, build and biome pass',
  ],
  checks: [...APP_CHECKS, `cd ${APP} && bunx playwright test 2>&1 | tail -40`, `git -C ${WT} grep -nE "AIza|sk-[A-Za-z0-9]{20}|BEGIN PRIVATE KEY" -- ${APP} || echo NO_SECRETS`],
}

const M6 = {
  id: 'M6', phase: 'M6 Release wiring', title: 'Registry, Cloudflare deploy, CI, docs, full repo checks',
  commit: `chore(${SLUG}): register for web deploy and CI, docs and knowledge base [${TAG}/M6]`,
  owns: ['scripts/games/registry-games.ts', 'scripts/games/cloudflare.ts', 'scripts/games', '.github/workflows/web-games-ci.yml', 'docs-internal/gaming', EPIC, 'tasks/STATUS.md', KB, APP],
  task: `- Add an engine "web" entry for ${APP} to scripts/games/registry-games.ts and the slug to the slugs array in scripts/games/cloudflare.ts; update any registry/cloudflare tests that count games; run "bun run games:cloudflare build" for this slug if the script supports one slug, else run the cloudflare test.
- Make sure .github/workflows/web-games-ci.yml covers the new packages (paths/jobs) like merge-trails, and the CI workflow test passes.
- Docs: docs-internal/gaming entry (run, env vars, architecture: sim/render split, determinism rules, replay, art pipeline); ${EPIC}/STATUS.md and tasks/STATUS.md updated (built, awaiting owner QA); knowledge base complete (open questions: confirm brand name, native builds later, live QA of leaderboard after deploy).
- Run the full repo checks below and fix anything new.`,
  criteria: [
    'Game registered (registry-games.ts + cloudflare slugs); cloudflare and registry tests pass; the site build has index.html with /assets/*.js',
    'web-games CI covers the game and its CI test passes',
    'Docs, epic status and knowledge base complete with open questions',
    'Repo-wide check, typecheck, web-games:test, web-games:build, arcade API tests and registry tests pass (or fail only with baseline-recorded errors)',
  ],
  checks: [...FULL_CHECKS],
}

// ---------------- Run ----------------
phase('M0 Preflight')
const pre = await agent(
  `Set up the worktree for epic 32. Run from ${REPO} (do not modify the main checkout's files or branch):
1) git -C ${REPO} fetch origin
2) If ${WT} already exists as a worktree on ${BRANCH}, reuse it. Else if local branch ${BRANCH} exists, "git -C ${REPO} worktree add ${WT} ${BRANCH}". Else "git -C ${REPO} worktree add -b ${BRANCH} ${WT} origin/main".
3) cd ${WT} && bun install --frozen-lockfile
4) Baseline inside ${WT} (do not fix anything; record pass/fail + last ~20 lines each):
   - bun run check 2>&1 | tail -20  (if this modified files, run "git -C ${WT} checkout -- ." so "git status --short" is empty again)
   - bun run typecheck 2>&1 | tail -30
   - bun run web-games:test 2>&1 | tail -30
   - bun run web-games:build 2>&1 | tail -20
   - cd packages/api && bun test src/games/arcade 2>&1 | tail -30
   - bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts scripts/games/cloudflare.test.ts 2>&1 | tail -20
5) Facts: (a) "npm view pixi.js version" -> pixi_version; (b) the lowest free dev port >= 4036 not used in any apps-games/*/vite.config.ts -> free_dev_port; (c) art providers: ToolSearch("select:mcp__t3-code__orchestrator_capabilities") then orchestrator_capabilities({}); report for "codex" and "antigravity" whether canRunChildTask is true and the models listed (art_providers.codex / .agy as short strings like "ok: gpt-6.2-sol" or "unavailable: <reason>"); then ToolSearch("generate image") and ToolSearch("remove background") and list matching MCP tool names in art_providers.mcp_image_tools. If orchestrator_capabilities cannot be loaded, also run "codex --version; codex login status" and report.
6) ok=true if the worktree is on ${BRANCH} at origin/main with clean status and bun install succeeded (baseline failures and missing art providers do not make ok false; list them in problems).`,
  { label: 'preflight', phase: 'M0 Preflight', model: 'haiku', schema: PREFLIGHT_SCHEMA },
)
if (!pre || !pre.ok) throw new Error(`Preflight failed: ${JSON.stringify(pre)}`)
BASELINE = JSON.stringify(pre.baseline.map((b) => ({ command: b.command, passed: b.passed, tail: b.passed ? '' : b.tail.slice(-600) })))
PRE_INFO = JSON.stringify({ free_dev_port: pre.free_dev_port, pixi_version: pre.pixi_version, art_providers: pre.art_providers })
log(`Worktree ready at ${pre.head_sha}; pixi ${pre.pixi_version}; port ${pre.free_dev_port}; art: codex=${pre.art_providers.codex}, agy=${pre.art_providers.agy}`)

await runMilestone(M1)
// Simulation core and art in parallel (disjoint files).
await Promise.all([runMilestone(M2), runMilestone(ART)])
// App and online server in parallel (disjoint files; only M4 may touch bun.lock).
await Promise.all([runMilestone(M3), runMilestone(M4)])
await runMilestone(M5)
await runMilestone(M6)

phase('Final review')
const finalChecks = await agent(
  `In ${WT}, run each command from the worktree root and report pass/fail with the last ~25 lines. Do not edit files.\n${[...FULL_CHECKS, `cd ${CORE} && bun run verify:levels 2>&1 | tail -30`, `cd ${APP} && bunx playwright test 2>&1 | tail -40`, 'git status --short'].map((c) => `- ${c}`).join('\n')}`,
  { label: 'final checks', phase: 'Final review', model: 'haiku', schema: CHECK_SCHEMA },
)
const finalReview = await agent(
  `${CTX}\n\nFinal independent review of the WHOLE epic 32 result in ${WT}: "git -C ${WT} log --oneline origin/main..HEAD" and "git -C ${WT} diff origin/main...HEAD". Review only, do not edit.
Check against the owner's request: an original crowd-cannon web game in web tech, built in a worktree and delivered as a PR; PixiJS arena; offline levels + meta; optional online with a server-validated daily leaderboard; art generated with the Codex -> agy -> MCP priority.
Look for problems that only show when milestones combine: client encoding vs server replay mismatch, sim nondeterminism between client and server, render driving the sim, art paths/atlases not loading (fallbacks hiding missing art silently), offline mode making network calls, registry/CI/cloudflare gaps, failing builds or tests, any resemblance to Mob Control's name/look/levels. Run the suites and builds you need yourself, and open the evidence screenshots.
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
1) "git fetch origin" then "git merge --no-edit origin/main" (never rebase or force). On conflicts: "git merge --abort", report pr_url="" with the conflict list, stop.
2) If the merge brought new commits, run "cd ${APP} && bun run typecheck && bun run test", "cd ${CORE} && bun run test" and the registry tests "${REGISTRY_CHECKS[0]}"; if they fail, report and stop without pushing.
3) "git push -u origin ${BRANCH}" (normal push; hooks must run).
4) Create the PR against main: ToolSearch("select:mcp__t3-code__pull_request_create") and call pull_request_create({head: "${BRANCH}", base: "main", title, body}); if unavailable, "gh pr create --base main --head ${BRANCH} --title ... --body-file <file>". If a PR for the branch exists ("gh pr view ${BRANCH} --json url"), reuse it.
Title: "feat(${SLUG}): original crowd-cannon web game with PixiJS arena and arcade leaderboard [epic 32]"
Body (markdown): summary of the game (brand name from ${APP}/src/brand.ts), milestones with commit shas from ${JSON.stringify(report)}, art provenance summary from ${KB}/assets-index.md, owner actions: confirm brand name (${KB}/open-questions.md), browser QA, live leaderboard check after deploy; minor findings ${JSON.stringify(minorFindings)}. Do not merge.
Report the pushed sha and the PR URL.`,
    { label: 'push + PR', phase: 'Ship', model: 'haiku', schema: { type: 'object', properties: { pushed_sha: { type: 'string' }, pr_url: { type: 'string' }, output: { type: 'string' } }, required: ['pushed_sha', 'pr_url', 'output'] } },
  )
} else {
  log('Final review did not pass; not pushing. See blocking findings in the result.')
}

return { worktree: WT, branch: BRANCH, milestones: report, finalReview, ship, minorFindings }
