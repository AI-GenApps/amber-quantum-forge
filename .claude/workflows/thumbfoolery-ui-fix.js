export const meta = {
  name: 'thumbfoolery-ui-fix',
  description: 'Fix the Thumbfoolery UI audit items (broken screens, consistency, menus, art) behind Opus review gates, then push to origin/main',
  phases: [
    { title: 'Setup' },
    { title: 'Foundation', detail: 'shell fixes, shared styles, home grid, intro steps support' },
    { title: 'Games', detail: 'four agents over disjoint batches' },
    { title: 'Review', detail: 'Opus gate, at most 2 fix rounds', model: 'opus' },
    { title: 'Thumbnails' },
    { title: 'Verify', detail: 'full tests and Opus final gate' },
    { title: 'Ship', detail: 'rebase, push to origin/main, verify live' },
  ],
}

const W = '/Users/ashutosh/Dev/W3DevMobile/aqf-wt/thumbfoolery-ui'
const APP = W + '/apps-games/two-player'
const SHOTS = '/private/tmp/thumbfoolery-ui-shots'
const COMMON = `Work only in the git worktree ${W} (branch feat/thumbfoolery-ui), never in any other checkout. The issue list is ${W}/.agents/games/two-player-pack/ui-audit-2026-12.md: read it first.
Screenshots: in ${APP} start \`bunx vite --host 127.0.0.1 --port <your port> --strictPort\` in the background, then \`PORT=<your port> node scripts/audit-shots.cjs 390 844 3 <dir>\` and again with 360 640. Stop only the server you started (by its PID). Look at the images; do not judge UI from code alone.
Never change game rules, bots, ids, slugs, storage keys or data-testid values. Never use --no-verify. Keep vitest at --maxWorkers=3.`

const REPORT = { type: 'object', required: ['done', 'notDone', 'checks'], properties: {
  done: { type: 'array', items: { type: 'string' } },
  notDone: { type: 'array', items: { type: 'string' } },
  checks: { type: 'string', description: 'commands run and their real results' },
} }
const GATE = { type: 'object', required: ['pass', 'blocking', 'notes'], properties: {
  pass: { type: 'boolean' },
  blocking: { type: 'array', items: { type: 'string' }, description: 'one entry per problem: slug or file, what is wrong' },
  notes: { type: 'string' },
} }

const need = (r, what) => { if (!r) throw new Error(what + ' agent failed; nothing was pushed'); return r }

// Opus review with a capped number of fix rounds.
async function gate(label, criteria, max = 2, sweep = '') {
  let verdict
  for (let round = 0; round <= max; round++) {
    verdict = need(await agent(`${COMMON}
You are the review gate "${label}". Do not edit anything. Judge the diff against origin/main plus fresh screenshots (port 4310, dir ${SHOTS}/${label}-${round}). Run typecheck and the two-player vitest suite yourself. Acceptance criteria:
${criteria}
pass=true only if every criterion holds. List only real, blocking problems.`, { label: `gate:${label}:${round}`, phase: 'Review', model: 'opus', schema: GATE }), 'gate ' + label)
    if (verdict.pass) return verdict
    if (round === max) break
    need(await agent(`${COMMON}
Fix these review findings, verify each on screen (port 4320), run the affected tests, and commit:
- ${verdict.blocking.join('\n- ')}${round >= 3 ? sweep : ''}`, { label: `fix:${label}:${round + 1}`, phase: 'Review', model: 'sonnet', schema: REPORT }), 'fix ' + label)
  }
  return verdict
}

const stop = (where, verdict, reports) => ({ pushed: false, stoppedAt: where, blocking: verdict.blocking, notes: verdict.notes, reports })

phase('Setup')
need(await agent(`${COMMON}
Prepare the worktree: run \`bun install\`, then record the baseline (two-player and two-player-core typecheck and tests; note any failure that exists before changes). Take the "before" screenshots into ${SHOTS}/before (port 4300). Commit the already-present untracked files (audit doc, scripts/audit-shots.cjs, .claude/workflows/thumbfoolery-ui-fix.js) as "docs(two-player): UI audit and fix workflow". Do not push.`, { label: 'setup', model: 'sonnet', schema: REPORT }), 'setup')

phase('Foundation')
const foundation = need(await agent(`${COMMON}
Build the shared base that four game agents will use next (port 4301). You own src/shell, src/styles, src/kits, src/layout, src/catalog/types.ts and tests for them.
1. A1 shell: the pre-game Back button must stay visible and reachable at 360x640.
2. B7/B8: shared classes or components for in-game score, turn prompt and hint (placement that avoids the score bar and screen edges, safe-area aware, at least 12px, good contrast), plus a helper for seat names (Red/Blue vs Friend, You/Bot vs Bot).
3. C10: optional \`steps: [string, string, string]\` on GameEntry, rendered on the pre-game card with the current paragraph as fallback.
4. C9: home as a grid with search by name; each card shows an optional thumbnail (placeholder until a later step adds images). Keep data-testids and category tabs.
Document how to use the shared pieces in ${W}/.agents/games/two-player-pack/ui-style.md. Update tests, run them, commit.`, { label: 'foundation', model: 'sonnet', schema: REPORT }), 'foundation')

