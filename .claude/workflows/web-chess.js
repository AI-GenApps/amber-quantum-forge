export const meta = {
  name: 'web-chess',
  description: 'Add Chess as a full-v1 web game (@web-games/chess + @web-games/chess-core) in an isolated git worktree: scaffold, registry & CI wiring, headless FIDE rules + AI, puzzles, UI, art review loop, Capacitor packaging, push branch, and open a PR.',
  whenToUse: 'Epic 25 (web game: Chess). Args: .claude/workflows/web-chess-args.json (artGenerator.strategy selects agy | codex | claude-dezi; skipArt: true skips art; pr.draft/baseBranch control PR delivery).',
  phases: [
    { title: 'Preflight', detail: 'isolated worktree, install, art provider check', model: 'haiku' },
    { title: 'Scaffold & Plan', detail: 'task 00: skeletons, registry, CI, knowledge base, epic tasks', model: 'sonnet' },
    { title: 'Build', detail: 'tasks 01-05: FIDE rules + AI, puzzles, save/ELO, board UI, audio', model: 'sonnet' },
    { title: 'Art', detail: 'subagent image generation (agy | codex | claude-dezi) + strict review', model: 'sonnet' },
    { title: 'Finish', detail: 'tasks 06-08: art integration, Capacitor packaging, readiness', model: 'sonnet' },
    { title: 'Ship', detail: 'push branch feat/web-chess and open/update PR', model: 'haiku' },
    { title: 'Report', detail: 'final summary with PR link for the orchestrator', model: 'haiku' },
  ],
}

// ---------- Config ----------
const A = args || {}
const G = A.game || {}
const REPO = A.repo
const WT_ROOT = A.worktreeRoot
const INBOX = A.artInbox
const DATE = A.date
const SKIP_ART = Boolean(A.skipArt)
const ART_GEN = A.artGenerator || {}
const ART_STRATEGY = ART_GEN.strategy || 'agy'
const ART_PROVIDER = (ART_GEN.providers && ART_GEN.providers[ART_STRATEGY]) || null
const PR_CFG = A.pr || {}
const BASE_BRANCH = PR_CFG.baseBranch || 'main'
const PR_DRAFT = Boolean(PR_CFG.draft)
const PR_DRAFT_ON_INCOMPLETE = PR_CFG.draftOnIncomplete !== false
const PR_LABELS = Array.isArray(PR_CFG.labels) ? PR_CFG.labels : []
const SLUG = G.slug || 'chess'
const EPIC = G.epic || '25'
const EPIC_TAG = `${EPIC}-web-${SLUG}`
const EPIC_DIR = `tasks/epics/${EPIC_TAG}`
const BRANCH = G.branch || `feat/web-${SLUG}`
const WT = `${WT_ROOT}/web-${SLUG}`
const SPEC_FILE = `${REPO}/.claude/workflows/web-chess-args.json`
const EVID = `.agents/resources/${DATE}/web-games`
const MAX_FIX = 2
const MAX_ART_ROUNDS = 4
const RETRY_ROUNDS = 3
if (!REPO || !WT_ROOT || !G.slug) throw new Error('args must include repo, worktreeRoot, and game.slug (see web-chess-args.json)')

// ---------- Concurrency ----------
function semaphore(n) {
  let active = 0
  const queue = []
  const next = () => {
    if (active >= n || !queue.length) return
    active++
    const { fn, resolve } = queue.shift()
    Promise.resolve()
      .then(fn)
      .then(resolve, () => resolve(null))
      .finally(() => { active--; next() })
  }
  return fn => new Promise(resolve => { queue.push({ fn, resolve }); next() })
}
const sonnetSlot = semaphore(3)
const haikuSlot = semaphore(2)
const sonnet = (prompt, opts) => sonnetSlot(() => agent(prompt, { effort: 'high', ...opts, model: 'sonnet' }))
const haiku = (prompt, opts) => haikuSlot(() => agent(prompt, { effort: 'low', ...opts, model: 'haiku' }))

