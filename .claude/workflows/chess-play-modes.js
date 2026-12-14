export const meta = {
  name: 'chess-play-modes',
  description: 'Chess: own UCI engine + live eval bar, bot crowns, memory training with online daily leaderboard, Home quick start, Pass and Play upgrade and face-to-face layout. Worktree, Opus gate per milestone, TestFlight upload, no PR',
  whenToUse: 'Chess feature batch of 2026-12-13 on feat/chess-play-modes. Milestones M1-M10, each implemented by Sonnet, checked by Haiku, gated by an Opus review (max 2 fix rounds). Ends with a TestFlight upload (1.1) from the worktree; stops before the PR, the owner confirms first.',
  phases: [
    { title: 'M0 Preflight', model: 'haiku' },
    { title: 'M1 Core rules', model: 'sonnet' },
    { title: 'M2 App logic', model: 'sonnet' },
    { title: 'M3 Engine', model: 'sonnet' },
    { title: 'M4 Save v3', model: 'sonnet' },
    { title: 'M5 Eval bar', model: 'sonnet' },
    { title: 'M6 Crowns', model: 'sonnet' },
    { title: 'M7 Memory training', model: 'sonnet' },
    { title: 'M8 Leaderboard API', model: 'sonnet' },
    { title: 'M9 Pass and Play', model: 'sonnet' },
    { title: 'M10 Leaderboard client', model: 'sonnet' },
    { title: 'M11 Face to face', model: 'sonnet' },
    { title: 'M12 Quick start', model: 'sonnet' },
    { title: 'Final review', model: 'opus' },
    { title: 'TestFlight', model: 'sonnet' },
  ],
}

const REPO = '/Users/ashutosh/Dev/W3DevMobile/amber-quantum-forge'
const WT = '/Users/ashutosh/Dev/W3DevMobile/aqf-wt/chess-play-modes'
const BRANCH = 'feat/chess-play-modes'
const DAY = (args && args.date) || '2026-12-13'
const EVID = `${WT}/.agents/resources/${DAY}/chess-play-modes`
const KB = '.agents/games/chess'
const APP = 'apps-games/chess'
const CORE = 'apps-games/chess-core'
const ENG = 'apps-games/chess-engine'

const CTX = `
You work ONLY inside the git worktree ${WT} (branch ${BRANCH}, based on origin/main of AI-GenApps/amber-quantum-forge). Never touch the main checkout ${REPO} (another session works there). Never switch branches, never push, never force, never use --no-verify, never touch any remote database (no db:push/migrate against remote), Vercel env, App Store Connect, a physical device or a simulator.
PRODUCT: the chess app ${APP} (Vite + Preact + Capacitor, "Chess Studio - Royale Shatranj", design direction "Shatranj Royale") with rules/AI in ${CORE} (@web-games/chess-core). packages/api (online play server, Hono, mounted in apps/web, auto-deployed from main) IMPORTS chess-core: every chess-core change must stay backward compatible for it and its tests must keep passing. Online play must keep working unchanged.
KNOWN CODE FACTS (verified by research; re-check before relying on them):
- Game screen ${APP}/src/game/GameScreen.tsx (grid .ch-game-grid; CSS ${APP}/src/theme/styles-game.ts: one column on phones, two columns at min-width 900px + landscape). Board: src/board/PlayBoard.tsx, Board.tsx. Toolbar: src/game/GameTools.tsx (Undo, Hint (vs AI only), Pause, Flip, Draw, Resign).
- Controller: src/game/controller.ts (createGameController; refresh() publishes GameView after every ply; hintsUsed and takebacks already counted and persisted; MAX_HINTS=3 in src/game/helpers.ts; undo uncapped). GameView (src/game/view-types.ts) has position but no fen; chess-core exports toFen/parseFen (src/fen.ts) and Game.fen().
- Bot AI runs synchronously on the main thread (src/game/ai-runner.ts -> chess-core ai/personas.ts chooseMove). Personas: pip 600, odette 1000, ravi 1350, ingrid 1700, cordelia 2000. Rated rule in chess-core src/progress/rating.ts (vs AI, 0 hints, 0 takebacks). chess-core ai/search.ts + ai/eval.ts exist (simple alpha-beta + TT).
- Result sheet src/game/ResultSheet.tsx. Setup src/screens/PlaySetupScreen.tsx (+ TimeControlPicker.tsx); Pass and Play has a "Turn board to face player" toggle (global settings.flipBoard, default true) and a "Face to face" toggle (route faceToFace; only the top player panel rotates today, GamePanel.tsx:55). Settings > Board (src/screens/settings/BoardSection.tsx GAME_ROWS) also shows the flipBoard toggle.
- Home: src/screens/HomeScreen.tsx (ClassicHome) and src/screens/StudioHome.tsx, chosen by settings.appDesign. Router from @web-games/kit, Routes in src/app/routes.ts, switch in src/app/App.tsx, tabs in src/app/AppNavigation.tsx (NAV_HIDDEN_SCREENS).
- Save: key chess.save, SAVE_VERSION=2 (src/save/types.ts, schema.ts, defaults.ts, sections.ts, game-sections.ts, migrations.ts MIGRATIONS map; envelope + recovery in apps-games/web-kit/src/save/store.ts). GameInProgress stores initialFen + SAN moves + clock.
- Clock: chess-core src/clock.ts TimeControl {baseMs, incMs} shared by both sides; ClockState.remaining is per side. Castling in chess-core movegen.ts:93-118, position.ts:22-33/65-75, fen.ts:96-109 assumes king on e-file and rooks in the corners (no Chess960 yet).
- Online client: ${APP}/src/online (Firebase guest -> API JWT, net/ API client, usernames). API: packages/api/src/games/chess (routes.ts, service.ts, store.ts + memory-store.ts + drizzle-store.ts, account.ts deletion, contracts.ts), DB schema packages/db/src/schema-chess.ts, latest migration packages/db/migrations/0014_chess_username_unique.sql.
- Copy: flat dotted-key objects in src/copy/*.ts aggregated in src/strings.ts; test/strings.test.ts enforces usage.
- Tests: vitest (bun run test) in ${APP} and ${CORE}; Playwright e2e in ${APP}/e2e (bun run e2e; starts an API stand-in packages/api/scripts/chess-dev-server.ts and Vite itself; e2e/helpers.ts writes screenshots to an old dated folder: new specs must write to ${EVID}/<milestone>/).
OWNER DECISIONS (final, do not re-ask):
1. Engine: NO Stockfish and no third-party engine code. We build our own UCI engine in TypeScript (${ENG}), built and tested through a command-line UCI interface, and the evaluation bar uses it in a Web Worker.
2. Evaluation bar: a Settings > Board toggle "Show evaluation bar", OFF by default; when on, the bar shows in games vs the computer and in Pass and Play; never in online games. A game vs the computer in which the bar was on at any point is "assisted": casual (unrated) and earns no crown.
3. Shuffled back rank is labelled "Chess960" (FIDE Chess960 castling rules).
4. Memory training: a card on Home (both designs) below Puzzles; Classic/Progressive/Daily playable offline; PLUS an online Daily leaderboard (one scored attempt per player per day, server-validated, username shown, works for guests and linked accounts, queued when offline).
5. Crowns: only vs the computer. "Timed" = any time control other than None. One undo = one takeback action. Best crown per bot shown on the result sheet and on the bot picker. Tier order Platinum > 3 > 2 > 1 > 0 Gold.
6. Quick start in both Home designs; lastGameConfig covers Play the Computer and Pass and Play (not online); a "random" side stays random; Pass and Play names, clocks, start mode and seating are part of it.
7. Handicap and Chess960 are Pass and Play only.
8. Pass and Play seating: ONE choice "Flip board after each turn" (on = side by side, board turns, one shared action bar at the bottom; off = Face to face: board fixed, Black's pieces, name tag, clock and action bar rotated 180 degrees for the top player, one action bar per player). It replaces the separate "Face to face" toggle, and the duplicate toggle in Settings > Board is removed.
REPO RULES: bun 1.4.3. Pre-commit hooks run check:max-lines (keep files short; split modules), banned deps, doc-path checks, mintlify validation of staged docs, lint-staged, commitlint (lowercase subject). If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-501-mintlify@latest and retry. Shatranj Royale look (existing theme tokens), original UI only. Every user-facing string goes through src/copy. Accessibility: buttons labelled, colour never the only signal. Record each decision you make in your summary (the knowledge base ${KB}/decisions-log.md is updated by M4 and the final step). Evidence (Playwright screenshots at 390x844 unless stated, logs, bench output) goes under ${EVID}/<milestone>/ and is committed.
PRE-EXISTING FAILURES: M0 records the baseline on untouched origin/main. A failure in the baseline and unrelated to your change is not yours to fix and not blocking; anything new is.
`

const IMPL_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    decisions: { type: 'array', items: { type: 'string' } },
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

