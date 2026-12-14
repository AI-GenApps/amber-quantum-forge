export const meta = {
  name: 'two-player-pack',
  description: 'Epic 30: 103 original two-player split-screen games (vs Friend + vs Bot, offline) built as a base shell PR plus ten stacked batch PRs via gh stack; no device needed; dryRun is ON by default',
  whenToUse: 'Epic 30. Always run with args.dryRun omitted/true first (validates tools, repo, baseline; commits nothing), then re-run with dryRun:false. args: root (abs path of the repo clone, required), mode "base"|"batch", batch 1-10 (batch mode), art "code"|"codex", date, dryRun, startAt, finalOnly, baseline, report, prepRules (batch mode: only draft the batch rules files into a staging folder outside git, so it can run while the previous batch is still building; B1 then starts from them), stopBefore (B2-B4: stop before that milestone and return baseline/report for the resume; used to overlap batches: run B1-B3 on the unfinished branch below with stopBefore "B4"), needs (array of out-of-scope notes from the stopBefore result; B4 records them in decisions.md/status.md), mergeBelow (with startAt "B4": first merge the finished branch below into this branch with a normal merge commit, resolving shared-file conflicts).',
  phases: [
    { title: 'Dry run', model: 'haiku' },
    { title: 'M0 Preflight', model: 'haiku' },
    { title: 'M1 Scaffold', model: 'sonnet' },
    { title: 'M2 Shell', model: 'sonnet' },
    { title: 'M3 Kits', model: 'sonnet' },
    { title: 'Base final review', model: 'opus' },
    { title: 'Ship base', model: 'sonnet' },
    { title: 'B0 Preflight', model: 'haiku' },
    { title: 'B1 Rules check', model: 'sonnet' },
    { title: 'B2 Cores', model: 'sonnet' },
    { title: 'B3 Views', model: 'sonnet' },
    { title: 'B4 Register + QA', model: 'sonnet' },
    { title: 'Batch final review', model: 'opus' },
    { title: 'Ship batch', model: 'sonnet' },
  ],
}

// ---------------------------------------------------------------- args and constants
const A = args || {}
const MODE = A.mode
const ROOT = typeof A.root === 'string' ? A.root.replace(/\/+$/, '') : ''
const WT_ROOT = `${ROOT}/../aqf-wt`
const DAY = typeof A.date === 'string' && A.date ? A.date : '2026-12-14'
const ART = A.art || 'code'
const DRY = !(A.dryRun === false || A.dryRun === 'false') // dryRun is the DEFAULT; the real run needs dryRun:false
const BATCH_N = A.batch === undefined || A.batch === null ? null : Number(A.batch)
const pad = (n) => String(n).padStart(2, '0')
const EPIC = 'tasks/epics/30-two-player-pack'
const EPIC_TAG = '30-two-player-pack'
const KB = '.agents/games/two-player-pack'
const APP = 'apps-games/two-player'
const CORE = 'apps-games/two-player-core'
const TITLE = 'Duo Arcade (working title)'
const REFS = `${ROOT}/.agents/references/2-player-games`
const PLAN_SRC = `${ROOT}/${KB}/plan.md`
const BATCHES_JSON = `${ROOT}/.claude/workflows/two-player-pack-batches.json`
const branchFor = (n) => (n === 0 ? 'feat/two-player/base' : `feat/two-player/b${pad(n)}`)
const wtFor = (n) => `${WT_ROOT}/two-player-${n === 0 ? 'base' : `b${pad(n)}`}`
const tagFor = (n) => (n === 0 ? 'base' : `b${pad(n)}`)
const DRY_WT = `${WT_ROOT}/two-player-dryrun`
// Rules prep (args.prepRules): batch N+1's rules files are drafted here, outside git, while batch N is still running.
const stageFor = (n) => `${WT_ROOT}/two-player-rules-stage/b${pad(n)}`
const N = MODE === 'batch' ? BATCH_N : 0
const TARGET = { n: N, branch: branchFor(N || 0), wt: wtFor(N || 0), tag: tagFor(N || 0), below: N ? branchFor(N - 1) : 'origin/main' }

// Game data. Kept identical to two-player-pack-batches.json (checked by checksum in dry run and at the start of every real run).
const BATCHES = {
  1: [
    {"id":33,"slug":"tic-tac-toe","name":"Tic Tac Toe","arch":"GT","cx":"S","bot":"H","unclear":false},
    {"id":103,"slug":"four-in-a-row","name":"Four in a Row","arch":"GT","cx":"S","bot":"H","unclear":false},
    {"id":67,"slug":"snakes-ladders","name":"Snakes & Ladders","arch":"CD","cx":"S","bot":"E","unclear":false},
    {"id":35,"slug":"pair-flip","name":"Pair Flip","arch":"CD","cx":"S","bot":"E","unclear":false},
    {"id":31,"slug":"tug-of-war","name":"Tug of War","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":37,"slug":"rock-paper-scissors","name":"Rock Paper Scissors","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":4,"slug":"shape-snap","name":"Shape Snap","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":56,"slug":"quick-math","name":"Quick Math","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":73,"slug":"air-hockey","name":"Air Hockey","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":25,"slug":"cannon-duel","name":"Cannon Duel","arch":"AS","cx":"M","bot":"M","unclear":false},
  ],
  2: [
    {"id":9,"slug":"super-tic-tac-toe","name":"Super Tic Tac Toe","arch":"GT","cx":"M","bot":"M","unclear":false},
    {"id":45,"slug":"checkers","name":"Checkers","arch":"GT","cx":"M","bot":"H","unclear":false},
    {"id":90,"slug":"reversi","name":"Reversi","arch":"GT","cx":"M","bot":"H","unclear":false},
    {"id":58,"slug":"mancala","name":"Mancala","arch":"GT","cx":"M","bot":"H","unclear":false},
    {"id":84,"slug":"dots-and-boxes","name":"Dots and Boxes","arch":"GT","cx":"S","bot":"H","unclear":false},
    {"id":55,"slug":"bubble-nim","name":"Bubble Nim","arch":"GT","cx":"S","bot":"H","unclear":false},
    {"id":64,"slug":"dot-bloom","name":"Dot Bloom","arch":"GT","cx":"M","bot":"M","unclear":false},
    {"id":6,"slug":"wall-dash","name":"Wall Dash","arch":"GT","cx":"M","bot":"H","unclear":false},
    {"id":74,"slug":"chess","name":"Chess","arch":"GT","cx":"S","bot":"H","unclear":false},
    {"id":96,"slug":"fleet-hunt","name":"Fleet Hunt","arch":"GT","cx":"M","bot":"H","unclear":false},
  ],
  3: [
    {"id":10,"slug":"dice-sheet","name":"Dice Sheet","arch":"CD","cx":"M","bot":"M","unclear":false},
    {"id":89,"slug":"dice-sheet-2","name":"Dice Sheet 2","arch":"CD","cx":"M","bot":"M","unclear":true},
    {"id":92,"slug":"shut-the-box","name":"Shut the Box","arch":"CD","cx":"S","bot":"M","unclear":false},
    {"id":26,"slug":"backgammon","name":"Backgammon","arch":"CD","cx":"L","bot":"H","unclear":false},
    {"id":1,"slug":"card-chase","name":"Card Chase","arch":"CD","cx":"L","bot":"M","unclear":false},
    {"id":2,"slug":"mystery-faces","name":"Mystery Faces","arch":"OT","cx":"M","bot":"M","unclear":false},
    {"id":97,"slug":"animal-quiz","name":"Animal Quiz","arch":"OT","cx":"S","bot":"M","unclear":false},
    {"id":81,"slug":"topping-memory","name":"Topping Memory","arch":"OT","cx":"M","bot":"E","unclear":false},
    {"id":7,"slug":"tri-match","name":"Tri-Match","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":13,"slug":"common-symbol","name":"Common Symbol","arch":"RT","cx":"S","bot":"E","unclear":false},
  ],
  4: [
    {"id":34,"slug":"palm-slap","name":"Palm Slap","arch":"RT","cx":"S","bot":"M","unclear":false},
    {"id":42,"slug":"sushi-snatch","name":"Sushi Snatch","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":43,"slug":"mole-pop","name":"Mole Pop","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":47,"slug":"gem-snatch","name":"Gem Snatch","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":70,"slug":"gobble-gators","name":"Gobble Gators","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":72,"slug":"sumo-tap","name":"Sumo Tap","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":76,"slug":"splat-race","name":"Splat Race","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":83,"slug":"hot-potato","name":"Hot Potato","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":105,"slug":"cash-grab","name":"Cash Grab","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":110,"slug":"fruit-slash","name":"Fruit Slash","arch":"RT","cx":"S","bot":"E","unclear":false},
  ],
  5: [
    {"id":57,"slug":"timber-tap","name":"Timber Tap","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":59,"slug":"hammer-strike","name":"Hammer Strike","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":61,"slug":"block-hop","name":"Block Hop","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":69,"slug":"wheelie","name":"Wheelie","arch":"RT","cx":"S","bot":"E","unclear":true},
    {"id":77,"slug":"reel-race","name":"Reel Race","arch":"RT","cx":"S","bot":"E","unclear":true},
    {"id":80,"slug":"cheese-dash","name":"Cheese Dash","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":82,"slug":"spike-flap","name":"Spike Flap","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":87,"slug":"hoop-flap","name":"Hoop Flap","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":91,"slug":"road-dodge","name":"Road Dodge","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":93,"slug":"stampede","name":"Stampede","arch":"RT","cx":"S","bot":"E","unclear":true},
  ],
  6: [
    {"id":17,"slug":"track-racers","name":"Track Racers","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":30,"slug":"knife-toss","name":"Knife Toss","arch":"RT","cx":"S","bot":"E","unclear":false},
    {"id":50,"slug":"bow-rush","name":"Bow Rush","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":78,"slug":"castle-smash","name":"Castle Smash","arch":"RT","cx":"M","bot":"E","unclear":true},
    {"id":109,"slug":"beat-match","name":"Beat Match","arch":"RT","cx":"M","bot":"E","unclear":false},
    {"id":21,"slug":"flip-runner","name":"Flip Runner","arch":"RP","cx":"M","bot":"E","unclear":true},
    {"id":20,"slug":"quick-shot","name":"Quick Shot","arch":"AS","cx":"S","bot":"E","unclear":false},
    {"id":38,"slug":"spot-kicks","name":"Spot Kicks","arch":"AS","cx":"S","bot":"M","unclear":false},
    {"id":3,"slug":"snow-fight","name":"Snow Fight","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":18,"slug":"bullseye-bow","name":"Bullseye Bow","arch":"AS","cx":"M","bot":"M","unclear":false},
  ],
  7: [
    {"id":8,"slug":"putt-shot","name":"Putt Shot","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":11,"slug":"cup-toss","name":"Cup Toss","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":23,"slug":"dart-board","name":"Dart Board","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":44,"slug":"bamboo-slice","name":"Bamboo Slice","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":68,"slug":"sling-puck","name":"Sling Puck","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":75,"slug":"mini-golf","name":"Mini Golf","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":79,"slug":"ten-pin-bowling","name":"Ten Pin Bowling","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":100,"slug":"power-kick-golf","name":"Power Kick Golf","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":60,"slug":"bag-toss","name":"Bag Toss","arch":"AS","cx":"M","bot":"M","unclear":false},
    {"id":49,"slug":"rocket-barrage","name":"Rocket Barrage","arch":"AS","cx":"M","bot":"M","unclear":true},
  ],
  8: [
    {"id":24,"slug":"court-hop","name":"Court Hop","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":29,"slug":"spinner-bowl","name":"Spinner Bowl","arch":"RP","cx":"M","bot":"E","unclear":false},
    {"id":41,"slug":"shield-fleet","name":"Shield Fleet","arch":"RP","cx":"S","bot":"E","unclear":true},
    {"id":46,"slug":"crab-volley","name":"Crab Volley","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":53,"slug":"crown-chase","name":"Crown Chase","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":54,"slug":"fish-dash","name":"Fish Dash","arch":"RP","cx":"M","bot":"E","unclear":false},
    {"id":63,"slug":"cracking-ice","name":"Cracking Ice","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":65,"slug":"cab-dash","name":"Cab Dash","arch":"RP","cx":"M","bot":"E","unclear":false},
    {"id":88,"slug":"spike-grid","name":"Spike Grid","arch":"RP","cx":"M","bot":"E","unclear":false},
    {"id":107,"slug":"star-catcher","name":"Star Catcher","arch":"RP","cx":"M","bot":"E","unclear":true},
    {"id":115,"slug":"ice-waddle","name":"Ice Waddle","arch":"RP","cx":"M","bot":"E","unclear":false},
  ],
  9: [
    {"id":40,"slug":"tank-duel","name":"Tank Duel","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":48,"slug":"cop-and-robber","name":"Cop and Robber","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":51,"slug":"frog-flies","name":"Frog Flies","arch":"RP","cx":"M","bot":"M","unclear":true},
    {"id":52,"slug":"beetle-ball","name":"Beetle Ball","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":85,"slug":"flow-hoops","name":"Flow Hoops","arch":"RP","cx":"M","bot":"M","unclear":true},
    {"id":99,"slug":"wobble-stack","name":"Wobble Stack","arch":"RP","cx":"S","bot":"M","unclear":false},
    {"id":19,"slug":"critter-stack","name":"Critter Stack","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":101,"slug":"brick-rally","name":"Brick Rally","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":102,"slug":"table-tennis","name":"Table Tennis","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":104,"slug":"bumper-arena","name":"Bumper Arena","arch":"RP","cx":"M","bot":"M","unclear":false},
    {"id":111,"slug":"beach-ball","name":"Beach Ball","arch":"RP","cx":"M","bot":"M","unclear":false},
  ],
  10: [
    {"id":27,"slug":"flick-soccer","name":"Flick Soccer","arch":"AS","cx":"L","bot":"M","unclear":false},
    {"id":36,"slug":"pool-8","name":"Pool 8","arch":"AS","cx":"L","bot":"H","unclear":false},
    {"id":86,"slug":"carrom","name":"Carrom","arch":"AS","cx":"L","bot":"H","unclear":false},
    {"id":106,"slug":"pinball-duel","name":"Pinball Duel","arch":"RP","cx":"L","bot":"M","unclear":false},
    {"id":108,"slug":"mini-soccer","name":"Mini Soccer","arch":"RP","cx":"L","bot":"M","unclear":false},
    {"id":112,"slug":"hoops-duel","name":"Hoops Duel","arch":"RP","cx":"L","bot":"M","unclear":false},
    {"id":113,"slug":"blade-toss","name":"Blade Toss","arch":"RP","cx":"L","bot":"M","unclear":true},
    {"id":62,"slug":"rag-kick","name":"Rag Kick","arch":"RP","cx":"L","bot":"M","unclear":false},
    {"id":66,"slug":"flip-wrestle","name":"Flip Wrestle","arch":"RP","cx":"L","bot":"M","unclear":false},
    {"id":98,"slug":"car-clash","name":"Car Clash","arch":"RP","cx":"L","bot":"M","unclear":false},
    {"id":39,"slug":"circuit-cars","name":"Circuit Cars","arch":"RP","cx":"L","bot":"M","unclear":false},
  ],
}
const GAME_COUNT = Object.values(BATCHES).reduce((n, a) => n + a.length, 0)
const fnv = (s) => {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}
const BATCHES_STR = JSON.stringify(BATCHES)
const BATCHES_HASH = fnv(BATCHES_STR)
const gamesOf = (n) => BATCHES[String(n)] || []
const dir = (g) => `${g.id}-${g.slug}`
const coreDir = (g) => `${CORE}/src/games/${dir(g)}`
const viewDir = (g) => `${APP}/src/games/${dir(g)}`
const rulesFile = (g) => `${KB}/rules/${g.id}.md`
const gameLine = (g) => `#${g.id} "${g.name}" (arch ${g.arch}, complexity ${g.cx}, bot ${g.bot}${g.unclear ? ', rules UNCLEAR' : ''}${g.arch === 'OT' ? ', arch OT' : ''}; folder ${dir(g)})`
const SHARED = [[10, 89], [19, 99], [8, 75, 100]] // variants that share one core: always in the same agent group

