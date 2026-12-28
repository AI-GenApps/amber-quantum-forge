import { expect, test } from "@playwright/test";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import { trackProgress } from "./batch-03/progress";
import { PROBES_07 } from "./batch-07/probes";
import { putts } from "./batch-07/putts";
import { rocketBarrage } from "./batch-07/rocket";
import { slingPuck } from "./batch-07/sling";
import { bagToss, bambooSlice, bowling, cupToss, dartBoard } from "./batch-07/swipes";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 7 smoke: the ten aim-and-shoot games start vs Friend and vs Bot on a 390x844 phone, take
 * scripted touch per seat until a result or 60 s, and leave a clean console and no request to
 * another origin. Each run must also show that the input was taken: the match's data attributes
 * change (at least 3 different states) and the first seat's own figure (shots, throws, darts, canes)
 * rises above zero. The first seat plays to the game; the second seat of a friend match plays
 * short or blind on purpose so the losing paths run. Evidence runs set E2E_SHOT_DIR; each mode
 * saves a mid-game frame and, when the match ended, the result.
 */
test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

interface GameCase {
  id: number;
  slug: string;
  name: string;
  /** A fresh driver per run: drivers keep their own counters. */
  drive: () => Drive;
}

/** Fewest inputs a match that runs to the time limit must have taken. */
const MIN_INPUTS = 3;

/** Fewest different states a played match must show: the start and two moves of the game. */
const MIN_STATES = 3;

const GAMES: readonly GameCase[] = [
  { id: 8, slug: "putt-shot", name: "Putt Shot", drive: () => putts(8) },
  { id: 11, slug: "cup-toss", name: "Cup Toss", drive: cupToss },
  { id: 23, slug: "dart-board", name: "Dart Board", drive: dartBoard },
  { id: 44, slug: "bamboo-slice", name: "Bamboo Slice", drive: bambooSlice },
  { id: 68, slug: "sling-puck", name: "Glacier Flick", drive: slingPuck },
  { id: 75, slug: "mini-golf", name: "Mini Golf", drive: () => putts(75) },
  { id: 79, slug: "ten-pin-bowling", name: "Ten Pin Bowling", drive: bowling },
  { id: 100, slug: "power-kick-golf", name: "Power Kick Golf", drive: () => putts(100) },
  { id: 60, slug: "bag-toss", name: "Bag Toss", drive: bagToss },
  { id: 49, slug: "rocket-barrage", name: "Rocket Barrage", drive: rocketBarrage },
];

const MODES: readonly PlayMode[] = ["friend", "bot"];

for (const game of GAMES) {
  for (const mode of MODES) {
    test(`#${game.id} ${game.name} plays vs ${mode === "friend" ? "Friend" : "Bot"} without errors`, async ({
      page,
    }) => {
      test.setTimeout(PLAY_LIMIT_MS + 60_000);
      const watch = watchConsole(page);
      const gameId = `${game.id}-${game.slug}`;
      await openAndStart(page, gameId, mode === "bot" ? { mode, level: 2 } : { mode });
      await expect(page.getByTestId("match")).toHaveAttribute("data-mode", mode);
      await waitForPlaying(page);

      const probe = PROBES_07[game.id];
      if (!probe) throw new Error(`no figure probe for ${gameId}`);
      let best = 0;
      const progress = trackProgress(page);
      const drive = progress.watch(game.drive());
      const sampled: Drive = async (ctx) => {
        const sent = await drive(ctx);
        best = Math.max(best, await probe(ctx.page).catch(() => 0));
        return sent;
      };
      const result = await play(page, sampled, mode, `${gameId}-${mode}`);
      best = Math.max(best, await probe(page).catch(() => 0));
      // A match that a seat decides early (the bot wins the first two holes of Mini Golf) needs fewer.
      expect(result.inputs, `${gameId} ${mode}: scripted inputs accepted`).toBeGreaterThanOrEqual(
        result.finished ? 1 : MIN_INPUTS,
      );
      expect(
        progress.distinct(),
        `${gameId} ${mode}: the game state changed in response to the inputs`,
      ).toBeGreaterThanOrEqual(MIN_STATES);
      expect(best, `${gameId} ${mode}: the seats' own figure rose above zero`).toBeGreaterThan(0);
      const end = await readMatch(page);
      console.log(
        `RESULT ${gameId} ${mode}: states=${progress.distinct()} best-score=${best} inputs=${result.inputs} passes=${result.passes} finished=${result.finished} phase=${end.phase} scores=${JSON.stringify(end.scores)}`,
      );
      // The match is still on screen, or finished: either way the page is alive and in a known phase.
      expect(["playing", "countdown", "round-end", "match-end"]).toContain(end.phase);
      watch.assertClean();
      watch.stop();
    });
  }
}
