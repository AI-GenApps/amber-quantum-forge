import { createGame, parseFen, START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { HOWTO_PAGES } from "../src/app/routes";
import { DIAGRAMS } from "../src/howto/diagrams";
import { strings, t } from "../src/strings";
import { pieceCount } from "./helpers/board";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
} from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const screenName = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

const pageOf = (root: ParentNode): string | null =>
  root.querySelector("[data-howto-page]")?.getAttribute("data-howto-page") ?? null;

const open = async (route: RouteSpec) => {
  const test = await createTestEnv({
    route,
    save: (base) => ({ ...base, onboardingDone: true }),
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const countPieces = (fen: string): number =>
  (fen.split(" ")[0] ?? "").replace(/[^a-zA-Z]/g, "").length;

describe("how to play diagrams", () => {
  it("has exactly six pages with a diagram each", () => {
    expect(HOWTO_PAGES).toHaveLength(6);
    expect(Object.keys(DIAGRAMS).sort()).toEqual([...HOWTO_PAGES].sort());
  });

  for (const page of HOWTO_PAGES) {
    it(`draws a legal position for ${page}`, () => {
      const spec = DIAGRAMS[page];
      const parsed = parseFen(spec.fen);
      expect(parsed.ok).toBe(true);
      const game = createGame(spec.fen);
      const status = game.status().kind;
      if (page === "ending") expect(status).toBe("checkmate");
      else expect(["playing", "check"]).toContain(status);
      if (spec.arrow !== null) {
        const { from, to } = spec.arrow;
        const known =
          game.legalMoves().some((move) => move.from === from && move.to === to) ||
          page === "special";
        expect(known).toBe(true);
      }
    });
  }

  it("uses the start position for the board page", () => {
    expect(DIAGRAMS.board.fen).toBe(START_FEN);
  });
});

describe("how to play screen", () => {
  for (const page of HOWTO_PAGES) {
    it(`renders ${page} with copy from the string table and its diagram`, async () => {
      const { root } = await open({ name: "howto", params: { page } });
      expect(pageOf(root)).toBe(page);
      expect(root.querySelector("h2")?.textContent).toBe(t(`howto.${page}.title`));
      expect(root.textContent).toContain(t(`howto.${page}.body`));
      expect(root.querySelector("[data-howto-caption]")?.textContent).toBe(
        t(`howto.${page}.caption`),
      );
      expect(strings.has(`howto.${page}.caption`)).toBe(true);
      expect(root.querySelector('[data-diagram="true"] [data-board="true"]')).not.toBeNull();
      expect(pieceCount(root)).toBe(countPieces(DIAGRAMS[page].fen));
    });
  }

  it("is reachable from Home and reaches every page by tab and by next", async () => {
    const { root } = await open({ name: "home" });
    await click(byText(root, "button", "How to play"));
    expect(screenName(root)).toBe("howto");
    expect(pageOf(root)).toBe("board");
    for (const page of HOWTO_PAGES) {
      await click(root.querySelector(`[data-howto-tab="${page}"]`));
      expect(pageOf(root)).toBe(page);
      expect(root.querySelector(`[data-howto-tab="${page}"]`)?.getAttribute("aria-current")).toBe(
        "page",
      );
    }
    await click(root.querySelector('[data-howto-tab="board"]'));
    for (const page of HOWTO_PAGES.slice(1)) {
      await click(byText(root, "button", "Next"));
      expect(pageOf(root)).toBe(page);
    }
    for (const page of [...HOWTO_PAGES].reverse().slice(1)) {
      await click(byText(root, "button", "Previous"));
      expect(pageOf(root)).toBe(page);
    }
  });

  it("is reachable from the pause sheet", async () => {
    const game = gameFrom(START_FEN);
    const { root } = await (async () => {
      const test = await createTestEnv({
        save: withGame(game),
        route: resumeRoute(game),
      });
      mounted = await mountApp(test.env);
      return { root: mounted.container };
    })();
    await click(root.querySelector('button[aria-label="Menu"]'));
    await click(byText(document, ".wg-sheet button", "How to play"));
    expect(screenName(root)).toBe("howto");
    expect(pageOf(root)).toBe("board");
    for (const page of HOWTO_PAGES) {
      await click(root.querySelector(`[data-howto-tab="${page}"]`));
      expect(pageOf(root)).toBe(page);
    }
  });

  it("keeps the diagrams inert", async () => {
    const { root } = await open({ name: "howto", params: { page: "daily" } });
    const before = pieceCount(root);
    const cell = root.querySelector('[data-square="a1"]');
    expect(cell).not.toBeNull();
    await click(cell);
    expect(pieceCount(root)).toBe(before);
    expect(root.querySelector("[data-legal-dot]")).toBeNull();
  });
});