const CORE_CHECKS = [`cd ${CORE} && bun run typecheck 2>&1 | tail -20`, `cd ${CORE} && bun run test 2>&1 | tail -30`, 'cd packages/api && bun test src/games/chess 2>&1 | tail -30']
const APP_CHECKS = [`cd ${APP} && bun run typecheck 2>&1 | tail -20`, `cd ${APP} && bun run test 2>&1 | tail -40`, `cd ${APP} && bun run build 2>&1 | tail -15`, `bunx biome check ${APP} ${CORE} 2>&1 | tail -20`]
const ENG_CHECKS = [`cd ${ENG} && bun run typecheck 2>&1 | tail -20`, `cd ${ENG} && bun run test 2>&1 | tail -40`, `cd ${ENG} && bun run bench 2>&1 | tail -40`, `bunx biome check ${ENG} 2>&1 | tail -15`]
const API_CHECKS = ['cd packages/api && bun run typecheck 2>&1 | tail -20', 'cd packages/api && bun test src/games/chess 2>&1 | tail -40', 'cd packages/db && bun run typecheck 2>&1 | tail -15', 'bunx biome check packages/api/src/games/chess packages/db/src 2>&1 | tail -15']
const E2E = (spec) => `cd ${APP} && bunx playwright test ${spec} 2>&1 | tail -40`
const FULL_CHECKS = ['bun run check 2>&1 | tail -20', 'bun run typecheck 2>&1 | tail -30', ...CORE_CHECKS, `cd ${ENG} && bun run test 2>&1 | tail -30`, ...APP_CHECKS.slice(1, 3), 'cd packages/api && bun test 2>&1 | tail -30', `cd ${APP} && bun run e2e 2>&1 | tail -40`, 'git status --short']

// Parallel tracks share one git index: serialize commits.
let gitLock = Promise.resolve()
function withGitLock(fn) {
  const run = gitLock.then(fn, fn)
  gitLock = run.catch(() => {})
  return run
}

const minorFindings = []
const decisions = []
const report = []
let BASELINE = '[]'

function ownedBlock(m) {
  return `FILES YOU OWN (edit nothing else; other agents may be editing other files in this worktree at the same time):\n- ${m.owns.join('\n- ')}\nIf you need a change outside these paths, do NOT make it: list it in out_of_scope_needs.${m.parallel ? '\nA parallel agent is active: do NOT run repo-wide "bun run check" (it rewrites other agents\' files); use "bunx biome check --write <your owned paths>" instead. Do not add dependencies unless your owned list includes bun.lock.' : ''}`
}

async function runMilestone(m) {
  const P = m.phase
  const brief = (head) =>
    `${CTX}\n\n# ${head}\n${m.task}\n\n${ownedBlock(m)}\n\nACCEPTANCE CRITERIA (an Opus reviewer checks each one against the real code and by running commands, not against your summary):\n- ${m.criteria.join('\n- ')}\n\nBaseline of pre-existing check results on origin/main: ${BASELINE}\nRun the checks yourself before finishing. Do not commit; the orchestrator commits after review. Save evidence under ${EVID}/${m.id}/.`
  log(`${m.id}: implementing`)
  let last = await agent(brief(`Milestone ${m.id}: ${m.title}`), { label: `${m.id} implement`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA })
  if (!last) {
    log(`${m.id}: implementer returned nothing, retrying once`)
    last = await agent(brief(`Milestone ${m.id}: ${m.title} (RETRY: a previous attempt was interrupted; inspect "git -C ${WT} status --short" and continue from any partial work)`), { label: `${m.id} implement retry`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA })
  }
  if (!last) throw new Error(`${m.id}: implementer returned nothing twice`)
  for (let round = 0; round <= 2; round++) {
    const checks = await agent(
      `In ${WT}, run each command below from the worktree root (each in a fresh shell starting at ${WT}) and report pass/fail with the last ~25 lines of output for each. Do not edit any file. Report only what the output shows.\n${m.checks.map((c) => `- ${c}`).join('\n')}`,
      { label: `${m.id} checks r${round}`, phase: P, model: 'haiku', schema: CHECK_SCHEMA },
    )
    const review = await agent(
      `${CTX}\n\nYou are the independent Opus reviewer for milestone ${m.id}: ${m.title}. You REVIEW ONLY; do not edit files.\nTask given to the implementer:\n${m.task}\n\nAcceptance criteria:\n- ${m.criteria.join('\n- ')}\n\nScope (only these paths belong to this milestone): ${m.owns.join(', ')}\nInspect the real output yourself: "git -C ${WT} status --short", "git -C ${WT} diff -- <paths>", read new untracked files, read the code, and re-run the commands you need (tests, builds, the engine CLI). Evidence: ${EVID}/${m.id}/ (open screenshots with Read and judge them as a player would: phone layout, overflow, contrast, the Shatranj Royale look, rotated elements readable from the right side).\nBaseline of pre-existing failures (not blocking if unrelated): ${BASELINE}\nA Haiku agent ran these checks (verify anything suspicious yourself): ${JSON.stringify(checks)}\nThe implementer claims (do not trust without checking): ${JSON.stringify(last)}\n\nAlso check against the owner's request text quoted in the task and the owner decisions. Rate each finding: BLOCKING = a criterion is not met, a requirement from the owner's text is missing or wrong, something is broken, untested where tests were required, breaks saved games/online play/packages/api, a migration is not additive, or a file outside scope was changed. MINOR = style or small improvement. pass=true only if every criterion is met with evidence and there are no blocking findings.`,
      { label: `${m.id} review r${round}`, phase: P, model: 'opus', schema: REVIEW_SCHEMA },
    )
    if (!review) throw new Error(`${m.id}: reviewer returned nothing`)
    minorFindings.push(...(review.minor || []).map((x) => `${m.id}: ${x}`))
    if (review.pass && review.blocking.length === 0) {
      const stagePaths = [...m.owns, ...(m.extraStage || [])]
      const commitPrompt = (attempt) =>
        `In ${WT}: FIRST run "git log --format='%H %s' -40"; if a commit whose subject is exactly the message below already exists, do nothing else and report committed=true with that sha. Otherwise stage ONLY these paths (and new files under them), skipping any that do not exist: ${stagePaths.join(' ')} ${EVID}/${m.id}. Use "git add -- <paths>". Never stage other paths. Then commit with message:\n"${m.commit}"\nRun the commit normally (hooks must run; never --no-verify). If ONLY commitlint rejects the message, lowercase the offending words in the subject and retry once. If the mintlify hook crashes with a missing module, delete $TMPDIR/bunx-501-mintlify@latest and retry once. If any other hook fails, report its output and committed=false. Report the new HEAD sha.${attempt ? `\n(Retry ${attempt} after a hook fix.)` : ''}`
      let commit = await withGitLock(() => agent(commitPrompt(0), { label: `${m.id} commit`, phase: P, model: 'haiku', schema: COMMIT_SCHEMA }))
      for (let attempt = 1; attempt <= 2 && (!commit || !commit.committed); attempt++) {
        log(`${m.id}: commit hook failed, fixing (attempt ${attempt})`)
        await withGitLock(() =>
          agent(
            `${CTX}\n\nThe pre-commit hook blocked the commit for milestone ${m.id} in ${WT}. Hook output:\n${commit && commit.output}\n\nFix the cause WITHOUT changing behaviour (e.g. split an over-long file into a new module and re-export; fix lint errors; fix doc frontmatter). Stay inside these paths: ${stagePaths.join(', ')}. Re-run the failing hook script(s) and the milestone's typecheck/tests until they pass. Do not commit, no --no-verify.`,
            { label: `${m.id} hook fix ${attempt}`, phase: P, model: 'sonnet', schema: IMPL_SCHEMA },
          ),
        )
        commit = await withGitLock(() => agent(commitPrompt(attempt), { label: `${m.id} commit retry ${attempt}`, phase: P, model: 'haiku', schema: COMMIT_SCHEMA }))
      }
      if (!commit || !commit.committed) throw new Error(`${m.id}: commit failed: ${commit && commit.output}`)
      decisions.push(...(last.decisions || []).map((x) => `${m.id}: ${x}`))
      report.push({ milestone: m.id, sha: commit.sha, fixRounds: round, criteria: review.criteria.map((c) => ({ criterion: c.criterion, met: c.met })) })
      log(`${m.id}: passed review (fix rounds: ${round}), committed ${commit.sha}`)
      return
    }
    if (round === 2) {
      report.push({ milestone: m.id, failed: true, blocking: review.blocking })
      throw new Error(`${m.id}: blocking findings remain after 2 fix rounds: ${JSON.stringify(review.blocking)}`)
    }
    log(`${m.id}: ${review.blocking.length} blocking finding(s), fix round ${round + 1}`)
    const fixed = await agent(
      `${CTX}\n\n# Fix round ${round + 1} for milestone ${m.id}: ${m.title}\nOriginal task:\n${m.task}\n\nAcceptance criteria:\n- ${m.criteria.join('\n- ')}\n\nThe Opus reviewer found these BLOCKING problems; fix all of them, with tests where relevant:\n${JSON.stringify(review.blocking, null, 2)}\n\n${ownedBlock(m)}\nRun the checks yourself. Do not commit.`,
      { label: `${m.id} fix r${round + 1}`, phase: P, model: 'sonnet', effort: 'high', schema: IMPL_SCHEMA },
    )
    if (fixed) last = fixed
  }
}

// ---------------- Milestones ----------------

