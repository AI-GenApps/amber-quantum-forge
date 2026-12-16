import { expect, test } from "@playwright/test";
import {
  airHockey,
  cannonDuel,
  fourInARow,
  pairFlip,
  quickMath,
  rockPaperScissors,
  shapeSnap,
  snakesLadders,
  ticTacToe,
  tugOfWar,
} from "./batch-01/drivers";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 1 smoke: every game starts vs Friend and vs Bot on a 390x844 phone, takes scripted input
 * per seat until a result or 60 s, and leaves a clean console and no request to another origin.
 * Evidence runs set E2E_SHOT_DIR; each mode saves a mid-game frame and, when the match ended, the
 * result frame.
 */
test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

interface GameCase {
  id: number;
  slug: string;
  name: string;
  drive: Drive;
}

const GAMES: readonly GameCase[] = [
  { id: 33, slug: "tic-tac-toe", name: "Tic Tac Toe", drive: ticTacToe },
  { id: 103, slug: "four-in-a-row", name: "Four in a Row", drive: fourInARow },
  { id: 67, slug: "snakes-ladders", name: "Snakes & Ladders", drive: snakesLadders },
  { id: 35, slug: "pair-flip", name: "Pair Flip", drive: pairFlip },
  { id: 31, slug: "tug-of-war", name: "Tug of War", drive: tugOfWar },
  { id: 37, slug: "rock-paper-scissors", name: "Rock Paper Scissors", drive: rockPaperScissors },
  { id: 4, slug: "shape-snap", name: "Shape Snap", drive: shapeSnap },
  { id: 56, slug: "quick-math", name: "Quick Math", drive: quickMath },
  { id: 73, slug: "air-hockey", name: "Air Hockey", drive: airHockey },
  { id: 25, slug: "cannon-duel", name: "Cliff Cannons", drive: cannonDuel },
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

      const result = await play(page, game.drive, mode, `${gameId}-${mode}`);
      expect(result.inputs, `${gameId} ${mode}: scripted inputs accepted`).toBeGreaterThanOrEqual(
        3,
      );
      // The match is still on screen, or finished: either way the page is alive and in a known phase.
      expect(["playing", "countdown", "round-end", "match-end"]).toContain(
        (await readMatch(page)).phase,
      );
      watch.assertClean();
      watch.stop();
    });
  }
}
