import { expect, test } from "@playwright/test";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import { backgammon, cardChase } from "./batch-03/board";
import { animalQuiz, mysteryFaces } from "./batch-03/deduce";
import { diceSheet, shutTheBox } from "./batch-03/dice";
import { commonSymbol, toppingMemory, triMatch } from "./batch-03/fast";
import { trackProgress } from "./batch-03/progress";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 3 smoke: every cards, dice, deduction and reaction game starts vs Friend and vs Bot on a 390x844 phone, takes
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
  /** Deduction games: the seat roots whose `data-phase` must leave "pick" (the secret was chosen). */
  pickRoots?: readonly string[];
}

/** Fewest different states a played match must show: the start and two moves of the game. */
const MIN_STATES = 3;

const GAMES: readonly GameCase[] = [
  { id: 10, slug: "dice-sheet", name: "Dice Sheet", drive: diceSheet },
  { id: 89, slug: "dice-sheet-2", name: "Dice Sheet 2", drive: diceSheet },
  { id: 92, slug: "shut-the-box", name: "Shut the Box", drive: shutTheBox },
  { id: 26, slug: "backgammon", name: "Backgammon", drive: backgammon },
  { id: 1, slug: "card-chase", name: "Card Chase", drive: cardChase },
  {
    id: 2,
    slug: "mystery-faces",
    name: "Mystery Faces",
    drive: mysteryFaces,
    pickRoots: ["mf-p1", "mf-p2"],
  },
  {
    id: 97,
    slug: "animal-quiz",
    name: "Animal Quiz",
    drive: animalQuiz,
    pickRoots: ["aq-p1", "aq-p2"],
  },
  { id: 81, slug: "topping-memory", name: "Topping Memory", drive: toppingMemory },
  { id: 7, slug: "tri-match", name: "Tri-Match", drive: triMatch },
  { id: 13, slug: "common-symbol", name: "Common Symbol", drive: commonSymbol },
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

      const progress = trackProgress(page, game.pickRoots);
      const result = await play(page, progress.watch(game.drive), mode, `${gameId}-${mode}`);
      expect(result.inputs, `${gameId} ${mode}: scripted inputs accepted`).toBeGreaterThanOrEqual(
        3,
      );
      expect(
        progress.distinct(),
        `${gameId} ${mode}: the game state changed in response to the inputs`,
      ).toBeGreaterThanOrEqual(MIN_STATES);
      if (game.pickRoots) {
        const afterPick = [...progress.seen()].filter((phase) => phase !== "pick");
        expect(afterPick, `${gameId} ${mode}: a secret was picked and play moved on`).not.toEqual(
          [],
        );
      }
      const end = await readMatch(page);
      console.log(
        `RESULT ${gameId} ${mode}: states=${progress.distinct()} phases=${[...progress.seen()].join("/")} inputs=${result.inputs} passes=${result.passes} finished=${result.finished} phase=${end.phase} scores=${JSON.stringify(end.scores)}`,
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