const EVAL_REQ = `Owner's request (evaluation bar): "Add a live evaluation bar to my local chess game. 1. Connect to the engine in a Web Worker. 2. Whenever the board state changes, send stop to cancel any running search, pass the current FEN via position fen <FEN>, and run go depth 15. 3. Parse score cp <value> and score mate <value> from the engine's info output, normalizing the score to White's perspective regardless of whose turn it is. 4. Render a vertical Black/White evaluation bar beside the board that smoothly animates using the win-percentage sigmoid 100 / (1 + exp(-0.00368208 * cp)), and display the formatted score (e.g., +1.4, -0.8, or M3)." The owner then chose to build our OWN engine (built and tested via CLI) instead of Stockfish.`
const PASS_REQ = `Owner's request (Pass and Play): "1. Rename Players: editable name inputs for Player 1 (White) and Player 2 (Black) (default Player 1 and Player 2), displayed next to their clocks and turn indicators during the match. Separate Player Timers: in Custom Time settings, an 'Asymmetric / Separate Clocks' toggle so Player 1 and Player 2 each have their own base minutes and increment in seconds (e.g. Player 1: 10 min + 2s, Player 2: 3 min + 5s). 2. Custom Board Modes: a starting position selector with three options: Standard; Balance Game (Handicap Mode): remove pieces from either side before the match starts, quick presets (No Edge Pawns (a & h), No Rooks, No Queen, No Bishop & Rooks) plus a toggleable starting-board editor to tap and remove/restore individual pieces for White or Black; Chess960 (Shuffled Back Rank): randomize the back-rank pieces (Rooks, Knights, Bishops, Queen, King) while keeping pawns on the 2nd/7th ranks; both sides mirror the same shuffled layout; bishops on opposite-coloured squares; the King between the two Rooks so castling remains valid."`
const TRAIN_REQ = `Owner's request (memory training): "Add a Chess Visualization & Memory Training mode. 1. Memorize Phase: display a target board position with a countdown timer (e.g., 10 seconds) so the player can study the piece layout, then clear the board. 2. Reconstruct Phase: provide a piece palette (White and Black pieces plus a remove/clear tool) so the player can rebuild the exact position from memory on the empty board and click Submit. 3. Analyze & Score Phase: compare the submitted board against the target FEN, highlight correct vs. misplaced/missing pieces on the board, and calculate an accuracy percentage. 4. Modes & Progression: Classic difficulty tiers (varying piece counts and study times), a Progressive mode that increases difficulty after high-accuracy rounds, and a seeded Daily Challenge mode." Owner added: the Daily Challenge gets an online leaderboard.`

const M1 = {
  id: 'M1', phase: 'M1 Core rules', title: 'chess-core: Chess960 castling, per-side time controls, handicap and Chess960 start positions',
  commit: 'feat(chess-core): chess960 castling, per-side clocks and handicap start positions',
  parallel: true,
  owns: [`${CORE}/src (everything EXCEPT ${CORE}/src/training)`, `${CORE}/test (everything EXCEPT ${CORE}/test/training)`],
  task: `Pure rules work in ${CORE} (no UI). ${PASS_REQ}
1. Chess960 castling in the move generator (FIDE rules): castling rights remember each rook's starting file (support X-FEN/Shredder-FEN castling fields such as "HAha" and keep accepting KQkq for standard positions). King ends on g/c-file, rook on f/d-file; every square between king and its destination and between rook and its destination must be empty except for the castling king and rook; the king may not start in, pass through or land on an attacked square; rights are lost when the king or that specific rook moves or the rook is captured. Choose and document the move encoding the app will use (e.g. king-to-own-rook internally; SAN O-O / O-O-O). Standard chess must behave exactly as before (existing perft numbers unchanged); add perft tests for at least 3 published Chess960 positions with known perft results. FEN parse/serialize round-trips; PGN writes [Variant "Chess960"] + SetUp/FEN and re-imports it. The existing AI must still play from any legal start.
2. Chess960 start generator: index 0..959 with standard Scharnagl numbering (518 = classical setup), seeded random choice, returns a FEN with correct castling rights. Tests: all 960 valid and distinct, opposite-colour bishops, king between rooks, mirrored for Black, 518 == standard start.
3. Handicap builder: start FEN from the standard start minus a set of squares with castling rights adjusted (a removed rook removes that right); presets noEdgePawns (a+h pawns), noRooks, noQueen, noBishopsAndRooks for White, Black or both. Kings can never be removed; the result passes parseFen. Tests for each preset and a custom set.
4. Per-side time controls: the clock supports a separate {baseMs, incMs} for each side while the existing single TimeControl API and the saved ClockState JSON shape keep working for current callers and packages/api. Tests: asymmetric increments applied to the right side, flag detection, old shapes accepted.
Export everything new from src/index.ts. Do NOT create or edit ${CORE}/src/training or ${CORE}/test/training (another agent owns them right now).`,
  criteria: [
    'Standard chess unchanged: all existing chess-core tests pass, start-position perft unchanged, packages/api chess tests pass with no change to packages/api',
    'Chess960 castling FIDE-correct and tested, incl. perft for >= 3 published Chess960 positions and castling through check / over occupied squares',
    'X-FEN/Shredder castling fields parse and round-trip; KQkq still accepted; PGN Variant/FEN round-trip for a Chess960 game',
    'Chess960 generator: 0..959 valid, distinct, mirrored, opposite-colour bishops, king between rooks; 518 is the standard start',
    'Handicap presets and custom removals give valid FENs with adjusted castling rights; kings cannot be removed',
    'Per-side time controls tested; old single TimeControl / ClockState shapes still work',
  ],
  checks: [...CORE_CHECKS, `bunx biome check ${CORE} 2>&1 | tail -15`],
}

const M2 = {
  id: 'M2', phase: 'M2 App logic', title: 'Pure logic: UCI score parsing and maths (app), crown rules (app), memory-training generator and scoring (chess-core/training)',
  commit: 'feat(chess): uci score parsing, crown rules and memory training logic',
  parallel: true,
  owns: [`${APP}/src/engine`, `${APP}/src/game/crowns.ts`, `${APP}/test/engine`, `${APP}/test/crowns.test.ts`, `${CORE}/src/training`, `${CORE}/test/training`],
  task: `Pure, UI-free TypeScript modules with thorough vitest unit tests. A parallel agent is changing other chess-core files (castling, clocks): use only EXISTING chess-core APIs from your new files and do NOT edit ${CORE}/src/index.ts (M4 adds the export line for src/training; until then import your modules by relative path in tests).
A. ${APP}/src/engine/uci.ts + score.ts. ${EVAL_REQ}
 - parseInfo(line) -> {depth, seldepth?, multipv?, score: {kind:'cp'|'mate', value}, bound?: 'lower'|'upper', nodes?, pv?} or null; ignores non-info lines, "info string", currmove lines.
 - toWhite(score, sideToMove): negate when Black is to move (UCI scores are from the side to move).
 - winPercent(score): exactly 100/(1+exp(-0.00368208*cp)); mate for White -> 100, for Black -> 0.
 - formatScore(score): cp/100, one decimal, explicit sign ("+1.4", "-0.8", "0.0"); mate -> "M3" when White mates, "-M3" when Black mates (document); terminal results handled by the caller.
 - A pure UCI sequencer: for each new FEN while a search may be running it yields ["stop", "position fen <FEN>", "go depth 15"] and drops stale info/bestmove lines from earlier searches (track which search a line belongs to: lines after "stop" up to that search's "bestmove" are stale). Tests with rapid successive FENs and interleaved output.
B. ${APP}/src/game/crowns.ts: owner's request "Track hintsUsed and undosUsed (starting at 0). On a player win, award up to 3 Gold Crowns, deducting 1 crown per hint or undo used (minimum 0 crowns). If the player beats the bot with 0 hints, 0 undos, and in a timed/time-pressure mode, award a Platinum Crown instead. Save the best crown tier achieved for each bot." computeCrowns({won, hintsUsed, undosUsed, timed, assisted}) -> {tier:'platinum'|'gold'|'none', gold:0..3}; assisted (eval bar used) -> none; compareTier; bestOf. Tests for every rule.
C. ${CORE}/src/training/*: ${TRAIN_REQ}
 - Seeded deterministic position generator that does NOT use the AI search (client and server must produce identical positions; export GENERATOR_VERSION = 1): play seeded, sensible legal moves (captures/developing moves weighted) from the start position with chess-core movegen, stop at a position whose piece count fits the tier; both kings present; no pawns on ranks 1/8. Tiers: Easy 4-6 pieces / 15 s, Medium 7-10 / 12 s, Hard 11-16 / 10 s, Expert 17-24 / 10 s, Master 25-32 / 8 s (generator may remove pieces from a played position to hit the count if needed, keeping it legal-looking).
 - compareBoards(targetFen, submittedPlacement) -> per-square status correct | wrong-piece | missing | extra, and accuracy = round(correct / (targetPieces + extraPieces) * 100).
 - Progressive: pure state machine; start Easy; accuracy >= 90 moves up a step (steps add pieces / cut seconds between tiers); two rounds < 60 in a row move down a step.
 - Daily: dailySeed(dateYYYYMMDD) and dailyPosition(date) (tier Hard), identical everywhere for the same date and GENERATOR_VERSION; scoreDaily(date, submittedPlacement) -> accuracy (usable by the server). Tests incl. a golden FEN for a fixed date so accidental generator changes fail loudly.`,
  criteria: [
    'parseInfo handles cp, mate, negative mate, lowerbound/upperbound, multipv and ignores other lines (tests with realistic engine output)',
    'Scores normalized to White for both sides to move; winPercent is exactly 100/(1+exp(-0.00368208*cp)); mate -> 0/100; formatScore gives +1.4 / -0.8 / 0.0 / M3 / -M3 (tests)',
    'The sequencer emits stop, position fen, go depth 15 on each new FEN and drops stale output (tests with interleaved lines)',
    'computeCrowns: 3 - hints - undos (min 0), Platinum for timed 0/0 wins, none on loss/draw/assisted; tier comparison (tests)',
    'Training: deterministic AI-free generator within tier counts (2 kings, no back-rank pawns), golden daily FEN test, compareBoards statuses + accuracy, progressive state machine, scoreDaily (tests)',
    'Only owned files changed; app and chess-core typecheck and tests pass',
  ],
  checks: [`cd ${APP} && bun run typecheck 2>&1 | tail -20`, `cd ${APP} && bunx vitest run test/engine test/crowns.test.ts 2>&1 | tail -30`, `cd ${CORE} && bunx vitest run test/training 2>&1 | tail -30`, `cd ${CORE} && bun run typecheck 2>&1 | tail -15`, `bunx biome check ${APP}/src/engine ${APP}/src/game/crowns.ts ${CORE}/src/training 2>&1 | tail -15`],
}

