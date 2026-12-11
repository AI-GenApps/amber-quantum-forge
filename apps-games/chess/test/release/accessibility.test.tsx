import { START_FEN } from "@web-games/chess-core";
import { assertNoPlatformFontFallback } from "@web-games/kit";
import { afterEach, describe, expect, it } from "vitest";
import { FONT_FAMILIES } from "../../src/theme/fonts";
import { gameCss, HIT_SELECTOR } from "../../src/theme/styles";
import { HIT_PX } from "../../src/theme/tokens";
import { click, createTestEnv, type Mounted, mountApp, removeAnimate } from "../helpers/env";
import { gameFrom, resumeRoute, withGame } from "../helpers/games";
import { accessibleName, describeEl, INTERACTIVE, PROFILES, seeded, sweep } from "./a11yKit";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

describe("accessibility sweep (every screen, three profiles)", () => {
  for (const profile of PROFILES) {
    it(`names every control, image, dialog and state in the ${profile} profile`, async () => {
      const problems: string[] = [];
      let checked = 0;
      await sweep(profile, (root, label) => {
        const board = root.querySelector('[role="grid"]');
        if (board !== null) {
          if (!board.getAttribute("aria-label")) problems.push(`${label}: board has no label`);
          if (document.querySelector("[aria-live]") === null) {
            problems.push(`${label}: no live region`);
          }
        }
        for (const el of root.querySelectorAll(INTERACTIVE)) {
          checked += 1;
          if (accessibleName(el) === "") problems.push(`${label}: no name ${describeEl(el)}`);
        }
        for (const el of root.querySelectorAll('[role="img"]')) {
          if (accessibleName(el) === "") problems.push(`${label}: unnamed image ${describeEl(el)}`);
        }
        for (const el of root.querySelectorAll("img")) {
          if (!el.hasAttribute("alt")) problems.push(`${label}: img without alt`);
        }
        for (const el of root.querySelectorAll('[role="switch"]')) {
          if (!el.hasAttribute("aria-checked")) problems.push(`${label}: switch without state`);
        }
        for (const el of root.querySelectorAll('[role="tab"]')) {
          if (!el.hasAttribute("aria-selected")) problems.push(`${label}: tab without state`);
        }
        for (const el of root.querySelectorAll("[tabindex]")) {
          const index = Number(el.getAttribute("tabindex"));
          if (index > 0) problems.push(`${label}: positive tabindex ${describeEl(el)}`);
        }
      });
      expect(checked).toBeGreaterThan(300);
      expect(problems).toEqual([]);
    }, 120000);
  }

  it("gives every screen a heading or a label", async () => {
    const problems: string[] = [];
    await sweep("default", (root, label) => {
      const screen = root.querySelector("[data-screen]");
      if (screen === null) problems.push(`${label}: no screen`);
      else if (
        screen.querySelector("h1, h2, [role='heading']") === null &&
        !screen.hasAttribute("aria-label")
      ) {
        problems.push(`${label}: no heading`);
      }
    });
    expect(problems).toEqual([]);
  }, 120000);

  it("covers every control with the 44 px CSS rule in every profile", async () => {
    expect(gameCss).toContain(
      `${HIT_SELECTOR} { min-height: var(--ch-hit); min-width: var(--ch-hit); }`,
    );
    expect(HIT_PX).toBeGreaterThanOrEqual(44);
    const problems: string[] = [];
    let checked = 0;
    for (const profile of PROFILES) {
      await sweep(profile, (root, label) => {
        for (const el of root.querySelectorAll(
          'button, a[href], [role="switch"], [role="tab"], [role="radio"], input, select',
        )) {
          if (el.closest("svg") !== null) continue;
          checked += 1;
          if (!el.matches(HIT_SELECTOR)) problems.push(`${label}: ${describeEl(el)}`);
        }
      });
    }
    expect(checked).toBeGreaterThan(300);
    expect([...new Set(problems)]).toEqual([]);
  }, 120000);

  it("renders no text outside Cinzel, Inter and JetBrains Mono, also in high contrast", async () => {
    for (const profile of ["default", "high-contrast"] as const) {
      await sweep(profile, (root, label) => {
        expect(
          () => assertNoPlatformFontFallback(root, { families: [...FONT_FAMILIES] }),
          label,
        ).not.toThrow();
      });
    }
  }, 120000);
});

describe("sheets", () => {
  it("names the dialog and every button of the game menu in every profile", async () => {
    for (const profile of PROFILES) {
      const game = gameFrom(START_FEN);
      const test = await createTestEnv({
        save: (base) => withGame(game)(seeded(profile)(base)),
        route: resumeRoute(game),
      });
      mounted = await mountApp(test.env);
      await click(mounted.container.querySelector('button[aria-label="Menu"]'));
      const dialog = document.querySelector('[role="dialog"]');
      expect(dialog, profile).not.toBeNull();
      expect(dialog?.getAttribute("aria-modal"), profile).toBe("true");
      expect(accessibleName(dialog as Element), profile).not.toBe("");
      const sheet = dialog;
      const items = Array.from(sheet?.querySelectorAll(INTERACTIVE) ?? []);
      expect(items.length).toBeGreaterThan(2);
      for (const item of items) {
        expect(accessibleName(item), item.outerHTML.slice(0, 120)).not.toBe("");
        expect(item.matches(HIT_SELECTOR), item.outerHTML.slice(0, 120)).toBe(true);
      }
      mounted.unmount();
      mounted = null;
      document.body.replaceChildren();
    }
  });
});
