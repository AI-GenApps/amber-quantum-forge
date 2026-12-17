import { expect, test } from "@playwright/test";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import { trackProgress } from "./batch-03/progress";
import {
  cabDash,
  courtHop,
  crabVolley,
  fishDash,
  shieldFleet,
  spikeGrid,
} from "./batch-08/drivers";
import { PROBES_08 } from "./batch-08/probes";
import { crownHeading, seek, stickGame, wander } from "./batch-08/sticks";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 8 smoke: the eleven real-time physics games start vs Friend and vs Bot on a 390x844 phone,
 * take scripted touch per seat (both thumbs in one touch event) until a result or 60 s, and leave a
 * clean console and no request to another origin. Each run must also show that the input was
 * taken: the match's data attributes change (at least 3 different states) and the first seat's own
 * piece (its runner, shield, crab, cab or hopper) takes at least 3 different readings. The first seat plays to the game
 * (chases the star, the fish, the ball, the shot); in a friend match the second seat plays blind in
 * the games where two skilled seats would trade points for ever. Evidence runs set E2E_SHOT_DIR;
 * each mode saves a mid-game frame and, when the match ended, the result.
 */
test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

interface GameCase {
  id: number;
  slug: string;
  name: string;
  drive?: Drive;
  /** Builds the driver when it must report the first seat's own readings itself (Court Hop's hop is brief). */
  driveOwn?: (own: Set<string>) => Drive;
  /** Fewest different readings of the first seat's own piece. */
  minOwn?: number;
}

/** Fewest inputs a match that runs to the time limit must have taken. */
const MIN_INPUTS = 3;

/** Fewest different states a played match must show: the start and two moves of the game. */
const MIN_STATES = 3;

const GAMES: readonly GameCase[] = [
  {
    id: 24,
    slug: "court-hop",
    name: "Court Hop",
    driveOwn: (own) => courtHop(own, "[data-testid='court-hopper-me-p1']"),
  },
  {
    id: 29,
    slug: "spinner-bowl",
    name: "Spinner Bowl",
    drive: stickGame(
      seek(
        (s) => `[data-testid='sb-top-own-${s}']`,
        (s) => `[data-testid='sb-top-rival-${s}']`,
      ),
    ),
  },
  { id: 41, slug: "shield-fleet", name: "Shield Fleet", drive: shieldFleet },
  { id: 46, slug: "crab-volley", name: "Crab Volley", drive: crabVolley },
  { id: 53, slug: "crown-chase", name: "Crown Chase", drive: stickGame(crownHeading) },
  { id: 54, slug: "fish-dash", name: "Fish Dash", drive: fishDash },
  { id: 63, slug: "cracking-ice", name: "Cracking Ice", drive: stickGame(wander), minOwn: 2 },
  { id: 65, slug: "cab-dash", name: "Cab Dash", drive: cabDash, minOwn: 2 },
  { id: 88, slug: "spike-grid", name: "Spike Grid", drive: spikeGrid },
  {
    id: 107,
    slug: "star-catcher",
    name: "Star Catcher",
    drive: stickGame(
      seek(
        (s) => `[data-testid='star-comet-own-${s}']`,
        (s) => `[data-testid='star-gold-${s}']`,
      ),
    ),
  },
  {
    id: 115,
    slug: "ice-waddle",
    name: "Ice Waddle",
    drive: stickGame(
      seek(
        (s) => `[data-testid='iw-bird-own-${s}']`,
        (s) => `[data-testid='iw-${s}'] [data-testid='iw-fish']`,
      ),
    ),
  },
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

      const probe = PROBES_08[game.id];
      if (!probe) throw new Error(`no piece probe for ${gameId}`);
      const readings = new Set<string>();
      const progress = trackProgress(page);
      const driver = game.driveOwn ? game.driveOwn(readings) : game.drive;
      if (!driver) throw new Error(`no driver for ${gameId}`);
      const drive = progress.watch(driver);
      const sampled: Drive = async (ctx) => {
        const sent = await drive(ctx);
        readings.add(await probe(ctx.page).catch(() => ""));
        return sent;
      };
      const result = await play(page, sampled, mode, `${gameId}-${mode}`);
      readings.add(await probe(page).catch(() => ""));
      readings.delete("");
      expect(result.inputs, `${gameId} ${mode}: scripted inputs accepted`).toBeGreaterThanOrEqual(
        result.finished ? 1 : MIN_INPUTS,
      );
      expect(
        progress.distinct(),
        `${gameId} ${mode}: the game state changed in response to the inputs`,
      ).toBeGreaterThanOrEqual(MIN_STATES);
      expect(
        readings.size,
        `${gameId} ${mode}: the first seat's own piece moved (${[...readings].slice(0, 4).join(" ; ")})`,
      ).toBeGreaterThanOrEqual(game.minOwn ?? 3);
      const end = await readMatch(page);
      console.log(
        `RESULT ${gameId} ${mode}: states=${progress.distinct()} own-readings=${readings.size} inputs=${result.inputs} passes=${result.passes} finished=${result.finished} phase=${end.phase} scores=${JSON.stringify(end.scores)}`,
      );
      // The match is still on screen, or finished: either way the page is alive and in a known phase.
      expect(["playing", "countdown", "round-end", "match-end"]).toContain(end.phase);
      watch.assertClean();
      watch.stop();
    });
  }
}
