import { expect, test } from "@playwright/test";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import { trackProgress } from "./batch-03/progress";
import { push } from "./batch-09/steer";
import { carrom, flickSoccer, pool8 } from "./batch-10/aim";
import { PROBES_10 } from "./batch-10/probes";
import {
  bladeToss,
  carClash,
  circuitCars,
  hoopsDuel,
  hops,
  pinball,
  stickRun,
} from "./batch-10/real";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 10 smoke: the eleven aim-and-shoot and real-time physics games start vs Friend and vs Bot
 * on a 390x844 phone, take scripted touch per seat until a result or 60 s, and leave a clean
 * console and no request to another origin. Each run must also show that the input was taken: the
 * match's data attributes change (at least 3 different states) and the first seat's own piece (its
 * ball, striker, hand, flipper, player, wrestler, avatar or car) takes at least 3 different
 * readings. The first seat plays to the game; in a friend match the second seat plays the same
 * script, so a friend match may end early or run to the time limit. Pinball Duel and Car Clash run
 * once more with four touch points reported, to cover their two-thumbs-per-seat schemes (the
 * default phone here reports one, so they play with their fewer-fingers fallback). Evidence runs
 * set E2E_SHOT_DIR; each mode saves a mid-game frame and, when the match ended, the result.
 */
test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

interface GameCase {
  id: number;
  slug: string;
  name: string;
  /** A fresh driver for each run, so per-seat state does not leak between runs. */
  drive: () => Drive;
  /** Fewest different readings of the first seat's own piece. */
  minOwn?: number;
  /** Reports this many touch points, as a phone with enough fingers does. */
  touchPoints?: number;
}

/** Fewest inputs a match that runs to the time limit must have taken. */
const MIN_INPUTS = 3;

/** Fewest different states a played match must show: the start and two moves of the game. */
const MIN_STATES = 3;

const GAMES: readonly GameCase[] = [
  { id: 27, slug: "flick-soccer", name: "Flick Soccer", drive: flickSoccer },
  { id: 36, slug: "pool-8", name: "Pool 8", drive: pool8 },
  { id: 86, slug: "carrom", name: "Carrom", drive: carrom },
  { id: 106, slug: "pinball-duel", name: "Pinball Duel", drive: () => pinball(false) },
  {
    id: 108,
    slug: "mini-soccer",
    name: "Mini Soccer",
    drive: () =>
      stickRun(
        push(
          (s) => `[data-testid='sc-player-own-${s}']`,
          (s) => `[data-testid='sc-ball-${s}']`,
          false,
        ),
      ),
  },
  { id: 112, slug: "hoops-duel", name: "Hoops Duel", drive: () => stickRun(hoopsDuel, 8) },
  { id: 113, slug: "blade-toss", name: "Blade Toss", drive: () => bladeToss },
  {
    id: 62,
    slug: "rag-kick",
    name: "Rag Kick",
    drive: () => hops((n) => (n % 4 === 3 ? 0.78 : 0.25)),
  },
  { id: 66, slug: "flip-wrestle", name: "Flip Wrestle", drive: () => hops(() => 0.5) },
  { id: 98, slug: "car-clash", name: "Car Clash", drive: () => carClash },
  {
    id: 39,
    slug: "circuit-cars",
    name: "Circuit Cars",
    drive: () => stickRun(circuitCars, 30, 100),
  },
];

/** Pinball Duel and Car Clash again with four touch points reported: two thumbs per seat. */
const MULTI: readonly GameCase[] = [
  {
    id: 106,
    slug: "pinball-duel",
    name: "Pinball Duel (two thumbs)",
    drive: () => pinball(true),
    touchPoints: 4,
  },
  {
    id: 98,
    slug: "car-clash",
    name: "Car Clash (hold Drive)",
    drive: () => carClash,
    touchPoints: 4,
  },
];

const MODES: readonly PlayMode[] = ["friend", "bot"];

const cases: readonly { game: GameCase; mode: PlayMode }[] = [
  ...GAMES.flatMap((game) => MODES.map((mode) => ({ game, mode }))),
  ...MULTI.flatMap((game) => MODES.map((mode) => ({ game, mode }))),
];

for (const { game, mode } of cases) {
  test(`#${game.id} ${game.name} plays vs ${mode === "friend" ? "Friend" : "Bot"} without errors`, async ({
    page,
  }) => {
    test.setTimeout(PLAY_LIMIT_MS + 60_000);
    if (game.touchPoints) {
      const points = game.touchPoints;
      await page.addInitScript((count) => {
        Object.defineProperty(navigator, "maxTouchPoints", { get: () => count });
      }, points);
    }
    const watch = watchConsole(page);
    const gameId = `${game.id}-${game.slug}`;
    const tag = game.touchPoints ? `${gameId}-${game.touchPoints}-touch` : gameId;
    await openAndStart(page, gameId, mode === "bot" ? { mode, level: 2 } : { mode });
    await expect(page.getByTestId("match")).toHaveAttribute("data-mode", mode);
    await waitForPlaying(page);

    const probe = PROBES_10[game.id];
    if (!probe) throw new Error(`no piece probe for ${gameId}`);
    const readings = new Set<string>();
    const progress = trackProgress(page);
    const drive = progress.watch(game.drive());
    const sampled: Drive = async (ctx) => {
      const sent = await drive(ctx);
      readings.add(await probe(ctx.page).catch(() => ""));
      return sent;
    };
    const result = await play(page, sampled, mode, `${tag}-${mode}`);
    const last = await probe(page).catch(() => "");
    readings.add(last);
    readings.delete("");
    expect(result.inputs, `${tag} ${mode}: scripted inputs accepted`).toBeGreaterThanOrEqual(
      result.finished ? 1 : MIN_INPUTS,
    );
    expect(
      progress.distinct(),
      `${tag} ${mode}: the game state changed in response to the inputs`,
    ).toBeGreaterThanOrEqual(MIN_STATES);
    expect(
      readings.size,
      `${tag} ${mode}: the first seat's own piece moved (${[...readings].slice(0, 4).join(" ; ")})`,
    ).toBeGreaterThanOrEqual(game.minOwn ?? 3);
    const end = await readMatch(page);
    console.log(
      `RESULT ${tag} ${mode}: states=${progress.distinct()} own-readings=${readings.size} inputs=${result.inputs} passes=${result.passes} finished=${result.finished} phase=${end.phase} scores=${JSON.stringify(end.scores)} last-own=${last}`,
    );
    // The match is still on screen, or finished: either way the page is alive and in a known phase.
    expect(["playing", "countdown", "round-end", "match-end"]).toContain(end.phase);
    watch.assertClean();
    watch.stop();
  });
}
