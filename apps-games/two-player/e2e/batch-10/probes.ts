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

const both =
  (...probes: Probe[]): Probe =>
  async (page) =>
    (await Promise.all(probes.map((probe) => probe(page)))).join("/");

/**
 * The first seat's own piece per game: the ball of the two turn games that have no own piece to
 * move before a shot (27 and 36 read the ball and the flick or shot count), the striker and the
 * strike count in Carrom, the hand in Blade Toss, the flipper and ball in Pinball Duel, and the
 * position of the player, wrestler, car or avatar in the rest. A game that ignores every touch
 * stays on one value.
 */
export const PROBES_10: Readonly<Record<number, Probe>> = {
  27: both(
    attr("[data-testid='fs-p1'] [data-testid='ball']", "data-x", "data-y"),
    attr("[data-testid='fs-p1']", "data-flicks"),
  ),
  36: both(place("[data-testid='pool-ball-p1-0']"), attr("[data-testid='pool-p1']", "data-shots")),
  86: both(
    attr("[data-testid='carrom-p1'] [data-testid='striker']", "data-x", "data-y"),
    attr("[data-testid='strikes-p1']", "data-strikes"),
  ),
  106: both(
    attr("[data-testid='pd-flipper-own-left-p1']", "data-lift"),
    attr("[data-testid='pd-ball-p1']", "data-x", "data-y"),
  ),
  108: attr("[data-testid='sc-player-own-p1']", "data-x", "data-y"),
  112: attr("[data-testid='hd-player-own-p1']", "data-x", "data-y"),
  113: place("[data-testid='hand-own-p1']"),
  62: attr("[data-testid='rag-me-p1']", "data-x", "data-h"),
  66: attr("[data-testid='fw-fig-own-p1']", "data-x", "data-lean", "data-hop"),
  98: attr("[data-testid='cc-car-own-p1']", "data-x", "data-y", "data-angle"),
  39: attr("[data-testid='cars-me-p1']", "data-x", "data-y", "data-lap"),
};