function dataProblems() {
  const p = []
  const ids = Object.values(BATCHES).flat().map((g) => g.id)
  if (ids.length !== 103) p.push(`expected 103 games, embedded data has ${ids.length}`)
  if (new Set(ids).size !== ids.length) p.push('duplicate game ids in embedded data')
  const sizes = Array.from({ length: 10 }, (_, i) => gamesOf(i + 1).length)
  const want = [10, 10, 10, 10, 10, 10, 10, 11, 11, 11]
  if (sizes.join(',') !== want.join(',')) p.push(`batch sizes ${sizes.join(',')} (want ${want.join(',')})`)
  for (const g of Object.values(BATCHES).flat()) if (!g.slug || !g.name || !g.arch) p.push(`game ${g.id} incomplete`)
  return p
}
const BASE_IDS = ['M1', 'M2', 'M3']
const BATCH_IDS = ['B1', 'B2', 'B3', 'B4']
function validateArgs() {
  const errors = []
  const warnings = []
  if (!ROOT || !ROOT.startsWith('/')) errors.push('args.root is required and must be an absolute path of the repo clone on this machine')
  if (MODE !== 'base' && MODE !== 'batch') errors.push('args.mode must be "base" or "batch"')
  if (MODE === 'batch' && !(Number.isInteger(BATCH_N) && BATCH_N >= 1 && BATCH_N <= 10)) errors.push('args.batch must be an integer 1-10 in batch mode')
  if (MODE === 'base' && BATCH_N !== null) warnings.push('args.batch is ignored in base mode')
  if (ART !== 'code' && ART !== 'codex') errors.push('args.art must be "code" or "codex"')
  if (A.startAt && !(MODE === 'base' ? BASE_IDS : BATCH_IDS).includes(A.startAt)) errors.push(`args.startAt must be one of ${(MODE === 'base' ? BASE_IDS : BATCH_IDS).join(', ')}`)
  if (A.stopBefore && !(MODE === 'batch' && BATCH_IDS.slice(1).includes(A.stopBefore))) errors.push('args.stopBefore must be B2, B3 or B4 (batch mode only)')
  if (A.mergeBelow && !(MODE === 'batch' && A.startAt === 'B4')) errors.push('args.mergeBelow needs mode "batch" and startAt "B4"')
  if (A.dryRun !== undefined && typeof A.dryRun !== 'boolean' && A.dryRun !== 'false' && A.dryRun !== 'true') errors.push('args.dryRun must be a boolean')
  errors.push(...dataProblems())
  return { errors, warnings }
}

// ---------------------------------------------------------------- shared context for every prompt
const ART_RULE =
  ART === 'codex'
    ? 'ART (art=codex): code-drawn art (inline SVG, CSS, Canvas) is the mandatory baseline and fallback for every asset. Optionally generate raster art with the Codex CLI (codex exec) in a scratch dir OUTSIDE the repo, review each image yourself against a written rubric (original, no text/logos/watermarks, consistent style), convert accepted images to WebP <= 60 KB each and wire them with the code-drawn fallback kept. If codex fails or is not logged in, keep code art and note it in decisions.md. Never use stock or downloaded images.'
    : 'ART (art=code): ALL art is drawn in code (inline SVG, CSS, Canvas). No image generation, no downloaded or stock images, no raster art files committed. Keep a consistent original palette and shape language.'