const M3 = {
  id: 'M3', phase: 'M3 Engine', title: 'Our own UCI chess engine (TypeScript), CLI, Web Worker entry, bench and strength tests',
  commit: 'feat(chess-engine): own uci engine with cli, worker entry and bench',
  parallel: true,
  extraStage: ['bun.lock'],
  owns: [ENG, 'bun.lock', '.github/workflows/web-games-ci.yml', 'scripts/games'],
  task: `${EVAL_REQ}
Build a new workspace package ${ENG} (@web-games/chess-engine, private, type module, scripts: test (vitest), typecheck, bench, uci) that depends on @web-games/chess-core (workspace) for FEN parsing and as the reference for move legality. Original code only; do not copy Stockfish or any other engine's source.
- Board/search: use chess-core's position + movegen if it is fast enough; otherwise write an internal fast representation (e.g. 0x88 or bitboards with make/unmake) and prove it with perft equality against chess-core on 10+ positions incl. Chess960 starts (M1 has just added Chess960 castling to chess-core; support UCI_Chess960). Search: iterative deepening, aspiration windows, PVS/alpha-beta, Zobrist transposition table (size via "setoption name Hash"), quiescence with MVV-LVA (SEE optional), null-move pruning, late-move reductions, killer + history ordering, check extension, mate-distance scoring, repetition and 50-move draws, stalemate.
- Evaluation: tapered middlegame/endgame material + piece-square tables, mobility, pawn structure (doubled/isolated/passed), king safety, bishop pair, rook on open file; symmetric (mirrored position gives the negated score).
- UCI protocol: uci (id name "Shatranj Engine", id author "W3 Dev", options UCI_Chess960, Hash), isready/readyok, ucinewgame, setoption, position startpos|fen ... [moves ...] (UCI long algebraic; Chess960 castling as king-takes-rook when UCI_Chess960 is on), go depth N | movetime | infinite | nodes, stop, quit. After every completed iteration print "info depth D seldepth S score cp X|mate N [lowerbound|upperbound] nodes N nps N time T pv ..." (score from the side to move, mate in moves), then "bestmove".
- Responsiveness: a JS worker cannot read messages during a synchronous search, so the search must run in slices (yield to the event loop every few thousand nodes or ~10 ms) so "stop" is honoured within 50 ms, in both the CLI and the worker. A new "position"+"go" after "stop" must never mix output with the old search.
- Entrypoints: src/cli.ts (stdin/stdout UCI; "bun run uci"), src/worker.ts (Web Worker: postMessage text lines in/out, same engine core), and an exported createEngine() API. Package "exports" for "." and "./worker". Make sure Vite can bundle the worker from the app later (document the import, e.g. new Worker(new URL('@web-games/chess-engine/worker', import.meta.url), {type:'module'}) or a ?worker import, and add a tiny Vite build smoke test in the package if practical).
- Tests (vitest), including some that spawn the CLI and talk UCI over stdio: protocol handshake and every command above; stop latency < 50 ms during "go infinite"; perft (if own movegen); mate suite >= 20 positions (mate in 1-4) found with the correct "score mate N" sign and distance; tactics suite >= 30 positions with known best moves (write them yourself from well-known patterns; record the source/reasoning in a fixture comment), >= 80% solved within depth 12; eval symmetry; draw detection; Chess960 castling via UCI.
- Bench (bun run bench): fixed set of the start position + 12 varied middlegame/endgame positions, printing depth reached, nodes, nps and time to depth 15 for each. Targets on this Mac in bun: start position depth 15 <= 5 s; every bench position reaches depth 15 within 30 s; median <= 10 s. Save the bench output to ${EVID}/M3/bench.txt.
- Strength: scripts in the package that play a 20-game match (both colours, varied openings, 1 s per move) against chess-core's strongest persona "cordelia" over the engine API; the new engine must score >= 75%. Save the match summary to ${EVID}/M3/match.txt.
- CI: make the package's tests run in CI (it should be picked up by "bun run web-games:test" via the @web-games/* filter; check .github/workflows/web-games-ci.yml paths/filters and scripts/games registry/CI tests and update them only if needed so CI covers the package and stays green).
- README.md in the package: architecture, UCI commands, how to run the CLI and bench.`,
  criteria: [
    'Package builds/typechecks; "bun run uci" speaks UCI correctly over stdin/stdout (reviewer runs a session by hand: uci, isready, position fen ..., go depth 15, stop, quit)',
    'info lines after each depth with score cp/mate from the side to move, mate distance in moves, bound flags; bestmove at the end; stop honoured within 50 ms (tested); no output mixing between searches',
    'Mate suite (>= 20) all correct; tactics suite (>= 30) >= 80% within depth 12; eval symmetry and draw detection tested; perft equality if own movegen; Chess960 castling via UCI works',
    'Bench: start position depth 15 <= 5 s, all bench positions depth 15 <= 30 s, median <= 10 s (bench.txt committed); match vs cordelia >= 75% (match.txt committed)',
    'Worker entry exported and documented for Vite; CI covers the package; README present; no third-party engine code',
  ],
  checks: [...ENG_CHECKS, `cd ${ENG} && printf 'uci\\nisready\\nposition startpos moves e2e4 e7e5\\ngo depth 12\\n' | timeout 60 bun run uci 2>&1 | tail -20`, 'bun test --max-concurrency=1 scripts/games 2>&1 | tail -20'],
}

const M4 = {
  id: 'M4', phase: 'M4 Save v3', title: 'Save schema v3, settings, copy files, routes and training export (shared scaffolding)',
  commit: 'feat(chess): save v3 with crowns, last game config, training progress and eval bar setting',
  parallel: true,
  owns: [`${APP}/src/save`, `${APP}/src/strings.ts`, `${APP}/src/copy`, `${APP}/src/app/routes.ts`, `${APP}/test/save`, `${APP}/test/strings.test.ts`, `${CORE}/src/index.ts`, `${KB}/decisions-log.md`],
  task: `Prepare shared state so later milestones can run in parallel without touching the same files.
- ${CORE}/src/index.ts: add "export * from './training/index'" (or the right path for what M2 created) and make sure chess-core typechecks and tests pass.
- SAVE_VERSION 3 with a migration from v2 (keep every existing field; old saves load unchanged):
  - settings.showEvalBar: boolean, default false (the toggle UI is M5's job).
  - crowns: Record<PersonaId, {tier, gold}> best per bot, default empty, using the types from src/game/crowns.ts.
  - lastGameConfig: null | {mode:'ai'|'pass', opponent, side:'white'|'black'|'random', time: TimeControl | per-side control | null, pass?: {names:[string,string], flipAfterTurn:boolean, startMode:'standard'|'handicap'|'chess960', handicap?: {white:string[], black:string[]} (removed squares), chess960Id?: number | 'random'}}. Validate and clamp names (trimmed, 1-16 chars, fallback "Player 1"/"Player 2").
  - training: {classicBest: per tier best accuracy, progressive: {step, best, lowStreak}, daily: {lastPlayedDate, results by date (keep last 30), streak, pendingSubmissions: list of {date, placement, durationMs, generatorVersion}}}.
  - GameInProgress gains optional playerNames, assisted, startMode, per-side clock control, flipAfterTurn. Old in-progress games still resume (test with a v2 fixture containing a game). The existing "faceToFace" flag maps to flipAfterTurn=false for pass games.
- Register new copy files in src/strings.ts: src/copy/engine.ts, crowns.ts, training.ts, leaderboard.ts, quickstart.ts, passplay.ts (each starts with at least one key that its milestone will use; adjust test/strings.test.ts only if it rejects unused placeholder keys, and say how).
- routes.ts: add "training" (hub) and "trainingRun" ({mode:'classic'|'progressive'|'daily', tier?}) and "trainingLeaderboard" route types; extend GameRoute with optional pass options {names, startFen, startMode, chess960Id, perSide clock, flipAfterTurn} and quickStart?: boolean. Do NOT change App.tsx.
- ${KB}/decisions-log.md: add entries for the owner decisions of this batch (from the context above).`,
  criteria: [
    'chess-core exports the training module; chess-core typecheck/tests pass',
    'SAVE_VERSION 3; a v2 save (with an in-progress pass game with faceToFace, stats, settings) migrates with nothing lost (fixture test)',
    'New fields have defaults, are validated/clamped, and round-trip through save/load (tests)',
    'Copy files registered; routes extended without breaking navigation; app typecheck and all app tests pass; decisions-log updated',
  ],
  checks: [...APP_CHECKS, `cd ${CORE} && bun run typecheck 2>&1 | tail -10 && bun run test 2>&1 | tail -10`],
}