let v = await gate('foundation', `- Back button visible on every pre-game card at 360x640.
- Home grid with working search; tabs still filter; existing tests and boot/shell e2e specs pass.
- Shared score, prompt, hint and seat-name pieces exist and are documented in ui-style.md.
- steps render when present; paragraph otherwise.`)
if (!v.pass) return stop('foundation', v, [foundation])

phase('Games')
const GROUPS = [['1, 2 and 3', 4330], ['4 and 5', 4340], ['6, 7 and 8', 4350], ['9 and 10', 4360]]
const reports = await parallel(GROUPS.map(([batches, port], i) => () => agent(`${COMMON}
Other agents are editing other batches in this same worktree right now. You own ONLY the games of batches ${batches}: their folders under src/games in two-player and two-player-core (find them through src/catalog/entries/batch-NN.ts), those batch entry files, and their e2e specs. Do not edit shared folders (report what you need instead). Do NOT run git add or commit; a later step commits.
For your games (screenshot port ${port}): fix every A, B, D and smaller item in the audit that names one of them, adopt the shared styles in ui-style.md wherever a game shows its own score, prompt or hint, fix any other You/Rival wording in vs Friend, and add three short accurate "steps" to EVERY one of your games' catalog entries (check the rules docs). Core changes are allowed for display text only. Run your games' tests and biome on your files.`, { label: `games:${batches}`, phase: 'Games', model: 'sonnet', schema: REPORT })))
if (reports.filter(Boolean).length < GROUPS.length) throw new Error('a game agent failed; nothing was pushed. Resume the workflow to retry it')

need(await agent(`${COMMON}
Four agents just finished editing. Run biome, typecheck and both test suites, fix breakages (including anything they reported as needing a shared-code change: ${JSON.stringify(reports.flatMap(r => r.notDone))}), and commit in a few logical commits.`, { label: 'integrate', phase: 'Games', model: 'sonnet', schema: REPORT }), 'integrate')

v = await gate('games', `- Every A item in the audit is visibly fixed at both sizes (check each named game).
- No "You"/"Rival" wording in vs Friend matches.
- In-game score/prompt/hint use the shared style; nothing covered by the score bar or clipped; text at least 12px.
- The D games no longer look like placeholders and their art is original and code-drawn.
- All 103 entries have three steps that match the rules; spot-check at least 20.
- No change to rules, bots or physics in two-player-core (display text only).`, 4, `

The same class of problem keeps returning: opaque hint, clock and score pills sitting on flippers, goals, coral, loot or other pieces. Fix it at the root, not only for the games listed: make GameHint fade out a few seconds into each round (and not come back over live play), keeping persistent information out of the play area. Then check EVERY game at both sizes, a few seconds into a live match, by comparing each pill's rectangle with the game pieces and looking at the images, and fix all remaining overlaps, including clocks and score pills.`)
if (!v.pass) return stop('games', v, reports)

phase('Thumbnails')
need(await agent(`${COMMON}
C9: write scripts/make-thumbnails.cjs that captures one seat's play area of each game (vs Friend, a moment after play starts, port 4370) and saves a small square WebP per slug under src/assets/thumbs (target under 8 KB each, under 900 KB total), then wire them into the home grid with lazy loading. No text or score bar in a thumbnail. Look at all of them in contact sheets and recapture any blank or unrecognisable one. Test, confirm \`bun run games:cloudflare build two-player\` from the repo root succeeds, commit.`, { label: 'thumbnails', model: 'sonnet', schema: REPORT }), 'thumbnails')

phase('Verify')
const full = need(await agent(`${COMMON}
Run everything on the final tree: biome (bun run check), typecheck, both vitest suites, \`bun test scripts/games\` (PATH must include $HOME/flutter/bin), the two-player Cloudflare build, and the whole Playwright suite (\`bunx playwright test --workers=4\`, in the background; it takes a long time). Fix real failures caused by this branch and commit; never weaken an assertion just to pass. Save before/after contact sheets (compressed JPG, under 5 MB total) to ${W}/.agents/resources/2026-12-22/thumbfoolery-ui/ and commit them.`, { label: 'full-checks', model: 'sonnet', schema: REPORT }), 'full checks')

v = await gate('final', `- All checks above pass (rerun typecheck and unit tests; read the full-checks report: ${JSON.stringify(full)}).
- Home grid shows a recognisable thumbnail for all 103 games at both sizes.
- No regression against ${SHOTS}/before in any game.
- Diff holds no secrets, stray files or rule/bot changes.`)
if (!v.pass) return stop('final', v, [full])

phase('Ship')
const ship = need(await agent(`${COMMON}
The owner approved pushing to origin/main once green. \`git fetch\`, rebase onto origin/main (resolve only trivial conflicts; otherwise stop and report). Rerun typecheck and two-player tests, then \`git push origin HEAD:main\` (never force). Wait for the "Deploy Cloudflare games" run for that commit and check https://w3games-two-player.apis.workers.dev returns 200 with the new home grid. Report the commit sha and CI results as they are. Do not remove the worktree.`, { label: 'ship', model: 'sonnet', schema: REPORT }), 'ship')

return { pushed: true, ship, foundation, games: reports, full, notes: v.notes }