// ---------- Schemas ----------
const STEP = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['done', 'blocked'] },
    summary: { type: 'string' },
    filesChanged: { type: 'array', items: { type: 'string' } },
    verification: {
      type: 'array',
      items: {
        type: 'object',
        properties: { command: { type: 'string' }, result: { type: 'string', enum: ['pass', 'fail', 'not_run'] }, note: { type: 'string' } },
        required: ['command', 'result'],
      },
    },
    blockers: { type: 'array', items: { type: 'string' } },
  },
  required: ['status', 'summary', 'filesChanged', 'verification', 'blockers'],
}
const VERDICT = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    failures: { type: 'array', items: { type: 'string' } },
    criteria: {
      type: 'array',
      items: {
        type: 'object',
        properties: { criterion: { type: 'string' }, met: { type: 'boolean' }, evidence: { type: 'string' } },
        required: ['criterion', 'met', 'evidence'],
      },
    },
    notes: { type: 'string' },
  },
  required: ['pass', 'failures', 'criteria', 'notes'],
}
const COMMIT = {
  type: 'object',
  properties: { committed: { type: 'boolean' }, sha: { type: 'string' }, message: { type: 'string' }, notes: { type: 'string' } },
  required: ['committed', 'sha', 'message', 'notes'],
}
const PREFLIGHT = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    worktreeReady: { type: 'boolean' },
    head: { type: 'string' },
    artProviderReady: { type: 'boolean' },
    notes: { type: 'string' },
  },
  required: ['ok', 'worktreeReady', 'head', 'artProviderReady', 'notes'],
}
const BIBLE = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    batches: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, assets: { type: 'array', items: { type: 'string' } } }, required: ['id', 'assets'] } },
    notes: { type: 'string' },
  },
  required: ['ok', 'batches', 'notes'],
}
const SEND = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['delivered', 'partial', 'provider_unavailable', 'timeout'] },
    filesFound: { type: 'array', items: { type: 'string' } },
    missing: { type: 'array', items: { type: 'string' } },
    generatorReply: { type: 'string' },
  },
  required: ['status', 'filesFound', 'missing', 'generatorReply'],
}
const REVIEW = {
  type: 'object',
  properties: {
    accepted: { type: 'array', items: { type: 'string' } },
    rejected: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, reasons: { type: 'string' } }, required: ['id', 'reasons'] } },
    nextBriefWritten: { type: 'boolean' },
    notes: { type: 'string' },
  },
  required: ['accepted', 'rejected', 'nextBriefWritten', 'notes'],
}
const SHIP = {
  type: 'object',
  properties: {
    pushed: { type: 'boolean' },
    branch: { type: 'string' },
    baseBranch: { type: 'string' },
    head: { type: 'string' },
    aheadOfBase: { type: 'number' },
    prUrl: { type: 'string' },
    prNumber: { type: 'number' },
    prDraft: { type: 'boolean' },
    prCreated: { type: 'boolean' },
    notes: { type: 'string' },
  },
  required: ['pushed', 'branch', 'baseBranch', 'head', 'aheadOfBase', 'prUrl', 'prDraft', 'prCreated', 'notes'],
}

// ---------- Scope & rules ----------
const GAME_ALLOWED = [
  `apps-games/${SLUG}/**`,
  `apps-games/${SLUG}-core/**`,
  `.agents/games/${SLUG}/**`,
  `${EVID}/${SLUG}/**`,
  `${EPIC_DIR}/**`,
]
const SCAFFOLD_ALLOWED = [
  ...GAME_ALLOWED,
  'tasks/STATUS.md',
  'bun.lock',
  'biome.json',
  'knip.json',
  'scripts/games/registry-types.ts',
  'scripts/games/registry-games.ts',
  'scripts/games/*.test.ts',
  '.github/workflows/web-games-ci.yml',
]
const GAME_VERIFY = [
  `bun run --filter '@web-games/${SLUG}*' typecheck`,
  `bun run --filter '@web-games/${SLUG}*' test`,
  `bun run --filter '@web-games/${SLUG}' build`,
  `bunx biome check apps-games/${SLUG} apps-games/${SLUG}-core`,
]
const SCAFFOLD_VERIFY = [
  ...GAME_VERIFY,
  'bunx biome check apps-games scripts/games',
  'bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts',
]