const M5 = {
  id: 'M5', phase: 'M5 Eval bar', title: 'Live evaluation bar using our engine in a Web Worker',
  commit: 'feat(chess): live evaluation bar beside the board',
  parallel: true,
  extraStage: ['bun.lock'],
  owns: [`${APP}/package.json`, 'bun.lock', `${APP}/src/engine`, `${APP}/src/board/EvalBar.tsx`, `${APP}/src/board/useEvaluation.ts`, `${APP}/src/game/GameScreen.tsx`, `${APP}/src/theme/styles-game.ts`, `${APP}/src/theme/styles-evalbar.ts`, `${APP}/src/theme/index.ts`, `${APP}/src/screens/settings/BoardSection.tsx`, `${APP}/src/copy/engine.ts`, `${APP}/vite.config.ts`, `${APP}/test/evalbar.test.tsx`, `${APP}/e2e/evalbar.spec.ts`],
  task: `${EVAL_REQ}
- Add the workspace dependency @web-games/chess-engine (M3) to ${APP}/package.json and run bun install. Spawn its worker from the app (module worker bundled by Vite; must work from file/capacitor://localhost in the Capacitor iOS/Android bundle: no SharedArrayBuffer, no remote URLs).
- src/engine/engineClient.ts: lazy start only when the bar is visible; uci/isready handshake; "setoption name UCI_Chess960 value true" when the game started from a Chess960 position; uses M2's sequencer + parseInfo/toWhite/winPercent/formatScore from src/engine (reuse; extend only if needed, with tests); terminate the worker when the game screen unmounts or the bar is hidden; survive worker errors (bar shows a quiet "Engine unavailable" and the game is never affected). Coalesce UI updates (latest info per animation frame).
- src/board/useEvaluation.ts: subscribe to the GameView; on every position change (new ply, undo, resume, rematch, new game) send the new FEN (toFen(view.position)). Game over: checkmate shows 100/0 with "1-0"/"0-1"; draws show 50 with "½-½".
- src/board/EvalBar.tsx: vertical bar beside the board; White share grows from White's side and the bar flips with the board orientation; height animated with a CSS transition (~300 ms ease-out) from winPercent; label with formatScore at the leading side's end; depth shown subtly; role="meter" with aria-valuenow (win %) and aria-valuetext (e.g. "White +1.4"); respects prefers-reduced-motion. Thin (10-14 px) so the board does not shrink noticeably on a 390x844 phone; also correct in the two-column desktop layout.
- Visibility: Settings > Board toggle "Show evaluation bar" (settings.showEvalBar from M4; add the row in BoardSection.tsx; leave the existing flipBoard row alone, M11 removes it); bar shown vs the computer and in Pass and Play; never in online games. Do NOT touch the controller (crowns/assisted is M6's job).
- Tests: component test with a fake worker (FEN sent on change; stop/position/go order; label and meter values; flips with orientation; hidden online; worker error path). Playwright evalbar.spec.ts with the REAL engine in Chromium: enable the setting, play 1.e4 vs the computer, wait for a numeric score label, check the meter value changes after a blunder from a prepared FEN if practical, screenshots at 390x844 and 1280x800 to ${EVID}/M5/. Report time to depth 15 from the start position in Chromium.`,
  criteria: [
    'Our engine runs in a Web Worker bundled into dist by Vite; nothing third-party; works offline',
    'Every board change sends stop, position fen <current FEN>, go depth 15 in that order; stale output never moves the bar (tested)',
    'Scores normalized to White; bar height follows 100/(1+exp(-0.00368208*cp)) with a smooth CSS transition; label like +1.4 / -0.8 / M3',
    'Vertical bar beside the board, flips with orientation, fits phone portrait and desktop (screenshots), role=meter with text, reduced motion respected',
    'Settings toggle (default off); hidden online; engine failure never breaks the game; worker terminated on leave',
    'App typecheck/tests/build pass; evalbar e2e passes with the real engine',
  ],
  checks: [...APP_CHECKS, E2E('e2e/evalbar.spec.ts'), `ls ${APP}/dist/assets | head -40; du -sh ${APP}/dist`],
}

const M6 = {
  id: 'M6', phase: 'M6 Crowns', title: 'Crown rating for wins against the computer',
  commit: 'feat(chess): crown ratings for wins against the computer',
  parallel: true,
  owns: [`${APP}/src/game/controller.ts`, `${APP}/src/game/controller-view.ts`, `${APP}/src/game/view-types.ts`, `${APP}/src/game/useGameController.ts`, `${APP}/src/game/ResultSheet.tsx`, `${APP}/src/game/CrownBadge.tsx`, `${APP}/src/game/crowns-ui.ts`, `${APP}/src/state/actions.ts`, `${APP}/src/screens/PlaySetupScreen.tsx`, `${APP}/src/theme/styles-crowns.ts`, `${APP}/src/copy/crowns.ts`, `${APP}/test/crowns-ui.test.tsx`, `${APP}/e2e/crowns.spec.ts`],
  task: `Owner's request: "Add a crown rating system to bot matches to show how cleanly the player won. 1. Track hintsUsed and undosUsed during the match (starting at 0). 2. On a player win, award up to 3 Gold Crowns, deducting 1 crown per hint or undo used (minimum 0 crowns). 3. If the player beats the bot with 0 hints, 0 undos, and in a timed/time-pressure mode, award a Platinum Crown instead. 4. Display the earned crowns on the post-match victory screen and save the best crown tier achieved for each bot."
- The controller already counts hintsUsed and takebacks (persisted). Expose undosUsed (= takebacks) in the finished view; mark a computer game "assisted" if settings.showEvalBar was on at any point (read at start and on settings change; persist in GameInProgress.assisted from M4). Use computeCrowns from src/game/crowns.ts (M2).
- ResultSheet on a win vs the computer: 3 gold crowns (filled/empty) or one Platinum crown, a one-line reason ("1 hint used", "Played with the evaluation bar", "Untimed: play with a clock for Platinum"), "New best!" when it beats the stored best. Original crown art drawn in code (SVG) in the Shatranj Royale style; gold vs platinum distinguishable by shape/label, not colour alone.
- Persist the best tier per bot in save.crowns via state actions (only upgrades). Persona cards in PlaySetupScreen show the best crown badge (nothing if none).
- Assisted games are casual for rating (gate through the controller; do not edit chess-core).
- Tests: every crown case on the result sheet, best-tier only upgrades, assisted, picker badge. Playwright crowns.spec.ts: win quickly vs Pip via existing QA/dev params (src/qa/devParams.ts) or a near-mate start; if QA params need a new hook, list it in out_of_scope_needs. Screenshots of the result sheet and picker to ${EVID}/M6/.`,
  criteria: [
    'Gold = 3 - hints - undos (min 0) on a win vs the computer; Platinum for 0 hints + 0 undos + timed; none on loss/draw/assisted (tests)',
    'Result sheet shows crowns, reason and "New best!"; picker cards show best crown per bot (tests + screenshots)',
    'Best tier per bot persisted in save v3, only upgrades; assisted games casual',
    'No crowns in Pass and Play or online; only owned files changed; app typecheck/tests/build and crowns e2e pass',
  ],
  checks: [...APP_CHECKS, E2E('e2e/crowns.spec.ts')],
}

const M7 = {
  id: 'M7', phase: 'M7 Memory training', title: 'Visualization and memory training mode (offline)',
  commit: 'feat(chess): visualization and memory training mode',
  parallel: true,
  owns: [`${APP}/src/training`, `${APP}/src/app/App.tsx`, `${APP}/src/app/AppNavigation.tsx`, `${APP}/src/screens/HomeScreen.tsx`, `${APP}/src/screens/StudioHome.tsx`, `${APP}/src/theme/styles-training.ts`, `${APP}/src/copy/training.ts`, `${APP}/test/training-ui`, `${APP}/e2e/training.spec.ts`],
  task: `${TRAIN_REQ}
Use the logic in chess-core training (M2: generator, compareBoards, progressive, daily) and save.training (M4). This milestone is OFFLINE only; M10 adds the online leaderboard (leave a clear slot for a "Leaderboard" button on the Daily card, hidden for now).
- Screens under ${APP}/src/training: a Training hub (Classic tiers with best accuracy, Progressive with current step, Daily with today's status and streak) and a Run screen with three phases. Wire the training routes in App.tsx; hide the tab bar on the run screen. Entry card on Home below Puzzles in both ClassicHome (HomeScreen.tsx) and StudioHome.tsx.
- Memorize: the app's board renderer (no moves) with a visible countdown and a "Ready" button to start early; then the board clears with a short transition.
- Reconstruct: palette of 6 White + 6 Black pieces, eraser, "Clear board"; tap a square to place the selected piece, tap again with the eraser to remove; Submit enabled once a piece is placed; comfortable on a 390x844 touch screen.
- Analyze: the player's board with each square marked correct / wrong piece / missing (ghost of the target piece) / extra (icon + colour), a toggle to view the target, accuracy %, next actions (Next round, Retry, Back to hub).
- Save bests, progressive step, daily result and streak (first completed daily attempt of the date counts; replays allowed but not scored). Record the daily attempt's placement and duration in pendingSubmissions for M10 to upload.
- Tests for phase transitions, palette place/erase/clear, analysis rendering, saving. Playwright training.spec.ts: a Classic Easy round end to end with a fixed seed (QA seed param inside src/training only), screenshots of the hub and each phase to ${EVID}/M7/.`,
  criteria: [
    'Memorize shows the target with a countdown then clears; Reconstruct has White+Black palette, eraser, clear and Submit; Analyze marks correct / misplaced / missing / extra and shows accuracy %',
    'Classic tiers, Progressive (moves up after high accuracy) and date-seeded Daily reachable from the hub; bests, step, daily streak and the pending daily submission saved',
    'Home entry in both designs; tab bar hidden during a run; works on 390x844 touch (screenshots)',
    'Tests + training e2e pass; app typecheck/tests/build pass; only owned files changed',
  ],
  checks: [...APP_CHECKS, E2E('e2e/training.spec.ts')],
}

