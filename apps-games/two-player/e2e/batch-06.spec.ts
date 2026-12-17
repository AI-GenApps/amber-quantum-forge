import { expect, test } from "@playwright/test";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import { trackProgress } from "./batch-03/progress";
import { bullseyeBow, snowFight, spotKicks } from "./batch-06/aims";
import { bowRush, castleSmash, trackRacers } from "./batch-06/holds";
import { PROBES } from "./batch-06/probes";
import { beatMatch, flipRunner, knifeToss, quickShot } from "./batch-06/timing";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 6 smoke: the ten reaction, physics and aim games start vs Friend and vs Bot on a 390x844 phone, take
 * scripted touch per seat until a result or 60 s, and leave a clean console and no request to
 * another origin. Each run must also show that the input was taken: the match's data attributes
 * change (at least 3 different states) and the seats' own figure (distance, points, goals, throws)
 * rises above zero. The first seat plays to the game; the second seat of a friend match plays
 * loosely on purpose so the losing paths run. Evidence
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
  { id: 17, slug: "track-racers", name: "Track Racers", drive: trackRacers },
  { id: 30, slug: "knife-toss", name: "Knife Toss", drive: knifeToss },
  { id: 50, slug: "bow-rush", name: "Bow Rush", drive: bowRush },
  { id: 78, slug: "castle-smash", name: "Castle Smash", drive: castleSmash },
  { id: 109, slug: "beat-match", name: "Beat Match", drive: beatMatch },
  { id: 21, slug: "flip-runner", name: "Flip Runner", drive: flipRunner },
  { id: 20, slug: "quick-shot", name: "Quick Shot", drive: quickShot },
  { id: 38, slug: "spot-kicks", name: "Spot Kicks", drive: spotKicks },
  { id: 3, slug: "snow-fight", name: "Snow Fight", drive: snowFight },
  { id: 18, slug: "bullseye-bow", name: "Bullseye Bow", drive: bullseyeBow },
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