function rules(allowed, isScaffold) {
  return `
Hard rules for this run:
- WORKSPACE: work ONLY in the git worktree ${WT} (branch ${BRANCH}). Begin every shell command with \`cd ${WT} && \` and use absolute paths for file tools. Before your first write, confirm \`git -C ${WT} rev-parse --abbrev-ref HEAD\` prints ${BRANCH}. Never modify ${REPO} or any other worktree. Never switch branches, push, force, rebase, reset, stash, or rewrite history.
- SPEC: owner decisions and the Chess game spec are in ${SPEC_FILE} (read-only). Decisions there are final.
- SCOPE: you may modify ONLY: ${allowed.join(', ')}. If a task needs a change outside these paths, do NOT make it: return status=blocked naming the file and exact change. ${isScaffold ? '' : 'Do not add or change dependencies or touch bun.lock; the scaffold already pinned the full v1 dependency set. Never modify apps-games/web-kit.'}
- NO VISUAL QA: never open a browser, Playwright, Chromium, agent-browser, simulator, emulator or device, and never screenshot the app; never build an APK or install a JDK. Verify headlessly with Vitest (happy-dom), tsc, vite build and Biome.
- Stack: TypeScript (strict, no \`any\`), Preact, Vite, Vitest, Capacitor 8, DOM/SVG/Canvas 2D, @web-games/kit. No external chess libraries or game engines.
- Repo style: no source code comments unless explicitly required, named imports only (except React/Preact defaults if needed), keep files <= 300 lines (repo pre-commit max-lines hook!).
- Fonts: OFL fonts from github.com/google/fonts bundled as woff2 under apps-games/${SLUG}/public/fonts with OFL.txt.
- Audio: CC0 only (Kenney or explicit CC0 source); record source URL and licence per file.
- Throwaway downloads go under ${WT_ROOT}/scratch/${SLUG}/ (delete when done), never /tmp.
- Evidence goes under ${EVID}/${SLUG}/. Keep .agents/games/${SLUG}/ updated in the same commit as any decision or number change.
- Never fabricate verification output. Run the commands and read the real output.
- If mintlify pre-commit hook crashes with "Cannot find module", run \`rm -rf $TMPDIR/bunx-*-mintlify@latest\` and retry.
- Commits: conventional format, no Co-Authored-By or "Generated with" lines, never --no-verify.`
}

