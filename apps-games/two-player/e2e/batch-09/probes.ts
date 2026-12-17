import type { Page } from "@playwright/test";
import { attrAt, centreOf } from "../batch-08/kit";

/** What the first seat's own piece looks like on the page: it must change while the seat plays. */
export type Probe = (page: Page) => Promise<string>;

const attr =
  (selector: string, ...names: string[]): Probe =>
  async (page) =>
    (await Promise.all(names.map((name) => attrAt(page, selector, name)))).join("|");

/** For pieces without data attributes: the whole-pixel screen position of the element. */
const place =
  (selector: string): Probe =>
  async (page) => {
    const at = await centreOf(page, selector);
    return at ? `${Math.round(at.x)},${Math.round(at.y)}` : "";
  };

/** The robber or cop of seat 1, whichever role the seat plays in this leg. */
const copAndRobber: Probe = async (page) => {
  const role = await attrAt(page, "[data-testid='cr-p1']", "data-role");
  return `${role}:${await attr(`[data-testid='cr-${role}-p1']`, "data-x", "data-y")(page)}`;
};

/** A stack seat's own state: whose turn it is, how many pieces stand, where the piece hovers. */
const stack: Probe = async (page) =>
  [
    await attr("[data-testid='stack-p1']", "data-turn", "data-active")(page),
    (await page
      .getByTestId("count-p1")
      .textContent()
      .catch(() => "")) ?? "",
    await attr("[data-seat='p1'] [data-testid='hover']", "data-x", "data-turns")(page),
  ].join("|");

/** The first seat's own piece per game (position, or the game state a stack shows). */
export const PROBES_09: Readonly<Record<number, Probe>> = {
  19: stack,
  40: attr("[data-testid='tank-own-p1']", "data-x", "data-y"),
  48: copAndRobber,
  51: attr("[data-testid='ff-frog-me-p1']", "data-x", "data-len"),
  52: attr("[data-testid='bb-beetle-me-p1']", "data-x", "data-y"),
  85: attr("[data-testid='fh-tank-p1-ball']", "data-x", "data-y"),
  99: stack,
  101: attr("[data-testid='rally-paddle-own-p1']", "data-x"),
  102: place("[data-testid='racket-own-p1']"),
  104: attr("[data-testid='bumper-cart-own-p1']", "data-x", "data-y"),
  111: attr("[data-testid='bb-swimmer-own-p1']", "data-x", "data-y"),
};
