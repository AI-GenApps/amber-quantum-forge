import type { Page } from "@playwright/test";
import { attrAt } from "./kit";

/** What the first seat's own figure looks like on the page: it must change while the seat plays. */
export type Probe = (page: Page) => Promise<string>;

const attr =
  (selector: string, ...names: string[]): Probe =>
  async (page) =>
    (await Promise.all(names.map((name) => attrAt(page, selector, name)))).join("|");

/**
 * The first seat's own piece per game: the thing its thumb moves (position), or for Court Hop the
 * racket height and for Cab Dash the lane and air time. A game that ignores every touch stays on
 * one value.
 */
export const PROBES_08: Readonly<Record<number, Probe>> = {
  24: attr("[data-testid='court-hopper-me-p1']", "data-lift"),
  29: attr("[data-testid='sb-top-own-p1']", "data-x", "data-y"),
  41: attr("[data-testid='sf-shield-p1']", "data-x"),
  46: attr("[data-testid='cv-crab-p1']", "data-x", "data-y"),
  53: attr("[data-testid='crown-runner-me-p1']", "data-x", "data-y"),
  54: attr("[data-testid='fish-me-p1']", "data-x"),
  63: attr("[data-testid='ice-seal-me-p1']", "data-x", "data-y"),
  65: attr("[data-testid='cd-p1']", "data-lane", "data-air"),
  88: attr("[data-testid='spike-hopper-own-p1']", "data-col", "data-row"),
  107: attr("[data-testid='star-comet-own-p1']", "data-x", "data-y"),
  115: attr("[data-testid='iw-bird-own-p1']", "data-x", "data-y"),
};
