import { expect, test } from "@playwright/test";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import { trackProgress } from "./batch-03/progress";
import { cashGrab, splatRace } from "./batch-04/drags";
import { gobbleGators, molePop, sushiSnatch } from "./batch-04/fields";
import { fruitSlash, gemSnatch, hotPotato, palmSlap, sumoTap } from "./batch-04/pads";
import { PROBES } from "./batch-04/probes";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 4 smoke: the ten reaction and tap games start vs Friend and vs Bot on a 390x844 phone,
 * take scripted touch per seat until a result or 60 s, and leave a clean console and no request to
 * another origin. Each run must also show that the input was taken: the match's data attributes
 * change (at least 3 different states) and the seats' own score readout rises above zero. Evidence
 * runs set E2E_SHOT_DIR; each mode saves a mid-game frame and, when the match ended, the result.
 */
test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

interface GameCase {
  id: number;
  slug: string;
  name: string;
  /** A fresh driver per run: drivers keep their own counters. */
  drive: () => Drive;
}

/** Fewest different states a played match must show: the start and two moves of the game. */
const MIN_STATES = 3;

const GAMES: readonly GameCase[] = [
  { id: 34, slug: "palm-slap", name: "Palm Slap", drive: palmSlap },
  { id: 42, slug: "sushi-snatch", name: "Sushi Snatch", drive: sushiSnatch },
  { id: 43, slug: "mole-pop", name: "Mole Pop", drive: molePop },
  { id: 47, slug: "gem-snatch", name: "Gem Snatch", drive: gemSnatch },
  { id: 70, slug: "gobble-gators", name: "Gobble Gators", drive: gobbleGators },
  { id: 72, slug: "sumo-tap", name: "Sumo Tap", drive: sumoTap },
  { id: 76, slug: "splat-race", name: "Splat Race", drive: splatRace },
  { id: 83, slug: "hot-potato", name: "Hot Potato", drive: hotPotato },
  { id: 105, slug: "cash-grab", name: "Cash Grab", drive: cashGrab },
  { id: 110, slug: "fruit-slash", name: "Fruit Slash", drive: fruitSlash },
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

      const probe = PROBES[game.id];
      if (!probe) throw new Error(`no score probe for ${gameId}`);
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
      expect(result.inputs, `${gameId} ${mode}: scripted inputs accepted`).toBeGreaterThanOrEqual(
        3,
      );
      expect(
        progress.distinct(),
        `${gameId} ${mode}: the game state changed in response to the inputs`,
      ).toBeGreaterThanOrEqual(MIN_STATES);
      expect(best, `${gameId} ${mode}: the scripted input scored`).toBeGreaterThan(0);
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