// ---------- Task runner: implement -> independent verify -> fix (max 2) -> commit ----------
async function runTask(t, extra = '') {
  const isScaffold = t.kind === 'scaffold'
  const allowed = isScaffold ? SCAFFOLD_ALLOWED : GAME_ALLOWED
  const verifyCmds = (t.verify || (isScaffold ? SCAFFOLD_VERIFY : GAME_VERIFY)).map(c => `  cd ${WT} && ${c}`).join('\n')
  const source = t.inline
    ? `Full task specification:\n${t.inline}`
    : `Task file: ${EPIC_DIR}/${t.file} (read it fully along with ${EPIC_DIR}/STATUS.md).`
  const commitMsg = t.commitMessage || `<type>(${SLUG}): <summary> [${EPIC_TAG}/${t.id}]`
  const label = `${SLUG} ${t.id}`

  const impl = await sonnet(
    `You are implementing task ${t.id} ("${t.title}") of epic ${EPIC_TAG}.
${source}
${extra}
Inspect git status/diff first in case partial uncommitted work exists from an earlier attempt.
Implement everything required with thorough tests, respecting the repo 300-line file limit. Run every verification command and report real results:
${verifyCmds}
${isScaffold ? '' : `Tick completed checklist items in ${EPIC_DIR}/${t.file} and mark task in-progress in ${EPIC_DIR}/STATUS.md.`}
Do NOT commit. Return status=blocked only for blockers outside your control.
${rules(allowed, isScaffold)}`,
    { label: `${label} implement`, phase: t.phase, schema: STEP },
  )
  if (!impl) return { id: t.id, ok: false, reason: 'implement agent died' }
  if (impl.status === 'blocked') return { id: t.id, ok: false, reason: `blocked: ${impl.blockers.join('; ')}`, impl }

  let verdict = null
  for (let attempt = 0; attempt <= MAX_FIX; attempt++) {
    verdict = await sonnet(
      `You are an independent, skeptical verifier for task ${t.id} ("${t.title}") of epic ${EPIC_TAG}.
${source}
${extra}
1. Inspect uncommitted changes in ${WT}: git status, git diff, untracked files.
2. Re-run every verification command yourself:
${verifyCmds}
3. Check every acceptance criterion with concrete evidence (file:line, command output).
4. Fail for: edits outside allowed paths, files > 300 lines, TypeScript \`any\`, placeholder/TODO stubs, skipped/trivial tests, external chess libraries, missing licence records, or broken registry/CI wiring.
Do not modify files. pass=true only if every criterion is met and every command passes.
${rules(allowed, isScaffold)}`,
      { label: `${label} verify${attempt ? ' #' + (attempt + 1) : ''}`, phase: t.phase, schema: VERDICT },
    )
    if (!verdict) return { id: t.id, ok: false, reason: 'verify agent died' }
    if (verdict.pass || attempt === MAX_FIX) break
    log(`${label}: verification failed (${verdict.failures.length} issues), fix ${attempt + 1}/${MAX_FIX}`)
    const fix = await sonnet(
      `Fix verification failures for task ${t.id} ("${t.title}") in ${WT}.
${source}
${extra}
Failures:
${verdict.failures.map((f, i) => `${i + 1}. ${f}`).join('\n')}
Unmet criteria:
${verdict.criteria.filter(c => !c.met).map(c => `- ${c.criterion}: ${c.evidence}`).join('\n')}
Fix root causes without weakening tests, re-run verification commands, and report. Do NOT commit.
${rules(allowed, isScaffold)}`,
      { label: `${label} fix #${attempt + 1}`, phase: t.phase, schema: STEP },
    )
    if (!fix) return { id: t.id, ok: false, reason: 'fix agent died' }
    if (fix.status === 'blocked') return { id: t.id, ok: false, reason: `blocked during fix: ${fix.blockers.join('; ')}` }
  }
  if (!verdict.pass) return { id: t.id, ok: false, reason: `failed verification after ${MAX_FIX} fixes`, failures: verdict.failures }

  const commitPrompt = `Commit task ${t.id} of epic ${EPIC_TAG} in ${WT} (branch ${BRANCH}).
1. Mark task ${t.id} [x] in ${EPIC_DIR}/STATUS.md.
2. Run \`cd ${WT} && bunx biome check --write <changed files>\` on files changed by this task.
3. Stage only this task's files inside allowed paths (${allowed.join(', ')}). Never git add -A; never stage node_modules, dist, .DS_Store, or secrets.
4. Commit with format: ${commitMsg} (header < 100 chars). Never --no-verify. If hooks fail, return committed=false with hook output in notes.
5. Verify git status --porcelain and return the new sha. Do not push.
${rules(allowed, isScaffold)}`
  let commit = await haiku(commitPrompt, { label: `${label} commit`, phase: t.phase, schema: COMMIT })
  if (!commit || !commit.committed) {
    commit = await sonnet(
      `${commitPrompt}\nPrevious commit attempt failed: ${commit ? commit.notes : 'agent died'}.\nFix hook causes (lint, format, max-lines, staged-types) within this task's files only, re-verify, then commit.`,
      { label: `${label} commit-fix`, phase: t.phase, schema: COMMIT },
    )
  }
  if (!commit || !commit.committed) return { id: t.id, ok: false, reason: `commit failed: ${commit ? commit.notes : 'agent died'}` }
  log(`${label} committed ${commit.sha}`)
  return { id: t.id, ok: true, sha: commit.sha, summary: impl.summary }
}

async function runSequence(tasks, extraFor) {
  const results = []
  for (const t of tasks) {
    const r = await runTask(t, extraFor ? extraFor(t) : '')
    results.push(r)
    if (!r.ok) { log(`${SLUG}: stopped at task ${t.id} (${r.reason})`); break }
  }
  return results
}

// ---------- Art track (optional via skipArt) ----------
const ART_RUBRIC = `
Art acceptance rubric (accept ONLY if every point holds):
1. No unintended text, letters, numbers, signatures, logos, or watermarks.
2. No anatomy, perspective, symmetry, or melting/merging construction errors.
3. Strict style consistency with art-bible.md and all previously accepted assets (palette, lighting, texture, framing).
4. Crisp readability at display size (icons at 48/96px, portraits and backdrops at in-game scale).
5. Real alpha channel on transparent assets, no checkerboard/halo; no unintended borders on opaque assets.
6. Safe areas respected (title band on key-art, calm low-detail centre on backdrops).
7. No generic AI tells (plastic gloss, uncanny faces, random sparkles, muddy gradients).`

