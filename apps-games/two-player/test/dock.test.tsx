import { afterEach, describe, expect, it } from "vitest";
import {
  DOCK_THRESHOLD,
  type DockScroll,
  dockScroll,
} from "../../two-player-shared/src/shell/dockScroll";
import { click, game, type Harness, mountApp, settle } from "./helpers";

const MAX = 2000;
const shown: DockScroll = { hidden: false, anchor: 0 };
const run = (from: DockScroll, ...tops: number[]): DockScroll =>
  tops.reduce((state, top) => dockScroll(state, top, MAX), from);

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

describe("dock hide on scroll", () => {
  it("hides going down and shows going up, past the threshold", () => {
    const down = run(shown, 40, 200);
    expect(down.hidden).toBe(true);
    expect(run(down, 200 - DOCK_THRESHOLD).hidden).toBe(true);
    expect(run(down, 200 - DOCK_THRESHOLD - 1).hidden).toBe(false);
  });

  it("does not flicker on small moves either way", () => {
    const at = { hidden: false, anchor: 300 };
    expect(run(at, 306, 301, 308, 303, 309).hidden).toBe(false);
    const away = { hidden: true, anchor: 300 };
    expect(run(away, 294, 299, 291, 297, 292).hidden).toBe(true);
  });

  it("counts slow travel in one direction", () => {
    expect(run(shown, 6, 9, 12, 15, 18).hidden).toBe(true);
  });

  it("always shows at the top", () => {
    expect(run({ hidden: true, anchor: 500 }, 0)).toEqual({ hidden: false, anchor: 0 });
  });

  it("ignores the rubber band past either end", () => {
    // Pulled below the top and released.
    expect(run(shown, -80, -20, 0).hidden).toBe(false);
    // Past the bottom and bouncing back to it: the bounce is not a scroll up.
    const bottom = run(shown, MAX);
    expect(run(bottom, MAX + 90, MAX + 30, MAX).hidden).toBe(true);
    // A screen too short to scroll never hides.
    expect(dockScroll(shown, 60, 0).hidden).toBe(false);
  });
});

const scroll = async (el: Element, top: number): Promise<void> => {
  Object.defineProperties(el, {
    scrollTop: { value: top, configurable: true, writable: true },
    scrollHeight: { value: 3000, configurable: true },
    clientHeight: { value: 800, configurable: true },
  });
  el.dispatchEvent(new Event("scroll"));
  await settle();
};

const hidden = (host: HTMLElement) =>
  host.querySelector("[data-testid='dock']")?.getAttribute("data-hidden");
const current = (host: HTMLElement) =>
  host.querySelector("[data-testid='dock'] [aria-current='page']")?.textContent;
const find = (host: HTMLElement, selector: string): Element => {
  const el = host.querySelector(selector);
  if (!el) throw new Error(`missing ${selector}`);
  return el;
};

describe("dock", () => {
  it("follows the screen's scrolling, not a row's", async () => {
    app = await mountApp({ games: [game(1, "RT")] });
    const { host } = app;
    await scroll(find(host, ".row__list"), 300);
    expect(hidden(host)).toBe("false");
    await scroll(find(host, ".wg-screen"), 300);
    expect(hidden(host)).toBe("true");
    await scroll(find(host, ".wg-screen"), 250);
    expect(hidden(host)).toBe("false");
  });

  it("shows again on keyboard focus and on a tab change", async () => {
    app = await mountApp({ games: [game(1, "RT")] });
    const { host } = app;
    await scroll(find(host, ".wg-screen"), 300);
    find(host, "[data-testid='tab-score']").dispatchEvent(
      new FocusEvent("focusin", { bubbles: true }),
    );
    await settle();
    expect(hidden(host)).toBe("false");
    await scroll(find(host, ".wg-screen"), 600);
    expect(hidden(host)).toBe("true");
    app.services.router.push("score");
    await settle();
    expect(hidden(host)).toBe("false");
  });

  it("switches tabs, with back returning to Games from any of them", async () => {
    app = await mountApp();
    const { host, services } = app;
    expect(current(host)).toBe("Games");
    for (const id of ["tab-favourites", "tab-score", "open-settings"]) {
      click(find(host, `[data-testid='${id}']`));
      await settle();
    }
    expect(current(host)).toBe("Settings");
    expect(services.router.stack).toHaveLength(2);
    expect(app.back()).toBe(true);
    await settle();
    expect(current(host)).toBe("Games");
    expect(app.back()).toBe(false);
  });

  it("is not on the pre-game card", async () => {
    app = await mountApp({ games: [game(1, "RT")] });
    click(find(app.host, "[data-testid='surprise']"));
    await settle();
    expect(app.host.querySelector("[data-screen='pregame']")).not.toBeNull();
    expect(app.host.querySelector("[data-testid='dock']")).toBeNull();
  });
});