const M8 = {
  id: 'M8', phase: 'M8 Leaderboard API', title: 'Daily memory-challenge leaderboard on the server',
  commit: 'feat(api): daily memory challenge leaderboard for chess',
  parallel: true,
  extraStage: ['packages/db/migrations'],
  owns: ['packages/api/src/games/chess', 'packages/api/scripts/chess-dev-server.ts', 'packages/db/src/schema-chess.ts', 'packages/db/migrations', 'docs-internal/openapi/api.yaml', 'docs-internal/architecture/chess-online.md', 'docs-public/legal/chess-privacy-policy.md', 'apps/web/app/chess/privacy'],
  task: `${TRAIN_REQ}
Server side of the Daily leaderboard, following the existing chess API patterns (routes.ts, service.ts, store.ts with memory-store.ts and drizzle-store.ts, contracts.ts, auth via the API JWT and accountOf(c), usernames from chess_players).
- Table chess_training_daily (uid, date YYYY-MM-DD, generator_version, accuracy int, duration_ms int, placement text, created_at; primary key (uid, date); index (date, accuracy desc, duration_ms asc)). Add it to schema-chess.ts and ONE new migration file (next number after the latest on origin/main, ADDITIVE ONLY: CREATE TABLE / CREATE INDEX IF NOT EXISTS; drizzle journal + snapshot consistent). Never apply it to any remote DB.
- POST /api/games/chess/training/daily {date, placement (piece placement field of a FEN), durationMs, generatorVersion}: auth required; date must be today or yesterday in UTC±14 terms (accept dates within [today-1, today+1] by server UTC); generatorVersion must equal chess-core's GENERATOR_VERSION; the SERVER computes accuracy with chess-core scoreDaily(date, placement) (never trusts a client accuracy); durationMs clamped to [1000, 30 min]; first submission per uid+date wins (409 "already_submitted" with the stored result on repeats).
- GET /api/games/chess/training/daily/:date/leaderboard?limit=50: top N by accuracy desc then duration asc then created_at asc, with usernames and rank, plus the caller's own rank/result when authenticated.
- Account deletion (account.ts) deletes the user's training rows (test it). Live-player filter: deleted/renamed players handled like the rest of chess (uid NOT LIKE 'deleted:%').
- Tests (bun test) on the memory store AND the Postgres path the way existing chess drizzle tests do (follow drizzle-postgres.test.ts: skipped without a local test DB, never a remote DB): auth, validation, server-side scoring, duplicate submission, leaderboard ordering and own rank, deletion.
- Make sure packages/api/scripts/chess-dev-server.ts (used by the app's Playwright e2e) serves the new routes.
- Docs: OpenAPI entries, chess-online.md section, privacy policy (username + daily scores are public on the leaderboard; deleted with the account) in docs-public/legal/chess-privacy-policy.md and the web page apps/web/app/chess/privacy.`,
  criteria: [
    'Exactly one new additive migration + schema entry; journal/snapshot consistent; nothing applied remotely (reviewer reads the SQL)',
    'Server recomputes accuracy from the placement with chess-core scoreDaily; rejects wrong generator version, bad dates, bad placements; first submission wins (tests)',
    'Leaderboard ordering (accuracy, duration, time) with usernames and own rank (tests)',
    'Account deletion removes training rows (test); existing chess API tests still pass; api/db typecheck clean',
    'OpenAPI, architecture doc and privacy policy (doc + web page) updated; dev server exposes the routes',
  ],
  checks: [...API_CHECKS, 'ls packages/db/migrations | tail -3', 'cat $(ls packages/db/migrations/*.sql | tail -1) | head -40', 'cd apps/web && bun run build 2>&1 | tail -15'],
}

const M9 = {
  id: 'M9', phase: 'M9 Pass and Play', title: 'Pass and Play: player names, separate clocks, handicap and Chess960',
  commit: 'feat(chess): pass and play names, separate clocks, handicap and chess960 starts',
  parallel: true,
  owns: [`${APP}/src/screens/PlaySetupScreen.tsx`, `${APP}/src/screens/TimeControlPicker.tsx`, `${APP}/src/screens/passplay`, `${APP}/src/game`, `${APP}/src/board`, `${APP}/src/engine`, `${APP}/src/state`, `${APP}/src/theme/styles-game.ts`, `${APP}/src/theme/styles-passplay.ts`, `${APP}/src/theme/index.ts`, `${APP}/src/copy/passplay.ts`, `${APP}/src/copy/game.ts`, `${APP}/test/passplay`, `${APP}/e2e/passplay.spec.ts`],
  task: `${PASS_REQ}
Use M1's chess-core APIs (per-side clocks, handicap builder, Chess960 generator and castling) and M4's route/save fields. Seating/face-to-face layout and the Settings cleanup are M11's job; keep the existing turn-board and face-to-face toggles working for now.
- Setup (pass mode only): two name inputs (max 16 chars, defaults Player 1 / Player 2); a start-position selector (Standard / Balance Game / Chess960); Balance Game: preset chips per side (No Edge Pawns, No Rooks, No Queen, No Bishop & Rooks) plus an "Edit board" toggle showing the start board where tapping a non-king piece removes/restores it, with the result previewed; Chess960: the generated position, its number (e.g. "#518") and a "Shuffle" button; Custom time gets a "Separate clocks" toggle with minutes + increment per player.
- Game: names on both player panels, the turn indicator, banners ("Asha to move"), the result sheet and PGN [White]/[Black] tags; per-side clocks with the right increments; resume restores names, clocks and the start position; PGN includes FEN start + Variant for Chess960. Chess960 castling playable on the board (tap king then the castling target square or own rook, per M1's encoding) with both pieces animated; legal-move dots include castling targets.
- Eval bar (M5, src/engine): send UCI_Chess960 for Chess960 games and the right start FEN; minimal change with a test.
- Tests: setup state (names, presets, editor, shuffle, separate clocks), names + per-side increments in game, Chess960 castling via the board, resume of handicap/Chess960/separate-clock games, PGN tags. Playwright passplay.spec.ts: names, No Queen for White, separate clocks 10+2 vs 3+5, start, moves, check names/clocks; then a Chess960 game; screenshots to ${EVID}/M9/.`,
  criteria: [
    'Editable names (default Player 1 / Player 2) on panels, turn indicator, banners, result and PGN',
    'Separate clocks per player (base + increment) applied correctly in play and after resume (tests)',
    'Start selector: Standard; Balance Game with the 4 presets for either side and a tap-to-remove/restore editor; Chess960 meeting all rules with castling playable on the board (tests + e2e)',
    'Existing Pass and Play options and Play the Computer setup still work; online play untouched; eval bar handles Chess960',
    'App + chess-core tests, typecheck, build and passplay e2e pass; only owned files changed',
  ],
  checks: [...CORE_CHECKS, ...APP_CHECKS, E2E('e2e/passplay.spec.ts')],
}

const M10 = {
  id: 'M10', phase: 'M10 Leaderboard client', title: 'Daily leaderboard in the app',
  commit: 'feat(chess): daily memory challenge leaderboard in the app',
  parallel: true,
  owns: [`${APP}/src/training`, `${APP}/src/online/net/training-api.ts`, `${APP}/src/copy/leaderboard.ts`, `${APP}/src/theme/styles-leaderboard.ts`, `${APP}/test/training-online`, `${APP}/e2e/training-leaderboard.spec.ts`],
  task: `${TRAIN_REQ}
Client for M8's API (read packages/api/src/games/chess for the exact contract). Reuse the app's online session (src/online: Firebase guest -> API JWT, base URL from env) without editing those files; add src/online/net/training-api.ts for the two calls.
- After a scored Daily attempt, upload pendingSubmissions (from save.training, M4/M7) when online and signed in (a guest session is fine; start the guest session the same way Play Online does if none exists, only after the player opens the leaderboard or finishes a daily); retry on app start/resume; drop an entry on 409 already_submitted (keep the server's result) or on permanent 4xx; never block play; offline shows "Will upload when you're online".
- Leaderboard screen (route trainingLeaderboard): today's top 50 with rank, username, accuracy, time; the player's own row pinned if outside the top; yesterday tab; empty/loading/error/offline states. Entry from the Daily card's Leaderboard button (unhide the slot M7 left) and from the Daily result screen.
- Tests with a mocked fetch/session: upload queue (success, 409, offline, retry), leaderboard rendering incl. own rank. Playwright training-leaderboard.spec.ts against the e2e API stand-in: play the daily with the QA seed, see own entry in the leaderboard; screenshots to ${EVID}/M10/.`,
  criteria: [
    'Daily result uploads via the M8 API (server scores it), queued offline and retried; 409 handled; play never blocked (tests)',
    'Leaderboard shows top 50 with usernames, own rank pinned, today/yesterday, all empty/loading/error/offline states (tests + screenshots)',
    'Works for guests and linked accounts using the existing session; app typecheck/tests/build and the e2e pass; only owned files changed',
  ],
  checks: [...APP_CHECKS, E2E('e2e/training-leaderboard.spec.ts e2e/training.spec.ts')],
}