const CTX = `
REPO: AI-GenApps/amber-quantum-forge. The clone at ${ROOT} may have unrelated uncommitted changes or sit on the workflow branch: NEVER edit files there and never switch its branch. Work only in the worktree named in your task. Never force-push, never use --no-verify, never run db:push or migrations, never touch Firebase, never change env vars or deploy.
EPIC 30 "two-player pack": ${GAME_COUNT} ORIGINAL two-player games in ONE web app "${TITLE}": same-device split-screen (player 1 bottom, player 2 top, rotated 180 degrees) plus vs Bot (3 difficulty levels). Apps: ${APP} (@web-games/two-player, Vite 8 + Preact 11 + Capacitor 8 + Vitest + Playwright, on the shared kit @web-games/kit in apps-games/web-kit) and ${CORE} (@web-games/two-player-core, pure TypeScript rules and bots, one folder per game src/games/<id>-<slug>/). apps-games/chess + chess-core is the reference web game; read it and reuse its patterns. Never modify chess, chess-core or web-kit (copy or adapt instead); web-kit is portrait-only and has no split-screen or multi-touch helpers, so those live in ${APP}. Registry: scripts/games/registry-games.ts (+ registry-web.ts, tests registry-web.test.ts); CI .github/workflows/web-games-ci.yml has explicit path lists asserted by scripts/games/web-games-ci-workflow.test.ts. Root scripts web-games:test|typecheck|build.
PLAN: ${KB}/plan.md in the worktree (source copy: ${PLAN_SRC}). It lists all games, archetypes (GT grid-turn, CD card/dice, RP real-time physics, RT reaction/tap, AS aim-and-shoot, OT other), complexity, bot class, batches, the 13 shared modules and the risks. Read it first. Rules for the chosen variants live in ${KB}/rules/<id>.md (written by batch step B1).
GLOBAL RULES (hard):
- ORIGINALITY: original names, art, copy and UI only. Use the original names from plan.md; never use trademarked or existing-game names (no Sorry!, Quoridor, SET, Battleship, Guess Who, Hungry Hippos, Whac-A-Mole, Connect Four, Pop It, 8 Ball Pool and similar), no meme characters. Reference screenshots and videos under ${REFS} are STUDY-ONLY: never copy them or any frame, text, or asset into the app or repo.
- PORTRAIT ONLY. OFFLINE ONLY: no network calls, no Firebase, no sign-in, no leaderboard, no cloud save, no migrations, no analytics.
- ${ART_RULE}
- Each game = core (pure logic + bot, no DOM, tested, in ${CORE}) + view (Preact/SVG/Canvas, in ${APP}). Bots act through the same actions/inputs as a player and cannot cheat. Shared variants share one core (10/89, 19/99; 8/75/100 share the aim+physics kit; 74 chess reuses @web-games/chess-core).
- REPO RULES: bun 1.4.3. Pre-commit hooks run check:max-lines (keep files short, split modules), banned deps, doc-path checks, mintlify validation of staged docs, lint-staged. If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-*-mintlify@latest and retry. Do NOT put docs under docs/ paths. Evidence (test output, screenshots) is committed under .agents/resources/${DAY}/two-player-pack/<tag>/<milestone>/ inside the worktree, never /tmp. Keep ${KB}/ (decisions.md, status.md) updated with every decision.
- PRE-EXISTING FAILURES: the preflight records a baseline of check results. A failure present in the baseline and unrelated to this epic is not blocking; anything new is.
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
const CHECK_ITEM = { type: 'object', properties: { command: { type: 'string' }, passed: { type: 'boolean' }, tail: { type: 'string' } }, required: ['command', 'passed', 'tail'] }
const CHECK_SCHEMA = { type: 'object', properties: { all_passed: { type: 'boolean' }, results: { type: 'array', items: CHECK_ITEM } }, required: ['all_passed', 'results'] }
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
const COMMIT_SCHEMA = { type: 'object', properties: { committed: { type: 'boolean' }, sha: { type: 'string' }, output: { type: 'string' } }, required: ['committed', 'sha', 'output'] }
const PREFLIGHT_SCHEMA = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    head_sha: { type: 'string' },
    branch: { type: 'string' },
    baseline: { type: 'array', items: CHECK_ITEM },
    problems: { type: 'array', items: { type: 'string' } },
  },
  required: ['ok', 'head_sha', 'branch', 'baseline', 'problems'],
}
const SIMPLE_SCHEMA = { type: 'object', properties: { ok: { type: 'boolean' }, output: { type: 'string' } }, required: ['ok', 'output'] }
const RAW_SCHEMA = { type: 'object', properties: { output: { type: 'string', description: 'the complete combined stdout+stderr, verbatim' } }, required: ['output'] }
const RAWS_SCHEMA = {
  type: 'object',
  properties: { items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, output: { type: 'string' } }, required: ['id', 'output'] } } },
  required: ['items'],
}
const SHIP_SCHEMA = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, prs: { type: 'array', items: { type: 'object', properties: { branch: { type: 'string' }, base: { type: 'string' }, url: { type: 'string' } }, required: ['branch', 'base', 'url'] } }, output: { type: 'string' } },
  required: ['ok', 'prs', 'output'],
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
const SONNET = makeSem(4) // at most 4 Sonnet agents at once
const OPUS = makeSem(3) // at most 3 Opus reviews at once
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

// ---------------------------------------------------------------- check sets
const REGISTRY_CHECKS = [
  'bun test --max-concurrency=1 scripts/games/registry-web.test.ts scripts/games/web-games-ci-workflow.test.ts scripts/games/affected.test.ts scripts/games/codegen.test.ts 2>&1 | tail -40',
  'bunx biome check apps-games scripts/games 2>&1 | tail -30',
]
// Read-only equivalent of "bun run check" (which is biome check --write) so verification never rewrites files.
const FULL_CHECKS = [
  'bun run check:ci 2>&1 | tail -30',
  'bun run typecheck 2>&1 | tail -40',
  'bun run web-games:test 2>&1 | tail -40',
  'bun run web-games:build 2>&1 | tail -40',
  ...REGISTRY_CHECKS,
]
const appChecks = [
  `cd ${APP} && bun run typecheck && bun run test 2>&1 | tail -40`,
  `cd ${APP} && bun run build 2>&1 | tail -30`,
  `bunx biome check ${APP} 2>&1 | tail -20`,
]
const coreChecks = [
  `cd ${CORE} && bun run typecheck && bun run test:coverage 2>&1 | tail -60`,
  `bunx biome check ${CORE} 2>&1 | tail -20`,
  `grep -rnE "document\\.|window\\.|fetch\\(|XMLHttpRequest|localStorage" ${CORE}/src --include=*.ts -l | grep -v test | head -20; echo "(empty above = no DOM/network in core)"`,
]

// ---------------------------------------------------------------- milestone definitions
const unit = (key, label, owns, task) => ({ key, label, owns, task })

function baseMilestones() {
  const m1Owns = [APP, CORE, 'scripts/games', 'knip.json', '.github/workflows/web-games-ci.yml', 'bun.lock', 'package.json', EPIC, 'tasks/STATUS.md', KB]
  const M1 = {
    id: 'M1',
    phase: 'M1 Scaffold',
    title: 'Scaffold both packages, registry, CI, root scripts, epic folder, knowledge base',
    commit: `feat(two-player): scaffold two-player app and core packages [${EPIC_TAG}/base/M1]`,
    units: [
      unit('scaffold', 'scaffold', m1Owns, `Follow how chess and a recent small web game (apps-games/solitaire, apps-games/tide-tiles) were scaffolded: find their scaffold commits with "git log --oneline --diff-filter=A -- apps-games/<game>/package.json" and "git show --stat <sha>"; read their diffs for scripts/games/*, knip.json and .github/workflows/web-games-ci.yml.
1) ${CORE} (@web-games/two-player-core): pure TypeScript, no DOM, vitest + @vitest/coverage-v8 (same version as the repo's vitest) with scripts test, test:coverage, typecheck, build. package.json "exports" must expose ".", "./match", "./bot", "./input", "./loop", "./harness", "./kits/*" and "./games/*" as source subpaths so later agents never edit package.json. Declare as dependencies everything later steps need, including @web-games/kit and @web-games/chess-core (game 74 reuses it: add a tiny test proving the import resolves, e.g. the initial position). Folder layout, written in ${CORE}/README.md: src/{match,bot,input,loop,kits/{grid,card,physics,aim,reaction},harness,games/<id>-<slug>}, each folder with an index.ts.
2) ${APP} (@web-games/two-player): copy chess's Vite + Preact 11 + Capacitor 8 shell (read it first). Portrait-only. Scripts dev (port 4041), build, test, typecheck, e2e (Playwright, chromium, workers 1). Layout: src/{shell,layout,input,loop,feel,kits,catalog,games/<id>-<slug>}, e2e/. src/brand.ts is the single source of the display name "${TITLE}". Boot screen = an EMPTY home (header, archetype filter tabs, empty catalog message). Declare every dependency later steps need (playwright, kit, core, capacitor plugins as chess; Capacitor Haptics for feel). Do NOT create android/ios native projects (out of scope).
3) Dependencies and bun.lock: run bun install so bun.lock covers everything; later parallel agents must never touch bun.lock or package.json.
4) Register the app like chess: scripts/games/registry-games.ts (engine web, lifecycle concept, appId app.w3dev.twoplayer), registry-types.ts GAME_IDS, fixtures/counts in registry-web.test.ts, web-games-ci-workflow.test.ts, affected.test.ts, codegen.test.ts; knip.json entries for both packages (include e2e/**, scripts/**, playwright.config.ts, test/** globs up front); add BOTH folders to the push and pull_request path filters of .github/workflows/web-games-ci.yml. Confirm the root scripts web-games:test|typecheck|build pick both packages up through the @web-games/* filter.
5) ${EPIC}/: README (goal, architecture, stack order base -> b01..b10), STATUS.md, milestone files M0-M3 and batch files B01-B10 (each lists its games from plan.md Batches table). Add epic 30 to tasks/STATUS.md (the next epic number is 30).
6) ${KB}/: copy ${PLAN_SRC} verbatim to ${KB}/plan.md if it is not already there (it ships on the workflow branch, not on origin/main); add decisions.md (owner decisions from plan.md, working title, art=${ART}, naming rules), status.md (table of all ${GAME_COUNT} games with id, slug, name, batch, archetype, status "todo"; derive the data from ${BATCHES_JSON}) and brand.md: propose THREE original brand names for the app with a short rationale and a note that the owner must run trademark/store-name checks; the UI keeps using the working title "${TITLE}".
Finish with "bun run check" in the worktree (the only agent active now) so formatting is applied.`),
    ],
    criteria: [
      'bun run check, bun run typecheck, bun run web-games:test and bun run web-games:build pass (or fail only with baseline-recorded pre-existing errors)',
      'Both packages exist (@web-games/two-player, @web-games/two-player-core) with the documented folder layout, exports map, coverage tooling and declared dependencies; bun install --frozen-lockfile succeeds',
      'Registry entry (engine web) added; CI push and pull_request path lists include both folders; registry-web, web-games-ci-workflow, affected and codegen tests pass with updated counts; root web-games:* scripts pick both packages up',
      `The app boots to an empty home (test or screenshot evidence); ${EPIC}/ has README, STATUS, M0-M3 and B01-B10 files; tasks/STATUS.md lists epic 30`,
      `${KB}/ has plan.md, decisions.md, status.md and brand.md (three original names); no chess or web-kit file modified (git diff origin/main --stat shows none)`,
    ],
    checks: [
      'bun install --frozen-lockfile 2>&1 | tail -5',
      ...FULL_CHECKS,
      `cd ${CORE} && bun run test:coverage 2>&1 | tail -15`,
      `cd ${APP} && bun run typecheck && bun run test 2>&1 | tail -15`,
      'bunx knip 2>&1 | tail -30',
      'git diff origin/main --stat -- apps-games/chess apps-games/chess-core apps-games/web-kit | tail -5; echo END',
      `ls ${KB} ${EPIC}`,
    ],
  }

  const m2Owns = [
    `${APP}/src/shell`, `${APP}/src/layout`, `${APP}/src/input`, `${APP}/src/loop`, `${APP}/src/feel`, `${APP}/src/catalog`, `${APP}/src/app.tsx`, `${APP}/src/main.tsx`, `${APP}/src/styles`,
    `${APP}/test`, `${APP}/e2e`, `${APP}/playwright.config.ts`, `${APP}/index.html`, `${APP}/vite.config.ts`, `${APP}/vitest.config.ts`,
    `${CORE}/src/match`, `${CORE}/src/bot`, `${CORE}/src/input`, `${CORE}/src/loop`, `${CORE}/README.md`, EPIC, KB,
  ]
  const M2 = {
    id: 'M2',
    phase: 'M2 Shell',
    title: 'Shell: app shell, match controller, split-screen layout, per-seat multi-touch input, loop/clock/rng, bot interface, feel',
    commit: `feat(two-player): shell, match controller, split-screen, input layer and bot interface [${EPIC_TAG}/base/M2]`,
    units: [
      unit('shell', 'shell', m2Owns, `Implement modules 1-5 and 11-12 of ${KB}/plan.md ("Shared shell and engine modules"):
1) App shell: Preact router; catalog data model (id, name, arch, minTouchPoints, hasBot, batch) with an EMPTY catalog registry that batches fill later through ${APP}/src/catalog (one data file + loader: later batches only append entries); filter tabs by archetype; pre-game card (rules text, vs Friend / vs Bot, bot difficulty easy/medium/hard); settings (sound, haptics, reduced motion, FPS cap) persisted in localStorage; long-press exit tab; local tournament scoreboard (red/blue wins); Capacitor lifecycle (pause on background, via the kit if it has it). Original look, not the reference app's.
2) Match controller (${CORE}/src/match, pure): state machine setup -> countdown -> playing -> round-end -> match-end; rounds, points-to-win, rematch; seats P1 bottom, P2 top. Define and document the GameCore contract every game implements (in ${CORE}/README.md and src/match/types.ts): init(seed, options), step/apply with seat inputs or actions, result/score, per-seat view data, bot hook. It must serve all archetypes (turn-based and fixed-step real-time) and be pure and deterministic.
3) Split-screen layout: two seat regions with the top one rotated 180 degrees, safe-area-aware centre strip, a "pass the device" privacy overlay for hidden-information games. Portrait only.
4) Input layer: pointer events per seat zone, multi-touch tracked by pointerId (limit 2 pointers per seat), virtual joystick, drag-aim (pull-back vector + power), swipe detector, tap-mash counter, coordinate mirror for the rotated seat; touch-action: none, pointer capture, overscroll-behavior: none. The pure maths (mirror mapping, gesture detection) lives in ${CORE}/src/input and is unit-tested.
5) Loop and clock (${CORE}/src/loop): fixed-step 60 Hz update + rAF render in the app, injectable clock, seeded RNG (reuse the @web-games/kit rng).
11) Bot interface: Bot<S, A> = { pick(state, rng, level): A } with adapters: minimax/alpha-beta (GT), heuristic scorer (CD/AS), scripted reactor with reaction-time distribution (RT/RP); 3 levels; bots act through the same actions/inputs as players.
12) Feel (${APP}/src/feel): particles, screen shake, SFX via the kit audio, haptics (Capacitor Haptics), all respecting reduced motion and settings.
Provide a tiny built-in "sandbox" test game (in test/ or src/shell/sandbox, NOT in src/games) so the shell, controller, split-screen and bots can be exercised before any real game exists. Playwright test: emulate two simultaneous touches with Chrome DevTools Protocol Input.dispatchTouchEvent in the two seat zones and assert both register (separate counters per seat); a long-press-exit test; a settings-persistence test. Save screenshots (home, pre-game card, split-screen sandbox at 390x844) in the evidence folder.`),
    ],
    criteria: [
      'Unit tests exist and pass for the match controller (state machine, rounds, rematch), the input mirror mapping and gesture detection, and the bot interface/adapters (three levels)',
      'A Playwright test emulates two simultaneous touches (CDP Input.dispatchTouchEvent) in the two seat zones and asserts both register; the long-press exit works (tested); settings persist across reload (tested)',
      'Split-screen layout with the rotated top seat, safe-area centre strip and pass-the-device overlay works at 390x844 (screenshot evidence the reviewer opens)',
      'GameCore contract is documented in the core README and typed; seeded RNG, injectable clock and fixed-step loop exist and are tested for determinism',
      'Shell has catalog + archetype filter tabs, pre-game card (vs Friend / vs Bot with 3 levels), settings, scoreboard and lifecycle handling; portrait only; no network calls; typecheck, tests, build and biome pass',
    ],
    checks: [
      ...appChecks,
      `cd ${CORE} && bun run typecheck && bun run test:coverage 2>&1 | tail -40`,
      `cd ${APP} && bunx playwright test 2>&1 | tail -40`,
      `ls ${`.agents/resources/${DAY}/two-player-pack/base/M2`}`,
      `grep -rnE "fetch\\(|XMLHttpRequest|firebase|WebSocket" ${APP}/src ${CORE}/src | grep -v test | head; echo "(empty above = no network code)"`,
    ],
  }

  const kitOwns = (...names) => [...names.flatMap((n) => [`${CORE}/src/kits/${n}`, `${APP}/src/kits/${n}`])]
  const M3 = {
    id: 'M3',
    phase: 'M3 Kits',
    title: 'Kits: grid-turn, card/dice, physics, aim, reaction, test harness',
    commit: `feat(two-player): grid, card, physics, aim and reaction kits with test harness [${EPIC_TAG}/base/M3]`,
    units: [
      unit('grid-card', 'grid + card/dice kits', kitOwns('grid', 'card'), `Implement modules 6 and 7 of ${KB}/plan.md. Core in ${CORE}/src/kits/<kit>, Preact/SVG components in ${APP}/src/kits/<kit>; tests live in __tests__ folders inside those kit folders. No barrel files; later code imports ./kits/<kit> via the package exports map.
6) Grid-turn kit: board model, SVG grid renderer with highlights and tap targets, turn controller that plugs into the match controller and the minimax bot adapter.
7) Card/dice kit: seeded deck (shuffle with the seeded RNG), dice roller, code-drawn card faces (SVG, original), scoresheet component.
Each kit has a demo test (e.g. a toy game played through the kit end to end including a bot) plus unit tests.`),
      unit('physics', 'physics kit', kitOwns('physics'), `Implement module 8 of ${KB}/plan.md: a small custom 2D physics engine in ${CORE}/src/kits/physics (circles, AABB, segments, friction, restitution, substeps, continuous collision detection for fast balls), deterministic given a seed and a fixed step, plus a Canvas renderer helper in ${APP}/src/kits/physics. Tests in __tests__ folders: collisions, restitution/friction, CCD tunnelling prevention, and a DETERMINISM test (same seed -> identical state after N steps, compared deeply). A demo test steps a small scene (ball + walls + two paddles). Ragdoll-lite is out of scope for the base.`),
      unit('aim-reaction-harness', 'aim + reaction kits and test harness', [...kitOwns('aim', 'reaction'), `${CORE}/src/harness`, `${APP}/e2e/helpers`], `Implement modules 9, 10 and 13 of ${KB}/plan.md.
9) Aim kit: trajectory preview, wind, timing bar, power/angle meters (core maths + Preact components).
10) Reaction kit: random-delay cue scheduler (seeded, injectable clock), false-start detection.
13) Test harness: ${CORE}/src/harness = bot-vs-bot match runner usable by every game core (runs N matches with seeded RNG, asserts termination, no exceptions, returns win/draw statistics; uses the match controller and GameCore contract from M2); ${APP}/e2e/helpers = Playwright helpers for later per-game smoke tests (open a game by id, start vs Friend / vs Bot, send scripted per-seat taps/drags/multi-touch via CDP, collect console errors, wait for result or timeout). Each module has a demo/test; the harness runs against the M2 sandbox game.`),
    ],
    criteria: [
      'Grid, card/dice, physics, aim and reaction kits and the test harness exist, each with a demo/test; the bot-vs-bot harness runs the sandbox game to completion',
      'Line coverage >= 90% for each core kit folder and the harness (coverage output shown)',
      'Physics determinism test exists and passes (same seed -> identical state after N steps); CCD test shows fast balls do not tunnel',
      'Kits are consumed through the package exports map (no barrel conflicts), core kits have no DOM/network code; typecheck, tests, build and biome pass',
    ],
    checks: [
      ...appChecks,
      `cd ${CORE} && bun run typecheck && bun run test:coverage 2>&1 | tail -80`,
      `grep -rnE "document\\.|window\\.|fetch\\(" ${CORE}/src/kits ${CORE}/src/harness | grep -v test | head -10; echo "(empty above = no DOM/network in core kits)"`,
      `ls ${CORE}/src/kits ${APP}/src/kits ${APP}/e2e/helpers`,
    ],
  }
  return [M1, M2, M3]
}

// Split a batch into up to k groups for parallel agents. Games that share a core always stay together; balanced by weight.
function groupGames(list, k) {
  const used = new Set()
  const items = []
  for (const g of list) {
    if (used.has(g.id)) continue
    const link = SHARED.find((s) => s.includes(g.id))
    const members = link ? list.filter((x) => link.includes(x.id)) : [g]
    members.forEach((x) => used.add(x.id))
    items.push({ games: members, w: members.reduce((s, x) => s + ({ S: 1, M: 2, L: 3 }[x.cx] || 2) + (x.bot === 'H' ? 1 : 0), 0) })
  }
  items.sort((a, b) => b.w - a.w)
  const bins = Array.from({ length: Math.min(k, items.length) }, () => ({ games: [], w: 0 }))
  for (const it of items) {
    bins.sort((a, b) => a.w - b.w)
    bins[0].games.push(...it.games)
    bins[0].w += it.w
  }
  return bins.filter((b) => b.games.length)
}

function batchMilestones(n) {
  const list = gamesOf(n)
  const groups = groupGames(list, 4)
  const tag = tagFor(n)
  const listText = list.map(gameLine).join('\n')
  const needRules = list.filter((g) => g.unclear || g.arch === 'OT')
  const M = {}
  M.B1 = {
    id: 'B1',
    phase: 'B1 Rules check',
    title: 'Rules check: one rules file per game with the chosen variant',
    commit: `docs(two-player): rules variants for batch ${pad(n)} [${EPIC_TAG}/${tag}/B1]`,
    review: false, // verified by a mechanical check, no Opus gate (the Opus gates come after B2, B3 and B4)
    units: [
      unit('rules', 'rules files', [`${KB}/rules`], `Write one rules file per game of batch ${n} to ${KB}/rules/<id>.md. Games:\n${listText}\n
DRAFTS: if ${stageFor(n)}/ exists (written earlier by a rules-prep run, outside git), start from it: copy each <id>.md that exists there into ${KB}/rules/, then check every copied file against the rules below, the plan and the rules files already in ${KB}/rules (shared variants must agree) and fix what is wrong; write any missing file yourself. Merge the decisions listed in ${stageFor(n)}/_notes.md (if present) into ${KB}/decisions.md. Never commit or keep anything from the staging folder other than these copies.

Study material (READ-ONLY, never copy anything into the repo): ${REFS}/README.md and ${REFS}/games/<NN>-<name>-setup.png and -gameplay.png (NN = the game id zero-padded to two digits; 3-digit ids as is; list the folder to find each file name; open images with Read). The plan row in ${KB}/plan.md has the short rules. Games marked UNCLEAR or arch OT (${needRules.map((g) => `#${g.id} ${g.name}`).join(', ') || 'none in this batch'}) MUST be checked against the screenshots before you decide; for the rest, check them too when the plan text is ambiguous. If ${REFS} does not exist on this machine, rely on plan.md and mark the variant "from plan only". Simplify rather than guess.
Every file has exactly these sections (headings verbatim): "# <id> <original name>", "## Variant chosen" (what was decided and why, incl. simplifications), "## Win condition", "## Turn / round structure", "## Controls per seat" (gestures, zones, how the rotated top seat mirrors, multi-touch needs), "## Bot behaviour" (easy / medium / hard, referencing the bot class from the plan), "## Original naming and art notes" (original names and shapes only; nothing from the reference app). Shared variants (10/89, 19/99, 8/75/100) say which core they share. Update ${KB}/decisions.md with notable decisions and ${KB}/status.md (games of this batch -> "rules written").`),
    ],
    criteria: [
      `One rules file exists for each of the ${list.length} games of batch ${n} (${list.map((g) => g.id).join(', ')}) with all required sections`,
      'Each file states win condition, turn/round structure, controls per seat and bot behaviour per level',
      'Games marked unclear or OT record a chosen variant justified from the reference screenshots (or "from plan only" when unavailable); nothing copied from the references',
    ],
    checks: [
      `for g in ${list.map((g) => g.id).join(' ')}; do f=${KB}/rules/$g.md; if [ ! -f $f ]; then echo "MISSING $f"; else for h in "## Variant chosen" "## Win condition" "## Turn / round structure" "## Controls per seat" "## Bot behaviour"; do grep -q "$h" $f || echo "$f lacks $h"; done; fi; done; echo CHECK_DONE`,
      `ls ${KB}/rules | wc -l`,
    ],
  }
  M.B2 = {
    id: 'B2',
    phase: 'B2 Cores',
    title: 'Cores: rules + bot + tests per game, up to 4 parallel groups',
    commit: `feat(two-player): game cores for batch ${pad(n)} [${EPIC_TAG}/${tag}/B2]`,
    units: groups.map((gr, i) =>
      unit(`g${i + 1}`, `group ${i + 1}: ${gr.games.map((g) => g.id).join(',')}`, gr.games.map((g) => coreDir(g)), `Implement the headless core (rules + bot + tests) for these games, each in its own folder under ${CORE}/src/games/:\n${gr.games.map((g) => `- ${gameLine(g)} -> ${coreDir(g)}; rules: ${rulesFile(g)}`).join('\n')}
Read first: ${KB}/plan.md, each rules file above, ${CORE}/README.md (the GameCore contract, match controller, Bot interface and adapters) and the kits in ${CORE}/src/kits plus the harness in ${CORE}/src/harness. Reuse the kits (grid, card, physics, aim, reaction) through their exports; do not modify them (list needed kit changes in out_of_scope_needs). Pure TypeScript: no DOM, no network, deterministic with the seeded RNG.
Each game folder has: index.ts exporting the game's core object (GameCore) and its metadata {id, slug, name, arch, minTouchPoints, hasBot}, rules/state/actions modules (keep files short), a bot for the 3 levels per the bot class in the plan (E scripted/reaction delay, M heuristic, H search/planner) acting through the same actions as a player, and tests. Shared-core variants (e.g. 10/89, 19/99, 8/75/100) implement the shared logic once and the variant as configuration. Game 74 reuses @web-games/chess-core.
Tests per game: win, draw (where it exists) and illegal-move/invalid-input cases, determinism, bot returns only legal actions at all 3 levels, >= 90% line coverage of its folder, and a bot-vs-bot simulation of 50 matches via the harness that terminates with no exceptions. Do not edit any file outside your folders.`),
    ),
    criteria: [
      `Every game of batch ${n} has a core folder ${CORE}/src/games/<id>-<slug>/ with index.ts exporting the GameCore and metadata, rules, bot (3 levels) and tests`,
      'Tests cover win, draw (if applicable) and illegal moves/inputs, determinism, and bot legality at all 3 levels',
      'Line coverage >= 90% per game core folder (coverage output shown per game)',
      'A bot-vs-bot simulation of 50 matches per game terminates with no exceptions; rules match the chosen variant in the rules file',
      'Cores have no DOM/network code and only touch their own folders; typecheck, tests and biome pass',
    ],
    checks: [
      `cd ${CORE} && bun run typecheck 2>&1 | tail -20`,
      `bunx biome check ${CORE} 2>&1 | tail -20`,
      ...list.map((g) => `cd ${CORE} && bunx vitest run --coverage --coverage.include='src/games/${dir(g)}/**' src/games/${dir(g)} 2>&1 | tail -25`),
      `grep -rnE "document\\.|window\\.|fetch\\(|localStorage" ${CORE}/src/games | grep -v test | head -10; echo "(empty above = no DOM/network in game cores)"`,
      `git status --short | grep -v "${CORE}/src/games" | head -20; echo "(above = files outside the game core folders)"`,
    ],
  }
  M.B3 = {
    id: 'B3',
    phase: 'B3 Views',
    title: 'Views: split-screen view per game, vs Friend and vs Bot, built on the shell kits',
    commit: `feat(two-player): game views for batch ${pad(n)} [${EPIC_TAG}/${tag}/B3]`,
    units: groups.map((gr, i) =>
      unit(`g${i + 1}`, `group ${i + 1}: ${gr.games.map((g) => g.id).join(',')}`, gr.games.map((g) => viewDir(g)), `Implement the split-screen VIEW for these games, each in its own folder under ${APP}/src/games/:\n${gr.games.map((g) => `- ${gameLine(g)} -> ${viewDir(g)}; core ${coreDir(g)}; rules ${rulesFile(g)}`).join('\n')}
Read first: ${KB}/plan.md, the rules files, the finished cores above, ${CORE}/README.md, and the shell in ${APP}/src (shell, layout, input, loop, feel, kits). Each view: index.tsx default-exporting the game's view component(s) matching the shell's view contract (read how the sandbox game is mounted by the shell), split-screen with the rotated top seat via the layout module, vs Friend (two seats) and vs Bot (the core's bot, 3 levels), per-seat input through the input layer (multi-touch where the plan says, 1-stick fallback where noted), hidden-information games use the pass-the-device overlay. All art original, drawn per the art arg (${ART}); original colours and shapes, no resemblance to the reference app. Respect reduced motion, settings (sound, haptics, FPS cap) and use the feel module. Add a Vitest render test per view (mounts in both modes, simulated input changes state). Do NOT register the game in the catalog (step B4 owns the catalog) and do not edit any file outside your folders.`),
    ),
    criteria: [
      `Every game of batch ${n} has a view folder ${APP}/src/games/<id>-<slug>/ with a default-exported view that supports vs Friend (split-screen, rotated top seat) and vs Bot`,
      'Views use the shell input layer, layout, loop and kits; no duplicated engines; no network code; portrait only',
      'Each view has a render test passing in both modes; typecheck, tests, build and biome pass',
      'Art is original and drawn per the art arg; nothing is copied from the reference material; views only touch their own folders',
    ],
    checks: [
      ...appChecks,
      `grep -rnE "fetch\\(|XMLHttpRequest|firebase" ${APP}/src/games | grep -v test | head -10; echo "(empty above = no network code)"`,
      `git status --short | grep -v "${APP}/src/games" | head -20; echo "(above = files outside the view folders)"`,
    ],
  }
  const smokeSpec = `${APP}/e2e/batch-${pad(n)}.spec.ts`
  M.B4 = {
    stageExtra: list.flatMap((g) => [coreDir(g), viewDir(g)]),
    id: 'B4',
    phase: 'B4 Register + QA',
    title: 'Register games in the catalog, Playwright smoke per game, knowledge base status',
    commit: `feat(two-player): register batch ${pad(n)} games with smoke tests [${EPIC_TAG}/${tag}/B4]`,
    units: [
      unit('register-qa', 'register + QA', [`${APP}/src/catalog`, `${APP}/e2e`, `${APP}/test`, `${CORE}/src/catalog`, KB, EPIC], `You are the only agent that edits shared files. 1) Add all ${list.length} games of batch ${n} to the catalog (the catalog data/loader files in ${APP}/src/catalog, and any core-side catalog in ${CORE}/src/catalog; read how the base defined them): id, original name, arch, minTouchPoints, hasBot, batch ${n}, view and core loaders. Update catalog tests (counts, unique ids, every entry resolves).
2) Playwright smoke in ${smokeSpec} (use the helpers in ${APP}/e2e/helpers): for EACH game: start vs Friend and vs Bot, play to a result or for 60 s with scripted per-seat inputs, assert no console errors or page errors, and save a screenshot of each mode at 390x844 into .agents/resources/${DAY}/two-player-pack/${tag}/B4/. Games:\n${listText}
Fix defects found only inside the files you own; if a defect is in a game's core or view folder (owned by earlier steps), make the smallest fix there anyway, list it in notes, and re-run that game's tests.
3) Update ${KB}/status.md (status per game: rules, core, view, registered, smoke result) and ${EPIC}/B${pad(n)}.md + STATUS.md.`),
    ],
    criteria: [
      `All ${list.length} games of batch ${n} are in the catalog (tested: unique ids, entries resolve to core and view) and appear in the home under their archetype tab`,
      `${smokeSpec} starts every game vs Friend and vs Bot, plays to a result or 60 s with scripted inputs, with no console errors; the suite passes (reviewer re-runs it); screenshots per game and mode exist`,
      `${KB}/status.md shows the status of every game of the batch; epic B${pad(n)} file and STATUS updated`,
      'Unit tests, typecheck, build and biome still pass; only the catalog and QA files were changed outside game folders',
    ],
    checks: [
      ...appChecks,
      `cd ${CORE} && bun run test 2>&1 | tail -15`,
      `cd ${APP} && bunx playwright test e2e/batch-${pad(n)}.spec.ts 2>&1 | tail -40`,
      `ls .agents/resources/${DAY}/two-player-pack/${tag}/B4 | head -60`,
      `head -60 ${KB}/status.md`,
    ],
  }
  return [M.B1, M.B2, M.B3, M.B4]
}
const planOf = () => (MODE === 'base' ? baseMilestones() : batchMilestones(BATCH_N))

// ---------------------------------------------------------------- milestone runner (real runs only)
const minorFindings = []
const report = []
const scopeNeeds = []
let BASELINE = '[]'
const evidDir = (ctx, m) => `.agents/resources/${DAY}/two-player-pack/${ctx.tag}/${m.id}`
const allOwns = (m) => [...new Set(m.units.flatMap((u) => u.owns))]

function ownedBlock(u, parallel) {
  return `FILES YOU OWN (edit nothing else; other agents may be editing other paths in parallel):\n- ${u.owns.join('\n- ')}\nIf you need a change outside these paths, do NOT make it: list it in out_of_scope_needs.${parallel ? '\nParallel agents are active in this worktree: do NOT run repo-wide "bun run check" (it rewrites other agents\' files); use "bunx biome check --write <your owned paths>". Never touch package.json or bun.lock.' : ''}`
}

async function commitMilestone(m, ctx, round, review) {
  const P = m.phase
  const label = `${ctx.tag}:${m.id}`
  // stageExtra: paths a fix round may touch beyond the units' own (B4 QA fixes land in this batch's game folders).
  const stagePaths = [...allOwns(m), ...(m.stageExtra || []), evidDir(ctx, m)]
  const commitPrompt = (attempt) =>
    `In ${ctx.wt}: FIRST run "git log --format='%H %s' -60"; if a commit whose subject is exactly the message below already exists, do nothing else and report committed=true with that sha. Otherwise stage ONLY these paths (and new files under them), skipping any that do not exist: ${stagePaths.join(' ')}. Use "git add -- <paths>". Never stage other paths (test runs may leave noise such as rewritten budgets or next-env files: do not stage those). Then commit with message:\n"${m.commit}"\nRun the commit normally (hooks must run; never --no-verify). If ONLY commitlint rejects the message (e.g. subject-case), lowercase the offending words in the subject, keep the [${EPIC_TAG}/...] tag, and retry once. If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-*-mintlify@latest and retry once. If any other hook fails, report its output and committed=false. Report the new HEAD sha.${attempt ? `\n(Retry ${attempt} after a hook fix.)` : ''}`
  let commit = await withGitLock(ctx.wt, () => run(commitPrompt(0), { label: `${label} commit`, phase: P, model: 'haiku', effort: 'low', schema: COMMIT_SCHEMA }))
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
    commit = await withGitLock(ctx.wt, () => run(commitPrompt(attempt), { label: `${label} commit retry ${attempt}`, phase: P, model: 'haiku', effort: 'low', schema: COMMIT_SCHEMA }))
  }
  if (!commit || !commit.committed) throw new Error(`${label}: commit failed: ${commit && commit.output}`)
  report.push({ tag: ctx.tag, milestone: m.id, sha: commit.sha, fixRounds: round, criteria: review.criteria.map((c) => ({ criterion: c.criterion, met: c.met })) })
  log(`${label}: passed review (fix rounds: ${round}), committed ${String(commit.sha).slice(0, 8)}`)
  return commit
}

// Implement (units in parallel) -> haiku checks -> Opus review -> fix (max 2 rounds) -> commit.
async function runMilestone(m, ctx) {
  const P = m.phase
  const label = `${ctx.tag}:${m.id}`
  const evid = evidDir(ctx, m)
  const parallelUnits = m.units.length > 1
  const unitPrompt = (u, extra) =>
    `${CTX}\n\nWORKTREE: ${ctx.wt} (branch ${ctx.branch}). Run every command inside it. Evidence goes under ${ctx.wt}/${evid}/.\n# Milestone ${label}: ${m.title}${m.units.length > 1 ? ` (your part: ${u.label})` : ''}\n${u.task}\n\n${ownedBlock(u, parallelUnits)}\n\nACCEPTANCE CRITERIA for the milestone (an Opus reviewer checks each against the real code and by running commands, not against your summary):\n- ${m.criteria.join('\n- ')}\n\nBaseline of pre-existing check results: ${BASELINE}\nRun the checks for your part yourself before finishing. Do not commit; the orchestrator commits after review.${extra || ''}`
  log(`${label}: implementing with ${m.units.length} agent(s)`)
  // B4 owns the knowledge base: hand it the notes earlier milestones could not write (decisions.md, status.md, epic files).
  const kbNotes = m.id === 'B4' ? [...(A.needs || []), ...scopeNeeds] : []
  const kbExtra = kbNotes.length
    ? `\n\nKNOWLEDGE-BASE NOTES from earlier milestones of this batch (they could not edit ${KB}/decisions.md, ${KB}/status.md or ${EPIC}). Record every decision below in ${KB}/decisions.md (one row each, next free ids), set this batch's games in ${KB}/status.md, and act on the items that belong to your owned paths (catalog fields such as minTouchPoints). Ignore items that are only tooling notes:\n- ${kbNotes.map((x) => String(x).slice(0, 700)).join('\n- ')}`
    : ''
  let last = await parallel(m.units.map((u) => () => run(unitPrompt(u, kbExtra), { label: `${label} ${u.key}`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA })))
  if (last.some((x) => !x)) throw new Error(`${label}: an implementer returned nothing`)
  const noteNeeds = (rs) => {
    for (const r of rs) {
      if (r && r.out_of_scope_needs && r.out_of_scope_needs.length) {
        scopeNeeds.push(...r.out_of_scope_needs.map((x) => `${label}: ${x}`))
        log(`${label}: out-of-scope needs: ${r.out_of_scope_needs.join(' | ').slice(0, 300)}`)
      }
    }
  }
  noteNeeds(last)
  for (let round = 0; round <= 2; round++) {
    const checks = await run(
      `In ${ctx.wt}, run each command below from the worktree root (each in a fresh shell starting at ${ctx.wt}) and report pass/fail with the last ~25 lines of output for each. Do not edit any file. Report only what the output shows. If a command prints a line containing MISSING or "lacks", report it as failed.\n${m.checks.map((c) => `- ${c}`).join('\n')}`,
      { label: `${label} checks r${round}`, phase: P, model: 'haiku', effort: 'low', schema: CHECK_SCHEMA },
    )
    let review
    if (m.review === false) {
      const failed = ((checks && checks.results) || []).filter((r) => !r.passed)
      const ok = !!(checks && checks.all_passed) && failed.length === 0
      review = {
        pass: ok,
        criteria: m.criteria.map((c) => ({ criterion: c, met: ok, evidence: 'mechanical check only (no Opus gate for this milestone)' })),
        blocking: failed.map((r) => ({ problem: `check failed: ${r.command}`, where: ctx.wt, evidence: r.tail })),
        minor: [],
      }
    } else {
      review = await run(
        `${CTX}\n\nYou are the independent Opus reviewer for milestone ${label}: ${m.title}, in worktree ${ctx.wt} (branch ${ctx.branch}). You REVIEW ONLY; do not edit files.\nOriginal tasks:\n${m.units.map((u) => `[${u.label}] ${u.task}`).join('\n\n')}\n\nAcceptance criteria:\n- ${m.criteria.join('\n- ')}\n\nScope of this milestone (only these paths belong to it): ${allOwns(m).join(', ')}\nInspect the real output yourself: "git -C ${ctx.wt} status --short", "git -C ${ctx.wt} diff", read new untracked files, read the code, and re-run the commands you need (tests, coverage, builds, Playwright). Evidence folder: ${ctx.wt}/${evid}/ (open images with Read and judge them yourself).\nBaseline of pre-existing failures (not blocking if unrelated): ${BASELINE}\nA Haiku agent ran these checks (verify anything suspicious yourself): ${JSON.stringify(checks)}\nThe implementers claim (do not trust without checking): ${JSON.stringify(last)}\nKnown out-of-scope needs they could not make: ${JSON.stringify(last.flatMap((x) => x.out_of_scope_needs || []))}. These are NOT blocking by themselves; block only if an acceptance criterion cannot be met without them, and say so explicitly.\n\nAlso check the owner's global rules: original names/art/copy only (nothing copied from ${REFS}, no trademarked names), portrait only, offline only (no network, Firebase, migrations), files only inside the owned paths, art per art=${ART}.\nRate each finding: BLOCKING = an acceptance criterion is not met, or something is broken, untested where tests were required, infringing, or outside the owned paths. MINOR = style or small improvement. pass=true only if every criterion is met with evidence and there are no blocking findings.`,
        { label: `${label} review r${round}`, phase: P, model: 'opus', schema: REVIEW_SCHEMA },
      )
    }
    if (!review) throw new Error(`${label}: reviewer returned nothing`)
    minorFindings.push(...(review.minor || []).map((x) => `${label}: ${x}`))
    if (review.pass && review.blocking.length === 0) {
      const commit = await commitMilestone(m, ctx, round, review)
      return { review, commit }
    }
    if (round === 2) {
      report.push({ tag: ctx.tag, milestone: m.id, failed: true, blocking: review.blocking })
      throw new Error(`${label}: blocking findings remain after 2 fix rounds: ${JSON.stringify(review.blocking)}`)
    }
    log(`${label}: ${review.blocking.length} blocking finding(s), fix round ${round + 1}`)
    // Units whose owned paths match a finding fix it; if none match, every unit gets the findings.
    const hit = m.units.filter((u) => review.blocking.some((b) => u.owns.some((o) => String(b.where || '').includes(o) || String(b.problem || '').includes(o))))
    const fixers = hit.length ? hit : m.units
    last = await parallel(
      fixers.map((u) => () =>
        run(unitPrompt(u, `\n\n# FIX ROUND ${round + 1}\nThe Opus reviewer found these BLOCKING problems. Fix those that belong to your owned paths (add tests where relevant); if none belong to you, change nothing and say so in the summary:\n${JSON.stringify(review.blocking, null, 2)}`), {
          label: `${label} fix r${round + 1} ${u.key}`,
          phase: P,
          model: 'sonnet',
          effort: 'high',
          schema: IMPL_SCHEMA,
        }),
      ),
    )
    if (last.some((x) => !x)) throw new Error(`${label}: a fixer returned nothing`)
    noteNeeds(last)
  }
}

// ---------------------------------------------------------------- real-run helpers
async function preflight(skipBaseline) {
  const T = TARGET
  const isBase = T.n === 0
  const below = T.below
  const startPoint = isBase
    ? 'origin/main'
    : `the branch below, ${below}: use local ${below} if it exists, else origin/${below}; if both exist and they differ, use whichever contains the other ("git merge-base --is-ancestor"); if they have diverged, report ok=false`
  const res = await run(
    `Set up the ${isBase ? 'base' : `batch ${T.n}`} worktree for epic 30. Run from ${ROOT} (do not modify the main clone's files or branch; read-only there apart from git worktree/fetch).
1) git -C ${ROOT} fetch origin; mkdir -p ${WT_ROOT}
2) Branch ${T.branch} in worktree ${T.wt}: if ${T.wt} already exists as a worktree on ${T.branch}, reuse it. Else if local branch ${T.branch} exists, "git -C ${ROOT} worktree add ${T.wt} ${T.branch}". Else if origin/${T.branch} exists, "git -C ${ROOT} worktree add -b ${T.branch} ${T.wt} origin/${T.branch}". Else create it: "git -C ${ROOT} worktree add -b ${T.branch} ${T.wt} <start point>" where the start point is ${startPoint}.${isBase ? '' : `\n   If the branch below does not exist locally or on origin, STOP with ok=false and the problem "branch below (${below}) missing: run the previous batch first".`}
3) ${isBase ? `Check that no tasks/epics/30-* folder exists in the worktree unless it is your own earlier work on ${T.branch} (a resumed run).` : `Check the worktree contains ${APP}, ${CORE}, ${EPIC} and ${KB}/plan.md (inherited from the base); if not, ok=false.`}
4) cd ${T.wt} && bun install --frozen-lockfile (if that fails only because the lockfile needs changes on a resumed base run, use "bun install").
${skipBaseline ? '5) Baseline: skip (provided by the caller); return an empty baseline array.' : `5) Baseline (do not fix anything; record pass/fail + last ~20 lines each), run inside ${T.wt}:\n${FULL_CHECKS.map((c) => `   - ${c}`).join('\n')}\n   These are the pre-existing reds that must not be blamed on this epic.`}
Report ok=true if the worktree exists on ${T.branch} with a clean status and bun install succeeded (baseline failures do not make ok false). head_sha = HEAD of the worktree.${A.startAt ? `
RESUMED RUN (startAt ${A.startAt}): uncommitted or untracked files from the interrupted milestone (this batch's game folders under ${CORE}/src/games or ${APP}/src/games, ${KB}, the evidence folder .agents/resources/) are EXPECTED: leave them in place, list them, and do not count them against ok. Only unrelated tracked changes elsewhere make ok false.` : ''}${!isBase ? `
OVERLAPPED BATCHES: the branch below (${below}) may have moved ahead of this branch's base while it finishes its own B4/final review; that is expected (it is merged in before B4 with mergeBelow). Only report it, do not count it against ok.` : ''}`,
    { label: `${T.tag} preflight`, phase: isBase ? 'M0 Preflight' : 'B0 Preflight', model: 'haiku', schema: PREFLIGHT_SCHEMA },
  )
  if (!res || !res.ok) throw new Error(`Preflight failed: ${JSON.stringify(res)}`)
  log(`${T.tag}: worktree ready at ${String(res.head_sha).slice(0, 8)} (${T.wt})`)
  return res
}

const DATA_CMD = (file) =>
  `node -e '
const fs=require("fs");const b=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
const s=JSON.stringify(b.batches);let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0}
const ids=Object.values(b.batches).flat().map(g=>g.id);
console.log("DATA_JSON "+JSON.stringify({hash:h,len:s.length,total:ids.length,unique:new Set(ids).size,sizes:Object.keys(b.batches).map(k=>b.batches[k].length)}))
' ${file} 2>&1`
function judgeData(out) {
  const m = /DATA_JSON (\{.*\})/.exec(out || '')
  if (!m) return ['FAIL', `could not read ${BATCHES_JSON}: ${String(out).slice(0, 200)}`]
  const d = JSON.parse(m[1])
  const problems = []
  if (d.hash !== BATCHES_HASH || d.len !== BATCHES_STR.length) problems.push(`JSON file differs from the embedded data (hash ${d.hash} vs ${BATCHES_HASH})`)
  if (d.total !== 103 || d.unique !== 103) problems.push(`JSON has ${d.total} games / ${d.unique} unique ids`)
  if (d.sizes.join(',') !== '10,10,10,10,10,10,10,11,11,11') problems.push(`JSON batch sizes ${d.sizes.join(',')}`)
  return problems.length ? ['FAIL', problems.join('; ')] : ['PASS', `103 unique ids, sizes ${d.sizes.join('+')}, embedded data identical to JSON (hash ${d.hash})`]
}

// ================================================================ DRY RUN (default)
// No commits, pushes, PRs, gh stack calls or edits to tracked files. Only: validate args, run tool checks,
// check repo readiness, build a throwaway detached worktree at origin/main for a baseline (removed afterwards), and report.
const sections = (out) => {
  const res = {}
  const parts = String(out || '').split(/^## (\w+)\s*$/m)
  for (let i = 1; i < parts.length; i += 2) res[parts[i]] = (parts[i + 1] || '').trim()
  return res
}
const firstLine = (s) => String(s || '').trim().split('\n')[0] || ''

const TOOL_CHECKS = [
  { id: 'bun', title: 'bun 1.4.3', cmd: 'bun --version 2>&1', judge: (o) => (o.trim() === '1.4.3' ? ['PASS', `bun ${o.trim()}`] : ['FAIL', `bun is "${firstLine(o)}", need exactly 1.4.3`]) },
  { id: 'node', title: 'node version (LTS 20+)', cmd: 'node --version 2>&1', judge: (o) => { const v = /v(\d+)\./.exec(o); return v && Number(v[1]) >= 20 ? ['PASS', firstLine(o)] : ['FAIL', `node is "${firstLine(o)}", need an LTS (>= 20)`] } },
  { id: 'gh-auth', title: 'gh auth status', cmd: 'gh auth status 2>&1; echo EXIT=$?', judge: (o) => (/Logged in/i.test(o) && /EXIT=0/.test(o) ? ['PASS', 'gh is logged in'] : ['FAIL', 'gh is not logged in: run gh auth login']) },
  {
    id: 'gh-push',
    title: 'push rights on the repo',
    cmd: `cd ${ROOT} && gh repo view --json viewerPermission,nameWithOwner 2>&1`,
    judge: (o) => { try { const j = JSON.parse(o.trim().split('\n').pop()); return ['ADMIN', 'MAINTAIN', 'WRITE'].includes(j.viewerPermission) ? ['PASS', `${j.nameWithOwner}: ${j.viewerPermission}`] : ['FAIL', `${j.nameWithOwner}: only ${j.viewerPermission}, need WRITE`] } catch (e) { return ['FAIL', `could not read repo permission: ${firstLine(o)}`] } },
  },
  { id: 'gh-stack', title: 'gh stack 0.3.0', cmd: 'gh stack --version 2>&1', judge: (o) => (/0\.3\.0/.test(o) ? ['PASS', firstLine(o)] : ['FAIL', `gh stack reports "${firstLine(o)}": gh extension install github/gh-stack (v0.3.0)`]) },
  {
    id: 'disk',
    title: 'free disk >= 20 GB',
    cmd: `mkdir -p ${WT_ROOT} 2>/dev/null; df -Pk ${WT_ROOT} 2>&1 | tail -1`,
    judge: (o) => { const row = String(o).trim().split('\n').filter((l) => /^\S+\s+\d+\s+\d+\s+\d+/.test(l.trim())).pop() || ''; const kb = Number(row.trim().split(/\s+/)[3]); return kb >= 20 * 1024 * 1024 ? ['PASS', `${(kb / 1048576).toFixed(1)} GB free`] : ['FAIL', `only ${Number.isFinite(kb) ? (kb / 1048576).toFixed(1) : '?'} GB free, need 20`] },
  },
  {
    id: 'cpu-ram',
    title: 'CPU and RAM (8 vCPU / 16 GB expected)',
    cmd: 'echo CPU=$(nproc 2>/dev/null || sysctl -n hw.ncpu); (free -m 2>/dev/null | awk \'/Mem:/{print "RAM_MB="$2}\'); (sysctl -n hw.memsize 2>/dev/null | awk \'{print "RAM_MB="int($1/1048576)}\')',
    judge: (o) => { const c = Number((/CPU=(\d+)/.exec(o) || [])[1]); const r = Number((/RAM_MB=(\d+)/.exec(o) || [])[1]); return c >= 8 && r >= 15000 ? ['PASS', `${c} CPUs, ${Math.round(r / 1024)} GB RAM`] : ['WARN', `${c || '?'} CPUs, ${r ? Math.round(r / 1024) : '?'} GB RAM (8 / 16 expected; runs will be slower or may starve)`] },
  },
]
if (ART === 'codex') {
  TOOL_CHECKS.push({
    id: 'codex',
    title: 'codex CLI installed and logged in (art=codex)',
    cmd: 'codex --version 2>&1; codex login status 2>&1',
    judge: (o) => (/\d+\.\d+/.test(o) && /logged in/i.test(o) && !/not logged/i.test(o) ? ['PASS', firstLine(o)] : ['FAIL', 'codex missing or not logged in: run codex login, or use art=code']),
  })
}

function readinessScript() {
  const T = TARGET
  const abs = `$(cd "${WT_ROOT}" 2>/dev/null && pwd)/two-player-${T.n === 0 ? 'base' : `b${pad(T.n)}`}`
  const below = T.below
  return `R="${ROOT}"
echo "## ROOTGIT"; git -C "$R" rev-parse --is-inside-work-tree 2>&1; git -C "$R" remote get-url origin 2>&1; git -C "$R" rev-parse --abbrev-ref HEAD 2>&1
echo "## FILES"; for f in "${PLAN_SRC}" "${BATCHES_JSON}" "$R/.claude/workflows/two-player-pack.js" "$R/.claude/workflows/two-player-pack.README.md"; do test -f "$f" && echo "OK $f" || echo "MISSING $f"; done; test -d "${REFS}" && echo "OK ${REFS}" || echo "MISSING ${REFS}"
echo "## DATA"; ${DATA_CMD(`"${BATCHES_JSON}"`)}
echo "## FETCH"; git -C "$R" fetch origin 2>&1 | tail -3; echo EXIT=\${PIPESTATUS[0]}
echo "## WEBKIT"; git -C "$R" ls-tree -d --name-only origin/main apps-games/web-kit apps-games/chess-core 2>&1
echo "## EPIC30_ON_MAIN"; git -C "$R" ls-tree --name-only origin/main tasks/epics/ 2>&1 | grep '/30-' || echo NONE
${T.n === 0 ? 'echo "## BELOW"; echo NOT_APPLICABLE' : `echo "## BELOW_LOCAL"; git -C "$R" rev-parse --verify --quiet refs/heads/${below} && echo FOUND || echo NOTFOUND
echo "## BELOW_REMOTE"; git -C "$R" ls-remote --heads origin ${below} 2>&1 | head -2; echo END
echo "## BELOW_EPIC"; git -C "$R" ls-tree -d --name-only "$(git -C "$R" rev-parse --verify --quiet refs/heads/${below} || echo origin/${below})" ${EPIC} 2>&1`}
echo "## TARGET_LOCAL"; git -C "$R" rev-parse --verify --quiet refs/heads/${T.branch} && echo FOUND || echo NOTFOUND
echo "## TARGET_REMOTE"; git -C "$R" ls-remote --heads origin ${T.branch} 2>&1 | head -2; echo END
echo "## TARGET_WT_LISTED"; git -C "$R" worktree list --porcelain | grep -F "worktree ${abs}" || echo NONE
echo "## TARGET_WT_DIR"; test -e "${T.wt}" && echo EXISTS || echo ABSENT`
}

function baselineWorktreeScript() {
  return `set +e
R="${ROOT}"; W="${DRY_WT}"; mkdir -p "${WT_ROOT}"
if git -C "$R" worktree list --porcelain | grep -qF "worktree $(cd "${WT_ROOT}" && pwd)/two-player-dryrun"; then git -C "$R" worktree remove --force "$W"; fi
git -C "$R" worktree prune
test -e "$W" && echo "DRYWT_DIR_EXISTS_NOT_A_WORKTREE"
git -C "$R" worktree add --detach "$W" origin/main 2>&1 | tail -3; echo ADD_EXIT=\${PIPESTATUS[0]}
cd "$W" && bun install --frozen-lockfile 2>&1 | tail -15; echo INSTALL_EXIT=\${PIPESTATUS[0]}`
}

function playwrightScript() {
  return `set +e
S="$(mktemp -d)"; echo "scratch=$S"
PW="$(ls -d ${DRY_WT}/node_modules/playwright ${DRY_WT}/node_modules/.bun/playwright@*/node_modules/playwright ${DRY_WT}/node_modules/playwright-core ${DRY_WT}/node_modules/.bun/playwright-core@*/node_modules/playwright-core ${DRY_WT}/apps-games/*/node_modules/playwright 2>/dev/null | head -1)"; echo "PW_DIR=$PW"
cat > "$S/pw.cjs" <<'PWEOF'
const pw = require(process.env.PW_DIR)
;(async () => {
  const b = await pw.chromium.launch({ headless: true })
  const p = await b.newPage()
  await p.goto('about:blank')
  console.log('PW_OK chromium ' + b.version())
  await b.close()
})().catch((e) => { console.log('PW_FAIL ' + String(e.message).split('\\n')[0]); process.exit(1) })
PWEOF
PW_DIR="$PW" node "$S/pw.cjs" 2>&1 | tail -5; echo EXIT=\${PIPESTATUS[0]}`
}

const estimate = (plan) => {
  const rev = plan.filter((m) => m.review !== false).length
  const sUnits = plan.reduce((n, m) => n + m.units.length, 0)
  return {
    sonnet: { min: sUnits + 1, max: sUnits * 3 + 1 + plan.length * 2 },
    opus: { min: rev + 1, max: rev * 3 + 1 + plan.length * 2 },
    haiku: { min: plan.length * 2 + 3, max: plan.length * 6 + 6 },
    note: 'sonnet max = implementers + 2 fix rounds + ship + hook fixes; opus max = 3 reviews per gated milestone + final + hook rechecks; peak concurrency 4 sonnet / 3 opus',
  }
}

async function dryRunMode() {
  phase('Dry run')
  const { errors, warnings } = validateArgs()
  const checks = []
  const add = (id, title, status, detail) => checks.push({ id, title, status, detail })
  const plan = errors.length ? [] : planOf()
  const games = MODE === 'batch' && !errors.length ? gamesOf(BATCH_N) : []
  const stackOrder = MODE === 'batch' ? Array.from({ length: BATCH_N + 1 }, (_, i) => branchFor(i)) : [branchFor(0)]
  const finish = () => {
    const fails = checks.filter((c) => c.status === 'FAIL')
    const est = plan.length ? estimate(plan) : null
    const lines = []
    lines.push(`DRY RUN REPORT: two-player-pack mode=${MODE || '?'}${MODE === 'batch' ? ` batch=${BATCH_N}` : ''} art=${ART} date=${DAY} root=${ROOT || '?'}`)
    lines.push('', 'CHECKS')
    for (const c of checks) lines.push(`${c.status.padEnd(4)}  ${c.id}: ${c.title} -- ${c.detail}`)
    for (const w of warnings) lines.push(`WARN  args: ${w}`)
    if (plan.length) {
      lines.push('', 'PLANNED BRANCHES AND WORKTREES')
      lines.push(`target: ${TARGET.branch} in ${TARGET.wt} (created from ${MODE === 'base' ? 'origin/main' : TARGET.below}, or reused if it exists)`)
      lines.push(`stack order, bottom to top: ${stackOrder.join(' -> ')} (trunk main)`)
      lines.push(`throwaway baseline worktree (removed afterwards): ${DRY_WT}`)
      lines.push('', 'MILESTONES AND ACCEPTANCE CRITERIA')
      lines.push(`${MODE === 'base' ? 'M0' : 'B0'} Preflight (haiku): fetch, worktree, bun install, baseline FULL_CHECKS`)
      for (const m of plan) {
        lines.push(`${m.id} ${m.title} [${m.units.length} sonnet agent(s)${m.review === false ? ', checks only, no opus gate' : ', opus review, max 2 fix rounds'}]`)
        for (const c of m.criteria) lines.push(`    - ${c}`)
      }
      lines.push(`Final review (opus) -> Ship (sonnet): ${MODE === 'base' ? 'merge origin/main if needed, full checks, push, gh stack init + submit --auto --open' : 'push branch, add to the stack on top of the branch below, gh stack submit --auto --open, PR body with the game list'}; never merges, never force-pushes`)
    }
    lines.push('', MODE === 'batch' ? `GAMES IN BATCH ${BATCH_N} (${games.length})` : 'GAMES IN THIS RUN: none (base = shell + engine kits, 0 games)')
    for (const g of games) lines.push(`    #${g.id} ${g.name} [${g.arch}/${g.cx}/bot ${g.bot}]${g.unclear ? ' (rules unclear)' : ''}`)
    if (est) lines.push('', `ESTIMATED AGENTS: sonnet ${est.sonnet.min}-${est.sonnet.max}, opus ${est.opus.min}-${est.opus.max}, haiku ${est.haiku.min}-${est.haiku.max}. ${est.note}`)
    const finalLine = fails.length ? `DRY RUN FAILED — fix: ${fails.map((c) => `${c.id} (${c.detail})`).join('; ')}` : 'DRY RUN OK — rerun with dryRun:false'
    lines.push('', finalLine)
    return { dryRun: true, ok: fails.length === 0, finalLine, report: lines.join('\n'), checks, branches: { target: TARGET.branch, worktree: TARGET.wt, stack: stackOrder, dryrunWorktree: DRY_WT }, milestones: plan.map((m) => ({ id: m.id, title: m.title, agents: m.units.length, criteria: m.criteria })), games: games.map((g) => ({ id: g.id, name: g.name })), estimate: est }
  }
  for (const e of errors) add('args', 'argument validation', 'FAIL', e)
  if (errors.length) return finish()
  add('args', 'argument validation', 'PASS', `root=${ROOT} mode=${MODE}${MODE === 'batch' ? ` batch=${BATCH_N}` : ''} art=${ART}; ${GAME_COUNT} embedded games, 10 batches (10x7 + 11x3)`)

  const rawAgent = (label, script, schema) =>
    agent(`Run the following in bash (one shell, in order) and return its COMPLETE combined output verbatim in "output". Do NOT interpret, summarise, fix or retry anything, and do not modify any file other than what the script itself does.\n\`\`\`bash\n${script}\n\`\`\``, { label, phase: 'Dry run', model: 'haiku', effort: 'low', schema: schema || RAW_SCHEMA })
  const swallow = (p) => p.catch(() => null)

  const toolsP = Promise.all(TOOL_CHECKS.map((t) => swallow(rawAgent(`tool: ${t.id}`, t.cmd))))
  const repoP = swallow(rawAgent('repo readiness', readinessScript()))

  const baselineP = repoP.then(async () => {
    const out = { setup: null, checks: null, pw: null, cleanup: null }
    try {
      out.setup = await swallow(rawAgent('baseline worktree + install', baselineWorktreeScript()))
      const ok = out.setup && /ADD_EXIT=0/.test(out.setup.output) && /INSTALL_EXIT=0/.test(out.setup.output)
      if (ok) {
        const [chk, pw] = await Promise.all([
          swallow(agent(`In ${DRY_WT} (a throwaway detached worktree at origin/main; you may run anything here, it is deleted afterwards) run each command below from its root, each in a fresh shell starting there, and report pass/fail with the last ~20 lines of output for each. Do not fix anything.\n${FULL_CHECKS.map((c) => `- ${c}`).join('\n')}`, { label: 'baseline FULL_CHECKS', phase: 'Dry run', model: 'haiku', effort: 'low', schema: CHECK_SCHEMA })),
          swallow(rawAgent('playwright chromium', playwrightScript())),
        ])
        out.checks = chk
        out.pw = pw
      }
    } finally {
      out.cleanup = await swallow(rawAgent('remove baseline worktree', `set +e\ngit -C "${ROOT}" worktree remove --force "${DRY_WT}" 2>&1 | tail -2\ngit -C "${ROOT}" worktree prune\ntest -e "${DRY_WT}" && echo STILL_EXISTS || echo REMOVED`))
    }
    return out
  })

  const [toolOuts, readiness, baseline] = await Promise.all([toolsP, repoP, baselineP])

  // tool checks
  TOOL_CHECKS.forEach((t, i) => {
    const o = toolOuts[i]
    if (!o) return add(t.id, t.title, 'FAIL', 'check agent returned nothing')
    const [st, detail] = t.judge(o.output || '')
    add(t.id, t.title, st, detail)
  })

  // repo readiness
  if (!readiness) {
    add('repo', 'repo readiness', 'FAIL', 'readiness agent returned nothing')
  } else {
    const s = sections(readiness.output)
    add('root-git', 'root is a git clone', firstLine(s.ROOTGIT) === 'true' ? 'PASS' : 'FAIL', firstLine(s.ROOTGIT) === 'true' ? `origin ${String(s.ROOTGIT).split('\n')[1] || '?'}; current branch ${String(s.ROOTGIT).split('\n')[2] || '?'}` : `${ROOT} is not a git work tree: ${firstLine(s.ROOTGIT)}`)
    const missing = String(s.FILES || '').split('\n').filter((l) => l.startsWith('MISSING'))
    const hardMissing = missing.filter((l) => !l.includes('/2-player-games') && !l.includes('README.md'))
    add('files', 'workflow files, plan and batches JSON present', hardMissing.length ? 'FAIL' : 'PASS', hardMissing.length ? `${hardMissing.join('; ')} (git checkout chore/two-player-pack-workflow in the clone)` : 'plan.md, batches JSON and workflow script found')
    if (missing.some((l) => l.includes('README.md'))) add('readme', 'runbook README present', 'WARN', 'two-player-pack.README.md missing')
    if (missing.some((l) => l.includes('/2-player-games'))) add('references', 'study references folder', 'WARN', `${REFS} missing: batch step B1 will rely on plan.md only ("from plan only")`)
    else add('references', 'study references folder', 'PASS', `${REFS} present`)
    const [dst, ddet] = judgeData(s.DATA)
    add('batches-json', 'embedded batch data equals two-player-pack-batches.json', dst, ddet)
    add('fetch', 'git fetch origin', /EXIT=0/.test(s.FETCH || '') ? 'PASS' : 'FAIL', /EXIT=0/.test(s.FETCH || '') ? 'fetched' : `fetch failed: ${String(s.FETCH).slice(0, 200)}`)
    const wk = String(s.WEBKIT || '')
    add('origin-main', 'origin/main has apps-games/web-kit and chess-core', wk.includes('apps-games/web-kit') && wk.includes('apps-games/chess-core') ? 'PASS' : 'FAIL', wk.includes('apps-games/web-kit') && wk.includes('apps-games/chess-core') ? 'both present' : `found: ${wk.slice(0, 160) || 'neither'}`)
    if (MODE === 'base') {
      const has30 = /\/30-/.test(s.EPIC30_ON_MAIN || '')
      add('epic30', 'tasks/epics/30-* absent on origin/main (base mode)', has30 ? (A.startAt ? 'WARN' : 'FAIL') : 'PASS', has30 ? `exists already (${firstLine(s.EPIC30_ON_MAIN)}): base looks merged; run batch mode instead${A.startAt ? ' (ignored: startAt resume)' : ''}` : 'no epic 30 folder yet')
    } else {
      const local = /^FOUND/m.test(s.BELOW_LOCAL || '')
      const remote = /refs\/heads/.test(s.BELOW_REMOTE || '')
      add('branch-below', `branch below (${TARGET.below}) exists locally or on origin`, local || remote ? 'PASS' : 'FAIL', local || remote ? `${local ? 'local' : ''}${local && remote ? ' and ' : ''}${remote ? 'origin' : ''}` : `${TARGET.below} not found: run ${BATCH_N === 1 ? 'the base run (mode base)' : `batch ${BATCH_N - 1}`} first`)
      add('below-epic', 'branch below carries the base (epic 30 folder)', String(s.BELOW_EPIC || '').includes(EPIC) ? 'PASS' : 'FAIL', String(s.BELOW_EPIC || '').includes(EPIC) ? `${EPIC} found` : `${EPIC} not found on ${TARGET.below}`)
    }
    const tl = /^FOUND/m.test(s.TARGET_LOCAL || ''), tr = /refs\/heads/.test(s.TARGET_REMOTE || ''), wl = !/^NONE/.test(s.TARGET_WT_LISTED || 'NONE'), wd = /EXISTS/.test(s.TARGET_WT_DIR || '')
    const how = []
    how.push(tl ? `branch ${TARGET.branch} exists locally (reused)` : tr ? `branch ${TARGET.branch} exists on origin (worktree created from it)` : `branch ${TARGET.branch} will be created from ${MODE === 'base' ? 'origin/main' : TARGET.below}`)
    how.push(wl ? `worktree ${TARGET.wt} already registered (reused)` : wd ? `directory ${TARGET.wt} exists but is not a registered worktree` : `worktree ${TARGET.wt} will be created`)
    add('target', 'target branch and worktree', wd && !wl ? 'FAIL' : tr && !tl ? 'WARN' : 'PASS', how.join('; ') + (tr ? '; already on origin (never force-pushed)' : ''))
  }

  // baseline
  if (!baseline || !baseline.setup) {
    add('baseline-install', 'throwaway worktree + bun install', 'FAIL', 'setup agent returned nothing')
  } else {
    const so = baseline.setup.output || ''
    const ok = /ADD_EXIT=0/.test(so) && /INSTALL_EXIT=0/.test(so)
    add('baseline-install', 'throwaway worktree at origin/main + bun install', ok ? 'PASS' : 'FAIL', ok ? `${DRY_WT} installed` : `worktree add/bun install failed: ${so.slice(-300)}`)
    if (ok && baseline.checks) {
      for (const r of baseline.checks.results) add('baseline', `FULL_CHECKS: ${r.command.slice(0, 70)}`, r.passed ? 'PASS' : 'WARN', r.passed ? 'green' : `PRE-EXISTING RED (not blamed on this epic): ${String(r.tail).slice(-160).replace(/\s+/g, ' ')}`)
    } else if (ok) add('baseline', 'FULL_CHECKS', 'FAIL', 'checks agent returned nothing')
    if (ok) {
      const po = baseline.pw && baseline.pw.output
      add('playwright', 'Playwright Chromium launches headless', /PW_OK/.test(po || '') && /EXIT=0/.test(po || '') ? 'PASS' : 'FAIL', /PW_OK/.test(po || '') ? firstLine(/PW_OK.*/.exec(po)[0]) : `launch failed: ${String(po).slice(-200)}; run bunx playwright install --with-deps chromium`)
    }
    const co = baseline.cleanup && baseline.cleanup.output
    add('cleanup', 'throwaway worktree removed', /^REMOVED$/m.test(co || '') && !/^STILL_EXISTS$/m.test(co || '') ? 'PASS' : 'WARN', /^REMOVED$/m.test(co || '') ? `${DRY_WT} removed` : `could not confirm removal of ${DRY_WT}: remove it with git worktree remove --force`)
  }
  return finish()
}