async function runBatch(base, batchId, assets, maxRounds, out) {
  let pending = assets.slice()
  const acc = []
  let reasons = []
  let ended = 'done'
  const targetJson = JSON.stringify({
    providerInstanceId: ART_PROVIDER.providerInstanceId,
    model: ART_PROVIDER.model,
    ...(ART_PROVIDER.options ? { options: ART_PROVIDER.options } : {}),
  })
  for (let r = 1; r <= maxRounds && pending.length; r++) {
    const dir = `${base}/${batchId}/round-${r}`
    const sent = await haiku(
      `Delegate one art generation batch to the configured image-generation subagent (${ART_STRATEGY}: ${ART_PROVIDER.providerInstanceId}/${ART_PROVIDER.model}) and wait for completion.
1. Confirm ${dir}/brief.md exists; mkdir -p ${dir}/out. If ${dir}/out/manifest.json and all PNGs (${pending.join(', ')}) exist, skip delegation and report status=delivered.
2. Load T3 orchestration tools via ToolSearch ("select:mcp__t3-code__orchestrator_capabilities,mcp__t3-code__delegate_task,mcp__t3-code__task_status").
3. Call orchestrator_capabilities({}) once to confirm ${ART_PROVIDER.providerInstanceId} with model ${ART_PROVIDER.model} is available (canRunChildTask=true). If unavailable, return status=provider_unavailable with the exact reason.
4. Call delegate_task with:
   - target: ${targetJson}
   - mode: "sync" (if sync times out or returns a taskId, follow its next instruction until done)
   - clientRequestId: "web-chess-${batchId}-r${r}-${ART_STRATEGY}"
   - task: "Art generation batch ${SLUG} / ${batchId} / round ${r} for ${G.title}. ${ART_PROVIDER.instructions} Read ${base}/art-bible.md and ${dir}/brief.md, and match accepted assets in ${base}/accepted/. Generate every asset in the brief at the stated dimensions and transparency: ${pending.join(', ')}. Save each final image as PNG to ${dir}/out/<assetId>.png using exact ids, and write ${dir}/out/manifest.json (array of {assetId, file, model, prompt, size, transparent, notes}). Review your own outputs before saving and regenerate anything with text, artefacts, or style drift. Do not modify any repository files; write ONLY under ${dir}/out/. When done, reply ART-DONE ${dir}/out (or ART-PARTIAL with the reason)."
5. List ${dir}/out. Set filesFound = asset ids with a PNG present; missing = expected ids (${pending.join(', ')}) without a PNG. Copy the subagent's summary into generatorReply. Do not generate images yourself.`,
      { label: `${SLUG} art ${batchId} r${r} gen (${ART_STRATEGY})`, phase: 'Art', schema: SEND },
    )
    if (!sent || sent.status === 'provider_unavailable') {
      ended = 'unavailable'
      out.notes.push(`art provider ${ART_STRATEGY} unavailable at ${batchId} r${r}`)
      reasons = pending.map(id => ({ id, reasons: `provider ${ART_STRATEGY} unavailable` }))
      break
    }
    const last = r === maxRounds
    const review = await sonnet(
      `Strict art reviewer for "${G.title}", batch ${batchId}, round ${r}/${maxRounds}.
Expected: ${pending.join(', ')}. Read ${base}/art-bible.md, ${dir}/brief.md, ${dir}/out/, and ${base}/accepted/.
Check dimensions/alpha with python3 PIL or magick, create contact sheets in ${dir}/review/, VIEW every image with Read, write ${dir}/review/review.md.
Copy accepted PNGs to ${base}/accepted/ and append to ${base}/accepted/manifest.json.
${last ? 'Final round: do not write another brief.' : `If any rejected, write ${base}/${batchId}/round-${r + 1}/brief.md for rejected ids only with actionable fixes and set nextBriefWritten=true.`}
${ART_RUBRIC}
Write only under ${base}.`,
      { label: `${SLUG} art ${batchId} r${r} review`, phase: 'Art', schema: REVIEW },
    )
    if (!review) { ended = 'review_died'; reasons = pending.map(id => ({ id, reasons: 'review agent died' })); break }
    acc.push(...review.accepted)
    pending = review.rejected.map(x => x.id)
    reasons = review.rejected
    if (pending.length && !last && !review.nextBriefWritten) { ended = 'exhausted'; break }
    if (pending.length && last) ended = 'exhausted'
  }
  return { accepted: acc, pending, reasons, ended }
}