const M11 = {
  id: 'M11', phase: 'M11 Face to face', title: 'Pass and Play seating: rotated pieces and per-player action bars; Settings cleanup',
  commit: 'feat(chess): face to face layout with rotated pieces and per-player action bars',
  owns: [`${APP}/src/game`, `${APP}/src/board`, `${APP}/src/screens/PlaySetupScreen.tsx`, `${APP}/src/screens/passplay`, `${APP}/src/screens/settings`, `${APP}/src/theme`, `${APP}/src/copy`, `${APP}/src/save`, `${APP}/test`, `${APP}/e2e/facetoface.spec.ts`, `${APP}/e2e/settings-pages.spec.ts`],
  task: `Owner's request: "Update the Pass and Play board layout, piece orientation, and settings cleanup. 1. Rotate Pieces in Face-to-Face mode (tabletop play with two players facing each other across the device): rotate Black's pieces by 180 degrees alongside Black's name tag and clock so each player sees their own pieces upright from their side of the board. 2. Action Controls Placement (based on the auto-flip setting): when 'Flip Board After Turn' is ON, keep the single shared action bar (Undo, Pause, Flip Board, Offer Draw, Resign) at the bottom of the screen. When 'Flip Board After Turn' is OFF (Face-to-Face), replace the single bottom bar with two player-specific action bars positioned directly below each player's name/clock bar (with the top/Black player's controls rotated 180 degrees to face them), so neither player has to reach across the board. 3. Remove the 'Turn board to face player (Pass and Play)' toggle from the main Settings menu, since this option is already configured inside the Pass and Play setup screen."
Per owner decision 8, the Pass and Play setup gets ONE seating choice "Flip board after each turn" (on = side by side; off = Face to face), replacing the separate Face to face toggle. Keep the value remembered (settings.flipBoard as the default for the next setup, and per game in GameInProgress.flipAfterTurn / lastGameConfig.pass.flipAfterTurn).
- Face to face (flip off): the board stays with White at the bottom; every Black piece glyph is rotated 180 degrees (including during move/capture animations, promotion picker for Black, and legal-move hints unaffected); Black's panel (name, clock, captured pieces) is rotated as today; two action bars: one directly under White's panel at the bottom and one directly "under" Black's panel from Black's point of view (rotated 180 degrees). Each bar has Undo, Pause, Offer Draw, Resign (no Flip Board, the board is fixed); Resign from a bar resigns THAT player; Offer Draw from one bar is accepted/declined on the OTHER player's bar (prompt shown rotated toward that player); Undo follows the existing pass-and-play undo rule; Pause pauses for both. Dialogs/sheets triggered from the top bar are shown rotated toward Black.
- Saved games: GameInProgress carries both the legacy faceToFace flag and flipAfterTurn; resume currently treats faceToFace===true || flipAfterTurn===false as face to face. Make flipAfterTurn the single source of truth: write both consistently (or migrate faceToFace away) so a game can never reload with the wrong seating; add a test for a save with stale faceToFace=true and flipAfterTurn=true.
- Flip on: unchanged single shared bar at the bottom with Undo, Pause, Flip Board, Offer Draw, Resign.
- Settings > Board: remove the flipBoard row (keep the setting in the save for the setup default). Update settings summaries/tests/e2e that referenced it.
- Layout must fit 390x844 portrait with both bars and the board without scrolling, and tablets/desktop. Eval bar (if enabled) stays beside the board in both modes.
- Tests for piece rotation classes in face-to-face only, the two bars and their per-player actions (resign side, draw offer/accept across bars), the shared bar when flip is on, the Settings row removed, resume keeps seating. Playwright facetoface.spec.ts: both seatings at 390x844 and a 1024x1366 tablet, draw offer across bars, resign from the top bar; screenshots to ${EVID}/M11/.`,
  criteria: [
    'Face to face: all Black pieces rendered rotated 180 degrees with Black name tag and clock; White pieces upright; animations/promotion correct',
    'Face to face: two per-player action bars under each player panel, top one rotated; resign/draw act for the right player; draw offer answered on the other bar',
    'Flip on: single shared bottom bar with Undo, Pause, Flip Board, Offer Draw, Resign',
    'Setup has one "Flip board after each turn" choice; the Settings menu no longer shows the turn-board toggle; choice remembered and restored on resume',
    'Fits 390x844 and tablet (screenshots); app typecheck/tests/build and facetoface + settings e2e pass',
  ],
  checks: [...APP_CHECKS, E2E('e2e/facetoface.spec.ts e2e/settings-pages.spec.ts e2e/passplay.spec.ts')],
}

const M12 = {
  id: 'M12', phase: 'M12 Quick start', title: 'Home quick start from the last game configuration',
  commit: 'feat(chess): quick start from the last game setup on home',
  owns: [`${APP}/src/screens`, `${APP}/src/app`, `${APP}/src/state`, `${APP}/src/game/GameScreen.tsx`, `${APP}/src/theme`, `${APP}/src/copy/quickstart.ts`, `${APP}/test`, `${APP}/e2e/quickstart.spec.ts`, `${APP}/e2e/studio.spec.ts`, `${APP}/e2e/navigation.spec.ts`],
  task: `Owner's request: "Update the Home tab's top game action bar to support a transparent Quick Start using the player's last-used game configuration: 1. Persist lastGameConfig (mode, opponent/bot difficulty, time control, and player color) whenever a game is configured and started. 2. Active Game In Progress: show the Continue Game button (with current match summary) alongside a compact '+ New' side button that immediately starts a fresh game using lastGameConfig (confirming first if the current game has moves played). 3. Finished Game (or No Active Game): replace Continue Game with a Quick Play (or Play Again) button that immediately launches a match using lastGameConfig. Display the saved config clearly as a subtitle on the button (e.g. 'vs. Bot (1200) · 5 min') and include a small gear icon on its right edge to open the config screen instead. 4. Keep the three main mode cards (Play Computer, Play Online, Pass n Play) below for starting a fresh mode setup."
- Persist save.lastGameConfig (M4 shape incl. Pass and Play names, clocks, start mode, seating) whenever a game is started from the setup screen (computer or pass). Online games never change it. A Chess960 config with chess960Id 'random' shuffles a new position on each quick start.
- Top action area in BOTH Home designs (ClassicHome in HomeScreen.tsx and StudioHome.tsx), above the mode cards:
  - Game in progress: "Continue Game" with a summary (e.g. "vs Ravi (1350) · move 14 · 5+0" or "Asha vs Ben · move 9") + a compact "+ New" button. "+ New" asks for confirmation (app's existing dialog style) when the current game has at least one move, then replaces it the same way the app already does when a new game replaces a saved one, and starts a new game from lastGameConfig. Hidden when there is no lastGameConfig.
  - No game / finished: "Quick Play" with a subtitle from lastGameConfig (e.g. "vs Ravi (1350) · 5 min", "Pass and Play · 10+2 / 3+5 · Chess960") and a gear button (labelled "Change setup") on its right edge opening the setup screen prefilled with lastGameConfig. With no lastGameConfig, show the existing primary action.
  - The three mode cards stay below.
- The setup screen accepts the prefill (opponent, side, time incl. separate clocks, all pass options).
- Tests for each state (no config; config + no game; game with 0 moves; game with moves + confirm/cancel), persistence on start, subtitle formats, both designs. Update existing studio/navigation e2e only where their assertions about the old Continue button legitimately changed. Playwright quickstart.spec.ts: short game vs the computer, Home shows Continue + "+ New"; finish/resign; Quick Play with subtitle; tap -> game with the same config; gear -> prefilled setup; both designs; screenshots to ${EVID}/M12/.`,
  criteria: [
    'lastGameConfig persisted on every configured start (computer and pass), never by online games',
    'In progress: Continue Game with a match summary + "+ New" (confirmation when moves exist) starting a fresh game from lastGameConfig',
    'Finished/no game: Quick Play with the config subtitle and a gear opening the prefilled setup; no config -> existing primary action',
    'Three mode cards remain below; both Home designs; tests + quickstart e2e pass; existing e2e green',
  ],
  checks: [...APP_CHECKS, E2E('e2e/quickstart.spec.ts e2e/studio.spec.ts e2e/navigation.spec.ts')],
}

