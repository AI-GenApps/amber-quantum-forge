import { expect, type Page } from "@playwright/test";
import { toSeed } from "@web-games/arcade-contract";
import {
  applyMove,
  type Direction,
  isOver,
  legalMoves,
  newGame,
  type State,
} from "@web-games/hex-hive-core";

/** The key for each direction (E NE, D SE, S S, A SW, Q NW, W N). */
export const KEYS: readonly string[] = ["e", "d", "s", "a", "q", "w"];

/** Screen angle in degrees of the middle of each sector, see `swipeDirection` in the core. */
const ANGLES: readonly number[] = [-30, 30, 90, 150, 210, 270];

type Pick = (legal: readonly Direction[], index: number) => Direction;

const first = (legal: readonly Direction[]): Direction => legal[0] as Direction;

/** Alternates two preference lists: loses a game in a few hundred moves, so a full game is quick. */
const weak: Pick = (legal, index) => {
  const order: readonly Direction[] = index % 2 ? [1, 4, 0, 2, 3, 5] : [4, 1, 0, 2, 3, 5];
  return order.find((d) => legal.includes(d)) ?? first(legal);
};

/** Rotates through the six directions: keeps the board full, reaches the Queen, ends in about a thousand moves. */
const cycle: Pick = (legal, index) => {
  for (let step = 0; step < 6; step += 1) {
    const direction = ((index + step) % 6) as Direction;
    if (legal.includes(direction)) return direction;
  }
  return first(legal);
};

/**
 * A deterministic player. It simulates the game with the real core from the same seed the page
 * uses, so it always knows the board the page must show, and it plays only through real input.
 */
export class Bot {
  private current: State;
  private count = 0;
  private readonly pick: Pick;

  constructor(seed: number, policy: "weak" | "cycle" = "weak") {
    this.current = newGame(toSeed(seed));
    this.pick = policy === "weak" ? weak : cycle;
  }

  get state(): State {
    return this.current;
  }
  get over(): boolean {
    return isOver(this.current);
  }
  get moves(): number {
    return this.count;
  }

  /** The direction to play next; throws when the game is over. */
  next(): Direction {
    return this.pick(legalMoves(this.current), this.count);
  }

  /** Records that `direction` was played on the page. */
  play(direction: Direction): void {
    this.current = applyMove(this.current, direction).state;
    this.count += 1;
  }

  /** Plays `direction` (or the bot's choice) on the model and returns what to send to the page. */
  step(direction: Direction = this.next()): Direction {
    this.play(direction);
    return direction;
  }
}

export type Input = (direction: Direction) => Promise<void>;

/** Keyboard input: Q W E A S D on the focused page. */
export const keyInput =
  (page: Page): Input =>
  async (direction) => {
    await page.keyboard.press(KEYS[direction] as string);
  };

/** Pointer input: a real press, drag and release across the board, like a finger or a mouse. */
export const swipeInput = (page: Page): Input => {
  let box: { x: number; y: number; width: number; height: number } | null = null;
  let uses = 0;
  return async (direction) => {
    // The board does not move while a game is played: measure now and then, not on every swipe.
    if (box === null || uses % 50 === 0) box = await page.getByTestId("board").boundingBox();
    uses += 1;
    if (!box) throw new Error("the board is not on screen");
    const radians = ((ANGLES[direction] as number) * Math.PI) / 180;
    const reach = Math.min(box.width, box.height) * 0.3;
    const dx = Math.cos(radians) * reach;
    const dy = Math.sin(radians) * reach;
    const sx = box.x + box.width / 2 - dx / 2;
    const sy = box.y + box.height / 2 - dy / 2;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx + dx, sy + dy, { steps: 3 });
    await page.mouse.up();
  };
};

export interface PlayOptions {
  /** Stops before the next move once this is true. */
  readonly until?: (bot: Bot) => boolean;
  /** Called while the Queen sheet is open (the win is the one moment a sheet interrupts play). */
  readonly onWin?: () => Promise<void>;
}

/**
 * Plays up to `count` moves (stops when the game is over or `until` holds); returns how many were
 * sent. The sheet that celebrates the Queen is dismissed with "Keep playing", as a player would.
 */
export const playMoves = async (
  page: Page,
  bot: Bot,
  send: Input,
  count: number,
  options: PlayOptions = {},
): Promise<number> => {
  let sent = 0;
  while (sent < count && !bot.over && !(options.until?.(bot) ?? false)) {
    const wasWon = bot.state.won;
    await send(bot.step());
    sent += 1;
    if (bot.state.won && !wasWon) {
      const sheet = page.getByRole("dialog", { name: "You made the Queen" });
      await expect(sheet).toBeVisible();
      await options.onWin?.();
      await sheet.getByRole("button", { name: "Keep playing" }).click();
      await expect(sheet).toBeHidden();
      await page.getByTestId("board").focus();
    }
  }
  return sent;
};
