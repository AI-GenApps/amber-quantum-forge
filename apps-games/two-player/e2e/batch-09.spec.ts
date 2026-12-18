import { expect, test } from "@playwright/test";
import { type Drive, PLAY_LIMIT_MS, play } from "./batch-01/play";
import { trackProgress } from "./batch-03/progress";
import { brickRally, flowHoops, frogFlies, stack, tableTennis } from "./batch-09/drivers";
import { PROBES_09 } from "./batch-09/probes";
import { chase, push, ram, stick, tankTwoSticks, withDash } from "./batch-09/steer";
import {
  openAndStart,
  type PlayMode,
  readMatch,
  VIEWPORT,
  waitForPlaying,
  watchConsole,
} from "./helpers/index";

/**
 * Batch 9 smoke: the eleven real-time physics games start vs Friend and vs Bot on a 390x844 phone,
 * take scripted touch per seat until a result or 60 s, and leave a clean console and no request to
 * another origin. Each run must also show that the input was taken: the match's data attributes
 * change (at least 3 different states) and the first seat's own piece (its tank, runner, frog,
 * beetle, ball, paddle, racket, cart, swimmer or stack) takes at least 3 different readings. The
 * first seat plays to the game; in a friend match the second seat plays blind where two skilled
 * seats would trade points for ever. Tank Duel runs once more with four touch points reported, to
 * cover its two-stick scheme (the default phone here reports one, so it plays one-stick). Evidence
 * runs set E2E_SHOT_DIR; each mode saves a mid-game frame and, when the match ended, the result.
 */
test.use({ viewport: VIEWPORT, hasTouch: true, isMobile: true });

interface GameCase {
  id: number;
  slug: string;
  name: string;
  drive: Drive;
  /** Fewest different readings of the first seat's own piece. */
  minOwn?: number;
  /** Reports this many touch points, as a phone with enough fingers does. */
  touchPoints?: number;
}

/** Fewest inputs a match that runs to the time limit must have taken. */
const MIN_INPUTS = 3;

/** Fewest different states a played match must show: the start and two moves of the game. */
const MIN_STATES = 3;

const tankOwn = (seat: string) => `[data-testid='tank-own-${seat}']`;
const tankRival = (seat: string) => `[data-testid='tank-rival-${seat}']`;

const GAMES: readonly GameCase[] = [
  { id: 19, slug: "critter-stack", name: "Critter Stack", drive: stack, minOwn: 3 },
  {
    id: 40,
    slug: "tank-duel",
    name: "Tank Duel",
    drive: stick(ram(tankOwn, tankRival)),
  },
  { id: 48, slug: "cop-and-robber", name: "Cop and Robber", drive: stick(chase) },
  { id: 51, slug: "frog-flies", name: "Frog Flies", drive: frogFlies },
  {
    id: 52,
    slug: "beetle-ball",
    name: "Beetle Ball",
    drive: stick(
      push(
        (s) => `[data-testid='bb-beetle-me-${s}']`,
        (s) => `[data-testid='bb-ball-${s}']`,
        true,
      ),
    ),
  },
  { id: 85, slug: "flow-hoops", name: "Flow Hoops", drive: flowHoops },
  { id: 99, slug: "wobble-stack", name: "Wobble Stack", drive: stack, minOwn: 3 },
  { id: 101, slug: "brick-rally", name: "Brick Rally", drive: brickRally },
  { id: 102, slug: "table-tennis", name: "Table Tennis", drive: tableTennis },
  {
    id: 104,
    slug: "bumper-arena",
    name: "Bumper Arena",
    drive: stick(
      ram(
        (s) => `[data-testid='bumper-cart-own-${s}']`,
        (s) => `[data-testid='bumper-cart-rival-${s}']`,
      ),
    ),
  },
  {
    id: 111,
    slug: "beach-ball",
    name: "Otter Splash",
    drive: withDash(
      stick(
        push(
          (s) => `[data-testid='bb-swimmer-own-${s}']`,
          (s) => `[data-testid='bb-ball-${s}']`,
          false,
        ),
      ),
    ),
  },
];

/** Tank Duel again with four touch points reported: the two-stick scheme (move and aim thumbs). */
const TWO_STICKS: GameCase = {
  id: 40,
  slug: "tank-duel",
  name: "Tank Duel (two sticks)",
  drive: tankTwoSticks(tankRival, tankOwn),
  touchPoints: 4,
};

const MODES: readonly PlayMode[] = ["friend", "bot"];

const cases: readonly { game: GameCase; mode: PlayMode }[] = [
  ...GAMES.flatMap((game) => MODES.map((mode) => ({ game, mode }))),
  ...MODES.map((mode) => ({ game: TWO_STICKS, mode })),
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
    const tag = game.touchPoints ? `${gameId}-two-sticks` : gameId;
    await openAndStart(page, gameId, mode === "bot" ? { mode, level: 2 } : { mode });
    await expect(page.getByTestId("match")).toHaveAttribute("data-mode", mode);
    await waitForPlaying(page);

    const probe = PROBES_09[game.id];
    if (!probe) throw new Error(`no piece probe for ${gameId}`);
    const readings = new Set<string>();
    const progress = trackProgress(page);
    const drive = progress.watch(game.drive);
    const sampled: Drive = async (ctx) => {
      const sent = await drive(ctx);
      readings.add(await probe(ctx.page).catch(() => ""));
      return sent;
    };
    const result = await play(page, sampled, mode, `${tag}-${mode}`);
    readings.add(await probe(page).catch(() => ""));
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
      `RESULT ${tag} ${mode}: states=${progress.distinct()} own-readings=${readings.size} inputs=${result.inputs} passes=${result.passes} finished=${result.finished} phase=${end.phase} scores=${JSON.stringify(end.scores)}`,
    );
    // The match is still on screen, or finished: either way the page is alive and in a known phase.
    expect(["playing", "countdown", "round-end", "match-end"]).toContain(end.phase);
    watch.assertClean();
    watch.stop();
  });
}
