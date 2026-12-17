import { expect, test } from "@playwright/test";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import {
  checkers,
  chess,
  dotBloom,
  dotsAndBoxes,
  mancala,
  reversi,
  superTicTacToe,
} from "./batch-02/drivers";
import { bubbleNim, fleetHunt, wallDash } from "./batch-02/drivers-more";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 2 smoke: every grid-turn game starts vs Friend and vs Bot on a 390x844 phone, takes
 * scripted input per seat until a result or 60 s, and leaves a clean console and no request to
 * another origin. Evidence runs set E2E_SHOT_DIR; each mode saves a mid-game frame and, when the
 * match ended, the result frame.
 */
test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

interface GameCase {
  id: number;
  slug: string;
  name: string;
  drive: Drive;
}

const GAMES: readonly GameCase[] = [
  { id: 9, slug: "super-tic-tac-toe", name: "Super Tic Tac Toe", drive: superTicTacToe },
  { id: 45, slug: "checkers", name: "Checkers", drive: checkers },
  { id: 90, slug: "reversi", name: "Reversi", drive: reversi },
  { id: 58, slug: "mancala", name: "Mancala", drive: mancala },
  { id: 84, slug: "dots-and-boxes", name: "Dots and Boxes", drive: dotsAndBoxes },
  { id: 55, slug: "bubble-nim", name: "Bubble Nim", drive: bubbleNim },
  { id: 64, slug: "dot-bloom", name: "Dot Bloom", drive: dotBloom },
  { id: 6, slug: "wall-dash", name: "Wall Dash", drive: wallDash },
  { id: 74, slug: "chess", name: "Chess", drive: chess },
  { id: 96, slug: "fleet-hunt", name: "Fleet Hunt", drive: fleetHunt },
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
      const end = await readMatch(page);
      console.log(
        `RESULT ${gameId} ${mode}: inputs=${result.inputs} passes=${result.passes} finished=${result.finished} phase=${end.phase} scores=${JSON.stringify(end.scores)}`,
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