// ================================================================ REAL RUN (dryRun:false)
const SHIP_RULES = `First run "git --version": gh stack refuses to work in a worktree with git older than 2.36, so with an older git skip gh stack entirely and use the fallback below. Otherwise use gh stack (github/gh-stack v0.3.0; linear chains only). Rules: never merge a PR, never force-push (no git push --force, no --force-with-lease by hand), never run "gh stack rebase" (branches are checked out in other worktrees), never recreate or reset branches. Read "gh stack init --help", "gh stack link --help" and "gh stack submit --help" first and adopt the EXISTING branches as one stack on trunk main in the given order (prefer "gh stack link" / "gh stack init" with existing branch names). Then "gh stack submit --auto --open" pushes and opens one PR per branch, each based on the branch below (the bottom one on main). If gh stack cannot adopt the existing branches, fall back to "git push -u origin <branch>" and "gh pr create --base <branch below> --head <branch>" in order, never touching PRs that already exist except to edit their body.`

function startIndex(ids) {
  return A.startAt ? ids.indexOf(A.startAt) : 0
}

async function finalReviewAndShip(ctx, plan) {
  const isBase = TARGET.n === 0
  const P = isBase ? 'Base final review' : 'Batch final review'
  const games = isBase ? [] : gamesOf(TARGET.n)
  phase(P)
  const finalChecks = await run(
    `FINAL CHECKS in ${ctx.wt} (branch ${ctx.branch}). Run each command from the worktree root and report pass/fail with the last ~20 lines. Do not edit files; never git stash.\n${[...FULL_CHECKS, ...(isBase ? [`cd ${APP} && bunx playwright test 2>&1 | tail -30`] : [`cd ${APP} && bunx playwright test e2e/batch-${pad(TARGET.n)}.spec.ts 2>&1 | tail -30`, `cd ${CORE} && bun run test 2>&1 | tail -20`]), 'bun install --frozen-lockfile 2>&1 | tail -5', 'git status --short | head -30'].map((c) => `- ${c}`).join('\n')}`,
    { label: 'final checks', phase: P, model: 'haiku', schema: CHECK_SCHEMA },
  )
  const finalReview = await run(
    `${CTX}\n\nFinal independent review of the WHOLE ${isBase ? 'base (shell + kits, no games)' : `batch ${TARGET.n} (${games.length} games)`} in ${ctx.wt} (branch ${ctx.branch}). Review only, do not edit.\nDiff: "git -C ${ctx.wt} log --oneline ${isBase ? 'origin/main' : ctx.below}..HEAD" and "git -C ${ctx.wt} diff ${isBase ? 'origin/main' : ctx.below}...HEAD --stat" then read what matters.\nMilestones: ${JSON.stringify(plan.map((m) => ({ id: m.id, title: m.title, criteria: m.criteria })))}\nCheck against the owner's request: ${isBase ? 'shell with split-screen rotated top seat, per-seat multi-touch input, match controller, bot interface (3 levels), kits (grid, card/dice, physics, aim, reaction), test harness; portrait only; offline only; registry + CI wired; epic folder and knowledge base' : `each of ${games.map((g) => `#${g.id} ${g.name}`).join(', ')} is playable vs Friend and vs Bot, original names/art/copy, rules files match the implementations, catalog and smoke tests complete, only this batch's folders plus the catalog/QA/knowledge-base files changed (so the stack merges cleanly)`}.\nLook for problems that only appear when parts combine: files outside their ownership (would conflict in the stack), duplicated engines instead of kit reuse, network calls, copied reference assets (anything from ${REFS}), trademarked names, committed secrets, noise files (rewritten budgets/next-env), registry/CI gaps, failing fresh install.\nBaseline pre-existing failures: ${BASELINE}\nHaiku final checks: ${JSON.stringify(finalChecks)}\nMilestone results: ${JSON.stringify(report)}\nMinor findings so far: ${JSON.stringify(minorFindings.slice(0, 60))}`,
    { label: 'final review', phase: P, model: 'opus', schema: REVIEW_SCHEMA },
  )
  if (finalReview) minorFindings.push(...(finalReview.minor || []).map((x) => `final: ${x}`))
  let ship = null
  if (finalReview && finalReview.pass && finalReview.blocking.length === 0) {
    const SP = isBase ? 'Ship base' : 'Ship batch'
    phase(SP)
    const order = Array.from({ length: TARGET.n + 1 }, (_, i) => branchFor(i))
    const gameList = games.map((g) => `- #${g.id} ${g.name} (${g.arch}, bot ${g.bot})`).join('\n')
    ship = await run(
      `${CTX}\n\nShip ${isBase ? 'the base' : `batch ${TARGET.n}`} of epic 30. Work in ${ctx.wt} (branch ${ctx.branch}); gh stack may operate across branches.
1) git -C ${ROOT} fetch origin.${isBase ? ` In ${ctx.wt}: if origin/main has commits not in the branch, "git merge --no-edit origin/main" (never rebase; on any conflict "git merge --abort" and report ok=false). Then run the full checks again (${FULL_CHECKS.join(' ; ')}) and stop with ok=false if a failure is new compared with the baseline ${BASELINE}.` : ` Do NOT merge or rebase anything: this branch stays exactly on top of ${ctx.below}. Verify "git merge-base --is-ancestor ${ctx.below} HEAD" (use origin/${ctx.below} if the local branch is behind); if not, ok=false.`}
2) Noise cleanup: "git status --short"; restore ONLY known test-run noise (rewritten .agents/resources/*/budgets.json, no-data-audit files, apps/web/next-env.d.ts) with "git checkout -- <file>"; any other uncommitted change: report ok=false.
3) Push: "git push -u origin ${ctx.branch}" (plain push only).
4) ${SHIP_RULES}
   Stack bottom -> top: ${order.join(' -> ')}${isBase ? '' : `. The branches below this one already have PRs from earlier runs; ADD ${ctx.branch} on top of them (link/extend the existing stack), do not recreate them.`}
5) PR for ${ctx.branch}: set title and body with "gh pr edit --body-file". Title: ${isBase ? '"feat(two-player): shell, engine kits and test harness (epic 30 base)"' : `"feat(two-player): batch ${pad(TARGET.n)} games"`}. Body: summary, milestone shas from ${JSON.stringify(report.filter((r) => !r.failed).map((r) => ({ m: r.milestone, sha: r.sha })))}, evidence folder .agents/resources/${DAY}/two-player-pack/${ctx.tag}/, ${isBase ? `the three brand name candidates from ${KB}/brand.md (owner to confirm; UI uses the working title "${TITLE}")` : `the game list:\n${gameList}`}, how to test (cd ${APP} && bun run dev, port 4041), owner actions (review PR; nothing is merged by the workflow; offline only, no migrations or env needed).
6) Report each PR url with its head and base branch. Never merge.`,
      { label: 'gh stack submit', phase: SP, model: 'sonnet', schema: SHIP_SCHEMA },
    )
    if (ship && ship.prs && ship.prs.length) {
      const verify = await run(
        `Verify the stacked PRs exist with the right bases. Run "gh pr view <url> --json url,headRefName,baseRefName,state" for each: ${JSON.stringify(ship.prs)}. ok=true only if every PR is OPEN and its base is the branch below it (the bottom one based on main). Output the raw JSON lines.`,
        { label: 'verify PRs', phase: SP, model: 'haiku', effort: 'low', schema: SIMPLE_SCHEMA },
      )
      ship.verified = verify
    }
  } else {
    log('Final review did not pass; nothing pushed.')
  }
  return {
    mode: MODE,
    batch: isBase ? null : TARGET.n,
    branch: ctx.branch,
    worktree: ctx.wt,
    games: gamesOf(TARGET.n).map((g) => ({ id: g.id, name: g.name })),
    milestones: report,
    finalReview,
    ship,
    minorFindings,
    outOfScopeNeeds: scopeNeeds,
    ownerNext: isBase
      ? ['Review the base PR; pick a brand name from brand.md.', 'Then run mode batch, batch 1 (only once the base PR exists), then batches 2-10 in order.']
      : [`Review the batch ${TARGET.n} PR and its smoke screenshots.`, TARGET.n < 10 ? `Then run mode batch, batch ${TARGET.n + 1}.` : 'All ten batches done: the stack is complete; merge from the bottom up.'],
  }
}