async function artTrack() {
  if (SKIP_ART || !ART_PROVIDER) {
    return { status: 'skipped', strategy: ART_STRATEGY, accepted: [], rejected: [], notes: ['skipArt=true or artGenerator.strategy not configured; using SVG/code-drawn placeholders'] }
  }
  const base = `${INBOX}/${SLUG}`
  const out = { status: 'ok', strategy: ART_STRATEGY, accepted: [], rejected: [], notes: [] }
  const bible = await sonnet(
    `Art director for "${G.title}" (${SLUG}). Read ${SPEC_FILE} (game.artStyle, game.artAssets) and ${WT}/.agents/games/${SLUG}/product.md.
Write OUTSIDE the repo under ${base}:
1. ${base}/art-bible.md (palette hex values, materials, lighting, framing, display sizes, rubric).
2. ${base}/b1/round-1/brief.md, ${base}/b2/round-1/brief.md (<= 12 assets per batch, exact ids, sizes, transparency, delivery contract).
${ART_RUBRIC}
Write only under ${base}.`,
    { label: `${SLUG} art-bible`, phase: 'Art', schema: BIBLE },
  )
  if (!bible || !bible.ok || !bible.batches.length) {
    out.status = 'failed'
    out.notes.push(`art bible failed: ${bible ? bible.notes : 'agent died'}`)
    return out
  }
  const exhausted = []
  for (let i = 0; i < bible.batches.length; i++) {
    const b = bible.batches[i]
    const res = await runBatch(base, b.id, b.assets, MAX_ART_ROUNDS, out)
    out.accepted.push(...res.accepted)
    if (res.ended === 'unavailable' || res.ended === 'review_died') {
      out.status = 'provider_unavailable'
      out.rejected.push(...res.reasons)
      return out
    }
    exhausted.push(...res.reasons.filter(x => res.pending.includes(x.id)))
    if (i === 0 && res.accepted.length < 2) {
      out.status = 'style_anchor_failed'
      out.notes.push('style anchor needs >= 2 accepted assets')
      out.rejected.push(...exhausted)
      return out
    }
  }
  if (exhausted.length) {
    const retryIds = exhausted.map(x => x.id)
    const brief = await sonnet(
      `Art director for "${G.title}". Write ${base}/retry/round-1/brief.md for rejected assets: ${exhausted.map(x => `${x.id} (${x.reasons})`).join('; ')}. Match ${base}/accepted/ and ${base}/art-bible.md. Write only under ${base}.`,
      { label: `${SLUG} art retry-brief`, phase: 'Art', schema: { type: 'object', properties: { written: { type: 'boolean' }, notes: { type: 'string' } }, required: ['written', 'notes'] } },
    )
    if (brief && brief.written) {
      const res = await runBatch(base, 'retry', retryIds, RETRY_ROUNDS, out)
      out.accepted.push(...res.accepted)
      out.rejected.push(...res.reasons.filter(x => res.pending.includes(x.id)).map(x => ({ id: x.id, reasons: `final: ${x.reasons}` })))
    } else {
      out.rejected.push(...exhausted)
    }
  }
  return out
}

// ---------- Task 00: Scaffold, Registry, CI, Knowledge Base & Epic Plan ----------
function scaffoldAndPlanTask() {
  const codeTasks = (A.tasks || []).filter(t => t.id !== '00')
  return {
    id: '00',
    title: 'Scaffold packages, registry, CI, knowledge base and epic task files',
    kind: 'scaffold',
    phase: 'Scaffold & Plan',
    commitMessage: `feat(${SLUG}): scaffold packages, registry, CI, and epic ${EPIC} plan [${EPIC_TAG}/00]`,
    inline: `Scaffold and plan "${G.title}" (${SLUG}, epic ${EPIC}) in ${WT}. Read ${SPEC_FILE} and inspect apps-games/lantern-loops/ + apps-games/lantern-loops-core/ as the exact structural reference.
Deliverables:
1. Packages: create apps-games/${SLUG} (@web-games/${SLUG}) and apps-games/${SLUG}-core (@web-games/${SLUG}-core) with exact-pinned dependencies matching apps-games/lantern-loops/package.json and apps-games/lantern-loops-core/package.json (no extra runtime dependencies). Include vite.config.ts, vitest.config.ts, tsconfig.json, index.html, capacitor.config.ts (appId: app.w3dev.${SLUG}, appName: "${G.title}", webDir: dist), minimal src/main.tsx + smoke test, and core src/index.ts + smoke test. Run \`bun install\` so bun.lock is updated cleanly.
2. Registry & CI: add "${G.id || SLUG}" to GAME_IDS in scripts/games/registry-types.ts and a full GAME_REGISTRY entry in scripts/games/registry-games.ts (engine: "web", rendering: "dom", platforms: ["android", "ios"], paths: apps-games/${SLUG} + apps-games/${SLUG}-core, source: .agents/games/${SLUG}/ + ${EPIC_DIR}/STATUS.md). Update scripts/games/registry-web.test.ts and scripts/games/web-games-ci-workflow.test.ts as needed. Add apps-games/${SLUG}/** and apps-games/${SLUG}-core/** to .github/workflows/web-games-ci.yml (both push and pull_request paths). Update biome.json and knip.json if existing web games are listed explicitly.
3. Knowledge base .agents/games/${SLUG}/: README.md, product.md, economy.md, content-plan.md (complete list of 60 puzzles across 4 chapters, 5 AI personas + opening books, daily rules), store-listing.md, assets-index.md, decisions-log.md (dated ${DATE}), open-questions.md.
4. Epic ${EPIC_DIR}/: STATUS.md (purpose, decisions, scope fence, task table 00-08) and task files ${codeTasks.map(t => `${t.file} ("${t.title}")`).join('; ')}, each with frontmatter, Goal, Context/Decisions, concrete Implementation Checklist, Files Touched, testable Acceptance Criteria, exact Verification Commands (${GAME_VERIFY.join(' ; ')}), Out of Scope, and Commit message format. Add unchecked line for Epic ${EPIC} — Chess (web game, full v1) to tasks/STATUS.md.`,
  }
}