// ---------------- Run ----------------
phase('M0 Preflight')
const pre = await agent(
  `Set up the worktree for the chess feature batch. Run from ${REPO} (do not modify the main checkout's files or branch):
1) git -C ${REPO} fetch origin
2) If ${WT} already exists as a worktree on ${BRANCH}, reuse it. Else if local branch ${BRANCH} exists, "git -C ${REPO} worktree add ${WT} ${BRANCH}". Else "git -C ${REPO} worktree add -b ${BRANCH} ${WT} origin/main".
3) cd ${WT} && bun install --frozen-lockfile. Copy the gitignored dev env if present: cp ${REPO}/${APP}/.env.local ${WT}/${APP}/.env.local 2>/dev/null (never copy .env.production.local).
4) Baseline (do not fix anything; record pass/fail + last ~20 lines each), inside ${WT}:
${FULL_CHECKS.filter((c) => !c.includes(ENG)).map((c) => `   - ${c}`).join('\n')}
   After "bun run check": if it changed files, run "git -C ${WT} checkout -- ." and confirm "git -C ${WT} status --short" is empty.
5) Report HEAD sha, branch, baseline and problems. ok=true if the worktree is on ${BRANCH} at origin/main with a clean status and bun install succeeded (baseline failures do not make ok false).`,
  { label: 'preflight', phase: 'M0 Preflight', model: 'haiku', schema: PREFLIGHT_SCHEMA },
)
if (!pre || !pre.ok) throw new Error(`Preflight failed: ${JSON.stringify(pre)}`)
BASELINE = JSON.stringify(pre.baseline.map((b) => ({ command: b.command, passed: b.passed, tail: b.passed ? '' : b.tail.slice(-600) })))
log(`Worktree ready at ${pre.head_sha} on ${pre.branch}`)

// M1-M10 are committed on the branch (resume of wf_f638c607-fb2; M10 finished by the orchestrator as 7dc3147b).
log('M1-M10 already committed; resuming at M11')
// Sequential: both touch the game screen, setup screen and Home.
await runMilestone(M11)
await runMilestone(M12)

phase('Final review')
const finalChecks = await agent(
  `In ${WT}, run each command from the worktree root and report pass/fail with the last ~25 lines. Do not edit files.\n${[...FULL_CHECKS, `cd ${ENG} && bun run bench 2>&1 | tail -20`, `cd ${APP} && bun run build && du -sh dist`].map((c) => `- ${c}`).join('\n')}`,
  { label: 'final checks', phase: 'Final review', model: 'haiku', schema: CHECK_SCHEMA },
)
const finalReview = await agent(
  `${CTX}\n\nFinal independent review of the WHOLE batch in ${WT}: "git -C ${WT} log --oneline origin/main..HEAD" and "git -C ${WT} diff origin/main...HEAD". Review only, do not edit.
Check every owner request end to end: (1) own UCI engine + live eval bar (stop / position fen / go depth 15, White-normalized cp+mate, sigmoid, +1.4/-0.8/M3, vertical bar beside the board), (2) crowns for bot wins with Platinum, on the victory screen and saved per bot, (3) memory training with memorize/reconstruct/analyze, tiers, progressive, daily, plus the online daily leaderboard, (4) Home quick start with lastGameConfig, Continue + "+ New", Quick Play with subtitle and gear, mode cards kept, (5) Pass and Play names, separate clocks, Standard/Balance Game/Chess960, (6) face-to-face rotated Black pieces + per-player action bars, shared bar when flipping, Settings toggle removed.
Look for problems that only show when milestones combine: eval bar + crowns (assisted), eval bar + Chess960 + face to face, quick start replaying every Pass and Play option, resume of every new game kind after a reload, save v3 migration of a real v2 save, client/server leaderboard contract and generator version, migration additive and matching the schema, online play and packages/api unaffected, files over the max-lines limit, bundle size, anything the owner asked for that is missing.
Baseline pre-existing failures: ${BASELINE}
Haiku final checks: ${JSON.stringify(finalChecks)}
Milestone results: ${JSON.stringify(report)}
Minor findings so far: ${JSON.stringify(minorFindings)}`,
  { label: 'final review', phase: 'Final review', model: 'opus', schema: REVIEW_SCHEMA },
)
if (finalReview) minorFindings.push(...(finalReview.minor || []).map((x) => `final: ${x}`))

let kb = null
if (finalReview && finalReview.pass) {
  kb = await withGitLock(() =>
    agent(
      `In ${WT}: append the implementation decisions below to ${KB}/decisions-log.md (one bullet each, grouped by milestone, dated ${DAY}) and add a short "Chess feature batch 2026-12-13" section to ${KB}/README.md listing the new features. Then stage only those two files and commit "docs(chess): knowledge base for the play modes batch" (hooks must run, never --no-verify). Report committed + sha.\nDecisions:\n${JSON.stringify(decisions, null, 1)}`,
      { label: 'knowledge base', phase: 'Final review', model: 'haiku', schema: COMMIT_SCHEMA },
    ),
  )
}

let testflight = null
if (finalReview && finalReview.pass) {
  phase('TestFlight')
  const S = '/private/tmp/claude-501/-Users-ashutosh-Dev-W3DevMobile-amber-quantum-forge/5b27b124-a815-4579-9aaa-a391444b29fe/scratchpad'
  const K = '/Users/ashutosh/.asc/keys/76cee6d5cc2c7a32fcd88b0d392e38d44b95fcaa4637a4db83f7a459a69e145c-e7d78a60-2545-49b1-8fa9-6d9eaaf003a3.p8'
  testflight = await withGitLock(() =>
    agent(
      `Build the iOS app from the worktree ${WT} and upload it to TestFlight (App Store Connect app 6846404738, bundle app.w3dev.chess, team 54GU9HH6YU). Do NOT submit anything for App Store review, do not change App Store Connect metadata, never touch the main checkout's files except READING the two gitignored files below, never commit secrets.
1) Gitignored production config: cp ${REPO}/${APP}/.env.production.local ${WT}/${APP}/.env.production.local and cp ${REPO}/${APP}/ios/App/App/GoogleService-Info.plist ${WT}/${APP}/ios/App/App/GoogleService-Info.plist. Confirm with "git -C ${WT} check-ignore" that both are ignored and "git -C ${WT} status --short" does not list them.
2) Build number: run "asc builds list --app 6846404738" (profile already configured). New build number = highest existing + 1 (it was 3 on 2026-12-13, so expect 4). In ${WT}/${APP}/ios/App/App.xcodeproj/project.pbxproj set CURRENT_PROJECT_VERSION to that number and MARKETING_VERSION to 1.1 in both configurations (also Android versionCode/versionName in ${APP}/android/app/build.gradle if it tracks the same numbers; do not build Android).
3) cd ${WT}/${APP} && bun run build (Vite production build) && bunx cap sync ios. Verify the bundle points at production: grep -rl "mobile-games-backend.vercel.app" dist | head -3 must find a hit and grep -rlE "localhost:4|192\\.168\\." dist must find none.
4) Archive: cd ${WT}/${APP}/ios/App && xcodebuild -project App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' -archivePath ${S}/chess-1.1-bN.xcarchive -derivedDataPath ${S}/chess-rel-dd-wt -allowProvisioningUpdates -authenticationKeyPath ${K} -authenticationKeyID 5HFNN9X8B3 -authenticationKeyIssuerID 7ab74c34-6800-4269-b2a7-7d69fa00dd57 archive (replace N with the build number; show only errors/the final ARCHIVE line).
5) Export: use ${S}/ExportOptions.plist (if missing, recreate it: method app-store-connect, teamID 54GU9HH6YU, signingStyle automatic, destination export, uploadSymbols true) with xcodebuild -exportArchive -archivePath <archive> -exportPath ${S}/chess-1.1-bN-export -exportOptionsPlist ${S}/ExportOptions.plist -allowProvisioningUpdates plus the same three -authenticationKey flags.
6) Upload: asc builds upload --app 6846404738 --file ${S}/chess-1.1-bN-export/App.ipa. Then poll "asc builds list --app 6846404738" every ~60 s for up to 25 minutes until the new build's processingState is VALID (report INVALID/FAILED with details). If "asc" supports setting TestFlight "What to Test" notes for a build (check "asc --help" / "asc testflight --help"), set: "New: evaluation bar (Settings > Board), crowns vs the computer, Memory training with daily leaderboard (leaderboard goes live after the server update), Home quick start, Pass and Play names / separate clocks / Balance Game / Chess960, face-to-face layout." Otherwise skip that.
7) Commit ONLY the version bump files (project.pbxproj and build.gradle if changed) in ${WT} with message "chore(chess): ios 1.1 build N for testflight" (hooks must run, never --no-verify).
Report build number, version, processing state, IPA path and commit sha.`,
      {
        label: 'testflight upload',
        phase: 'TestFlight',
        model: 'sonnet',
        schema: { type: 'object', properties: { uploaded: { type: 'boolean' }, version: { type: 'string' }, build: { type: 'string' }, processingState: { type: 'string' }, commitSha: { type: 'string' }, output: { type: 'string' } }, required: ['uploaded', 'version', 'build', 'processingState', 'output'] },
      },
    ),
  )
} else {
  log('Final review did not pass: no TestFlight upload. See the blocking findings in the result.')
}

return {
  worktree: WT,
  branch: BRANCH,
  milestones: report,
  finalReview,
  knowledgeBase: kb,
  testflight,
  minorFindings,
  next: 'Owner tests the build; after the owner confirms, the orchestrator pushes the branch and opens the PR to main. Before merging: apply the new additive migration to prod (owner approval) because main auto-deploys the API.',
}