// Overlapped batches: B1-B3 were built on an unfinished branch below; bring in its finished state before B4 touches the shared files.
async function mergeBelow(ctx) {
  const P = 'B4 Register + QA'
  phase(P)
  const below = ctx.below
  const res = await withGitLock(ctx.wt, () =>
    run(
      `${CTX}\n\nWORKTREE: ${ctx.wt} (branch ${ctx.branch}). This batch's B1-B3 were built while the batch below (${below}) was still in progress. The batch below is now finished and pushed. Bring it in with a normal merge commit (never rebase, never force-push, never reset):
1) git -C ${ROOT} fetch origin. Pick the source: local ${below} or origin/${below}, whichever contains the other ("git merge-base --is-ancestor"); if they have diverged, report ok=false. "git status --short" must be clean apart from known test noise (restore rewritten .agents/resources/*/budgets.json and no-data-audit files with git checkout --); any other change: ok=false.
2) If the source is already an ancestor of HEAD, do nothing and report ok=true. Else "git merge --no-edit <source>".
3) On conflicts, resolve them so BOTH sides survive: catalog entries, registry lists, test expectations (game counts become the combined count), ${KB}/decisions.md, ${KB}/status.md, ${EPIC} status files keep every row from both sides (renumber decision ids if they clash). Per-game folders never conflict; if one does, ok=false and "git merge --abort". Never drop the other batch's work.
4) Run: cd ${APP} && bun run typecheck && bun run test; cd ${CORE} && bun run typecheck && bun run test. Fix only merge-resolution mistakes (not unrelated failures listed in the baseline ${BASELINE}).
5) Commit the merge normally (hooks run; never --no-verify); restore test noise first. Verify "git merge-base --is-ancestor <source> HEAD".
Report ok, the merge commit sha, the conflicted files and how each was resolved.`,
      { label: `${ctx.tag} merge below`, phase: P, model: 'sonnet', effort: 'high', schema: SIMPLE_SCHEMA },
    ),
  )
  if (!res || !res.ok) throw new Error(`${ctx.tag}: merging ${below} failed: ${JSON.stringify(res)}`)
  log(`${ctx.tag}: merged ${below}: ${String(res.output).slice(0, 300)}`)
  report.push({ tag: ctx.tag, milestone: 'merge-below', sha: null, note: String(res.output).slice(0, 500) })
}