// ---------- Main ----------
const R = A.resume || {}
const startAt = R.startAt || '00'
const redo = R.redo || []

phase('Preflight')
const pre = await haiku(
  `Preflight for ${SLUG} (epic ${EPIC}) in an isolated git worktree.
1. In ${REPO}: git fetch origin (do not touch main checkout files or branch).
2. mkdir -p ${WT_ROOT}/scratch/${SLUG} ${INBOX}
3. Worktree setup at ${WT} on branch ${BRANCH}:
   - If ${WT} already exists and \`git -C ${WT} rev-parse --abbrev-ref HEAD\` is ${BRANCH}, reuse it and report HEAD (preserve any partial uncommitted work if resuming).
   - Otherwise, if local branch ${BRANCH} exists, run \`git -C ${REPO} worktree add ${WT} ${BRANCH}\`; else run \`git -C ${REPO} worktree add -b ${BRANCH} ${WT} origin/${BASE_BRANCH}\`.
4. Run \`cd ${WT} && bun install --frozen-lockfile\`. Confirm \`git -C ${WT} rev-parse --abbrev-ref HEAD\` is ${BRANCH}.
5. ${SKIP_ART || !ART_PROVIDER ? 'Art is skipped: set artProviderReady=true.' : `Load mcp__t3-code__orchestrator_capabilities via ToolSearch and call orchestrator_capabilities({}). Set artProviderReady=true only if providerInstanceId "${ART_PROVIDER.providerInstanceId}" has canRunChildTask=true and model "${ART_PROVIDER.model}" is listed.`}
ok=true only if worktreeReady${SKIP_ART || !ART_PROVIDER ? '' : ' and artProviderReady'}.`,
  { label: 'preflight', phase: 'Preflight', schema: PREFLIGHT },
)
if (!pre || !pre.ok) return { stoppedAt: 'preflight', preflight: pre }

const out = { slug: SLUG, branch: BRANCH, worktree: WT, scaffold: null, build: [], art: null, finish: [], ship: null, status: 'running' }

if (startAt === '00') {
  phase('Scaffold & Plan')
  out.scaffold = await runTask(scaffoldAndPlanTask())
  if (!out.scaffold.ok) { out.status = `stopped at scaffold: ${out.scaffold.reason}`; return out }
}

const redoNote = t => (redo.includes(t.id)
  ? `RESUME NOTE: task ${t.id} was already committed once. Perform an UPDATE pass integrating only the delta, keep existing passing work intact, and keep task marked done.`
  : '')

phase('Build')
const buildTasks = (A.tasks || []).filter(t => ['01', '02', '03', '04', '05'].includes(t.id) && t.id >= startAt).map(t => ({ ...t, phase: 'Build' }))
const [build, art] = await parallel([
  () => runSequence(buildTasks, redoNote),
  () => artTrack(),
])
out.build = build
out.art = art