async function realRun() {
  const T = TARGET
  const isBase = T.n === 0
  const ctx = { tag: T.tag, wt: T.wt, branch: T.branch, below: T.below }
  report.push(...(A.report || []))
  minorFindings.push(...(A.minor || []))
  // The embedded data must equal the JSON file; warn (do not stop) if a real run notices a difference.
  const dc = await run(`Run in bash and return the full output verbatim:\n${DATA_CMD(`"${BATCHES_JSON}"`)}`, { label: 'batches json check', phase: isBase ? 'M0 Preflight' : 'B0 Preflight', model: 'haiku', effort: 'low', schema: RAW_SCHEMA })
  const [dst, ddet] = judgeData(dc && dc.output)
  if (dst !== 'PASS') log(`WARNING: embedded batch data and two-player-pack-batches.json differ or are unreadable: ${ddet}`)
  if (A.finalOnly) {
    BASELINE = JSON.stringify(A.baseline || [])
    log('finalOnly: skipping milestones (already committed); running final review and ship')
    return finalReviewAndShip(ctx, planOf())
  }
  const plan = planOf()
  const ids = plan.map((m) => m.id)
  const start = startIndex(ids)
  const resuming = start > 0
  phase(isBase ? 'M0 Preflight' : 'B0 Preflight')
  const pre = await preflight(resuming && !!A.baseline)
  BASELINE = resuming && A.baseline ? JSON.stringify(A.baseline) : JSON.stringify(pre.baseline.map((b) => ({ command: b.command, passed: b.passed, tail: b.passed ? '' : String(b.tail).slice(-600) })))
  if (A.mergeBelow) await mergeBelow(ctx)
  for (const m of plan.slice(start)) {
    if (A.stopBefore && m.id === A.stopBefore) {
      log(`${ctx.tag}: stopping before ${m.id} as asked (stopBefore); resume with startAt "${m.id}"${m.id === 'B4' ? ', mergeBelow true' : ''}, baseline and report from this result`)
      return { mode: MODE, batch: TARGET.n, branch: ctx.branch, worktree: ctx.wt, stoppedBefore: m.id, baseline: JSON.parse(BASELINE), report, minorFindings, outOfScopeNeeds: scopeNeeds }
    }
    phase(m.phase)
    await runMilestone(m, ctx)
  }
  return finalReviewAndShip(ctx, plan)
}