if (build.length !== buildTasks.length || !build.every(r => r && r.ok)) {
  out.status = 'stopped in build'
} else {
  phase('Finish')
  const finishTasks = (A.tasks || []).filter(t => ['06', '07', '08'].includes(t.id) && (t.id >= startAt || redo.includes(t.id))).map(t => ({ ...t, phase: 'Finish' }))
  const artFacts = `Art track result: status=${art ? art.status : 'skipped'}; accepted (${INBOX}/${SLUG}/accepted/): ${art && art.accepted.length ? art.accepted.join(', ') : 'none'}; rejected/skipped (keep crisp SVG/code-drawn placeholders and record in assets-index.md): ${art && art.rejected.length ? art.rejected.map(x => `${x.id} (${x.reasons})`).join('; ') : 'none'}.`
  out.finish = await runSequence(finishTasks, t => [redoNote(t), artFacts].filter(Boolean).join('\n'))
  out.status = out.finish.length === finishTasks.length && out.finish.every(r => r && r.ok) ? 'complete' : 'stopped in finish'
}

phase('Ship')
const isDraftPr = PR_DRAFT || (out.status !== 'complete' && PR_DRAFT_ON_INCOMPLETE)
const prTitle = `feat(${SLUG}): add ${G.title || 'Chess'} web game [epic ${EPIC}]`
const taskSummaryLines = [out.scaffold, ...out.build, ...out.finish]
  .filter(Boolean)
  .map(r => `- [${r.ok ? 'x' : ' '}] Task ${r.id}: ${r.ok ? `committed ${r.sha}` : `stopped (${r.reason})`}`)
  .join('\n')
out.ship = await haiku(
  `Push branch ${BRANCH} from worktree ${WT} and open (or return existing) Pull Request against ${BASE_BRANCH}.
1. Run in ${WT}: \`git status --porcelain\` (report any leftovers in notes; do not commit them), \`git fetch origin\`, \`head=$(git rev-parse HEAD)\`, \`aheadOfBase=$(git rev-list --count origin/${BASE_BRANCH}..HEAD)\`.
2. If aheadOfBase == 0: set pushed=false, prCreated=false, prUrl="", prDraft=${isDraftPr}, and explain in notes. Stop here.
3. Run \`cd ${WT} && git push -u origin ${BRANCH}\` (plain push, never --force, never --no-verify).
4. Open or reuse the PR targeting \`${BASE_BRANCH}\` with title "${prTitle}", draft=${isDraftPr}${PR_LABELS.length ? `, labels=${JSON.stringify(PR_LABELS)}` : ''}, and a concise markdown body covering:
   - Summary of Chess (@web-games/${SLUG} + @web-games/${SLUG}-core, Epic ${EPIC})
   - Workflow status: ${out.status}
   - Task checklist:\n${taskSummaryLines || '- (no tasks recorded)'}
   - Art status: ${out.art ? `${out.art.status} (${out.art.accepted.length} accepted, ${out.art.rejected.length} rejected)` : 'skipped'}
   - Verification commands run and owner browser QA note.
   First try loading \`mcp__t3-code__pull_request_create\` via ToolSearch and calling \`pull_request_create({ head: "${BRANCH}", base: "${BASE_BRANCH}", title, body, draft: ${isDraftPr}${PR_LABELS.length ? `, labels: ${JSON.stringify(PR_LABELS)}` : ''} })\`.
   If \`pull_request_create\` is unavailable, run in ${WT}: check \`gh pr view ${BRANCH} --json url,number,isDraft\` first; if none exists, run \`gh pr create --base ${BASE_BRANCH} --head ${BRANCH} --title ... --body ...${isDraftPr ? ' --draft' : ''}${PR_LABELS.map(l => ` --label "${l}"`).join('')}\`.
5. Never merge the PR and never remove the worktree ${WT}. Return pushed, branch, baseBranch, head, aheadOfBase, prUrl, prNumber, prDraft, prCreated, notes.`,
  { label: `${SLUG} push & PR`, phase: 'Ship', schema: SHIP },
)

phase('Report')
const report = await haiku(
  `Summarise this ${SLUG} web-game workflow run in under 300 words: status, worktree path, branch, PR URL (and whether draft), committed tasks, where it stopped (if any), and art status. Data: ${JSON.stringify(out)}. Do not modify anything.`,
  { label: 'report', phase: 'Report' },
)
return { ...out, report }