// ================================================================ RULES PREP (args.prepRules)
// Light job (one Sonnet agent, no worktree, no git, no tests) meant to overlap the previous batch's final review and QA.
async function prepRulesMode() {
  if (MODE !== 'batch' || !(Number.isInteger(BATCH_N) && BATCH_N >= 1 && BATCH_N <= 10)) throw new Error('prepRules needs mode "batch" and batch 1-10')
  const n = BATCH_N
  const list = gamesOf(n)
  const out = stageFor(n)
  const needRules = list.filter((g) => g.unclear || g.arch === 'OT')
  const below = wtFor(n - 1)
  phase('B1 Rules check')
  const res = await run(
    `Draft rules files for batch ${n} of epic 30 (two-player pack) into the staging folder ${out}/ (create it with mkdir -p). This folder is OUTSIDE git: do NOT edit, stage or commit anything in ${ROOT} or in any worktree under ${WT_ROOT}; read-only there. Do not run tests or builds.
Read first: ${PLAN_SRC} (the plan: archetypes, bot classes, short rules per game). For consistency read the rules files already written by earlier batches in ${below}/${KB}/rules/ (if that folder is missing, use ${wtFor(0)}/${KB}/rules/ or skip) and ${below}/${KB}/decisions.md, and follow their format exactly.
Games:\n${list.map(gameLine).join('\n')}
Study material (READ-ONLY, never copy anything): ${REFS}/README.md and ${REFS}/games/<NN>-<name>-setup.png and -gameplay.png (NN = the game id zero-padded to two digits; 3-digit ids as is; list the folder to find each file name; open images with Read). Games marked UNCLEAR or arch OT (${needRules.map((g) => `#${g.id} ${g.name}`).join(', ') || 'none in this batch'}) MUST be checked against the screenshots. If ${REFS} does not exist, rely on the plan and mark the variant "from plan only". Simplify rather than guess.
Write ${out}/<id>.md per game with exactly these sections (headings verbatim): "# <id> <original name>", "## Variant chosen", "## Win condition", "## Turn / round structure", "## Controls per seat" (gestures, zones, how the rotated top seat mirrors, multi-touch needs), "## Bot behaviour" (easy / medium / hard, per the plan's bot class), "## Original naming and art notes" (original names and shapes only; no trademarked or existing-game names). Shared variants (10/89, 19/99, 8/75/100) say which core they share.
Also write ${out}/_notes.md listing notable decisions (one line each) for decisions.md. Report the files written.`,
    { label: `b${pad(n)} rules prep`, phase: 'B1 Rules check', model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA },
  )
  const chk = await run(
    `Run in bash and return the full output verbatim:\nfor g in ${list.map((g) => g.id).join(' ')}; do f=${out}/$g.md; if [ ! -f $f ]; then echo "MISSING $f"; else for h in "## Variant chosen" "## Win condition" "## Turn / round structure" "## Controls per seat" "## Bot behaviour"; do grep -q "$h" $f || echo "$f lacks $h"; done; fi; done; echo CHECK_DONE; git -C ${ROOT} status --short | head -5`,
    { label: `b${pad(n)} rules prep check`, phase: 'B1 Rules check', model: 'haiku', effort: 'low', schema: RAW_SCHEMA },
  )
  const o = String((chk && chk.output) || '')
  const ok = /CHECK_DONE/.test(o) && !/MISSING|lacks/.test(o)
  return { prepRules: true, batch: n, stage: out, ok, check: o.slice(-1500), agent: res }
}

// ================================================================ dispatch
if (A.prepRules) {
  return await prepRulesMode()
}
if (DRY) {
  return await dryRunMode()
}
const v = validateArgs()
if (v.errors.length) throw new Error(`Invalid args: ${v.errors.join('; ')}`)
return await realRun()
