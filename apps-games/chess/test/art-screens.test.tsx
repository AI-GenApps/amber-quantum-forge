import { afterEach, describe, expect, it, vi } from "vitest";

const overrides = vi.hoisted(() => ({ files: new Map<string, string>() }));

vi.mock("../src/art/slots", async (importOriginal) => {
  const original = await importOriginal<typeof import("../src/art/slots")>();
  return {
    ...original,
    resolveSlot: (id: Parameters<typeof original.resolveSlot>[0]) =>
      original.resolveSlot(id, overrides.files),
  };
});

import { SLOT_IDS } from "../src/art/slots";
import { ResultSheet } from "../src/game/ResultSheet";
import type { FinishedView } from "../src/game/view-types";
import {
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  mountWithEnv,
  type RouteSpec,
  removeAnimate,
} from "./helpers/env";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
  overrides.files = new Map();
});

const open = async (route: RouteSpec): Promise<HTMLElement> => {
  const test = await createTestEnv({ route });
  mounted = await mountApp(test.env);
  await flush(6);
  return mounted.container;
};

const deliverAll = (): void => {
  overrides.files = new Map(SLOT_IDS.map((id) => [`${id}.webp`, `/art/${id}.webp`]));
};

const SCREENS: readonly {
  readonly name: string;
  readonly route: RouteSpec;
  readonly slot: string;
}[] = [
  { name: "settings", route: { name: "settings" }, slot: "backdrop-studio" },
  {
    name: "settingsSection",
    route: { name: "settingsSection", params: { section: "appearance" } },
    slot: "backdrop-studio",
  },
  { name: "stats", route: { name: "stats" }, slot: "backdrop-studio" },
  { name: "setup", route: { name: "setup", params: { mode: "ai" } }, slot: "backdrop-parlor" },
  { name: "chapters", route: { name: "chapters" }, slot: "backdrop-library" },
  { name: "daily", route: { name: "daily" }, slot: "backdrop-tournament" },
];

describe("screens render with and without delivered art", () => {
  it("shows Shatranj key art in the hero without a full-screen duplicate", async () => {
    const root = await open({ name: "home" });
    const hero = root.querySelector<HTMLElement>(".ch-home-art");
    expect(root.querySelector(".ch-backdrop")).toBeNull();
    expect(hero?.dataset.homeTheme).toBe("shatranj");
    expect(hero?.dataset.artKind).toBe("painted");
    expect(hero?.querySelector('[data-art="key-art"]')).not.toBeNull();
    expect(root.querySelector(".ch-home-edition")?.textContent).toBe("Shatranj Royale");
  });

  it("uses delivered key art inside the hero", async () => {
    deliverAll();
    const root = await open({ name: "home" });
    expect(root.querySelector(".ch-home-art img")?.getAttribute("src")).toBe("/art/key-art.webp");
    expect(root.querySelector(".ch-backdrop")).toBeNull();
  });

  it("renders the selected Paper board and edition name in the hero", async () => {
    const test = await createTestEnv({
      route: { name: "home" },
      save: (base) => ({
        ...base,
        settings: {
          ...base.settings,
          appTheme: "paper",
          boardTheme: "paper-edition",
          pieceSet: "paper-edition",
        },
      }),
    });
    mounted = await mountApp(test.env);
    await flush(6);
    const root = mounted.container;
    const hero = root.querySelector<HTMLElement>(".ch-home-art");
    expect(root.querySelector(".ch-backdrop")).toBeNull();
    expect(hero?.dataset.homeTheme).toBe("paper");
    expect(hero?.dataset.artKind).toBe("board");
    expect(hero?.querySelector("[data-home-board]")).not.toBeNull();
    expect(root.querySelector(".ch-home-edition")?.textContent).toBe("Paper Edition");
  });

  for (const screen of SCREENS) {
    it(`${screen.name} falls back to code-drawn art when no file exists`, async () => {
      const root = await open(screen.route);
      const backdrop = root.querySelector(`[data-backdrop-slot="${screen.slot}"]`);
      expect(backdrop).not.toBeNull();
      expect(backdrop?.querySelector(`[data-art="${screen.slot}"]`)).not.toBeNull();
      expect(backdrop?.querySelector("img")).toBeNull();
    });

    it(`${screen.name} uses the delivered backdrop file`, async () => {
      deliverAll();
      const root = await open(screen.route);
      const img = root.querySelector(`[data-backdrop-slot="${screen.slot}"] img`);
      expect(img?.getAttribute("src")).toBe(`/art/${screen.slot}.webp`);
    });
  }

  it("shows the five personas with their own portrait file", async () => {
    deliverAll();
    const root = await open({ name: "setup", params: { mode: "ai" } });
    const sources = Array.from(root.querySelectorAll("[data-persona] img")).map((node) =>
      node.getAttribute("src"),
    );
    expect(sources).toEqual([
      "/art/portrait-novice.webp",
      "/art/portrait-club.webp",
      "/art/portrait-tactician.webp",
      "/art/portrait-candidate.webp",
      "/art/portrait-master.webp",
    ]);
  });

  it("shows the daily medallion file on the Daily screen", async () => {
    deliverAll();
    const root = await open({ name: "daily" });
    expect(root.querySelector("img[src='/art/daily-medallion.webp']")).not.toBeNull();
  });

  it("puts the chosen opponent portrait in the game header and falls back without files", async () => {
    const withoutFiles = await open({
      name: "game",
      params: { mode: "ai", opponent: "ravi", side: "white", resume: false },
    });
    const fallback = withoutFiles.querySelector('[data-game-portrait="ravi"]');
    expect(fallback?.querySelector('[data-art="portrait-tactician"]')).not.toBeNull();
    mounted?.unmount();
    mounted = null;
    document.body.replaceChildren();
    deliverAll();
    const withFiles = await open({
      name: "game",
      params: { mode: "ai", opponent: "ravi", side: "white", resume: false },
    });
    expect(withFiles.querySelector('[data-game-portrait="ravi"] img')?.getAttribute("src")).toBe(
      "/art/portrait-tactician.webp",
    );
  });

  it("omits the header portrait in pass-and-play", async () => {
    const root = await open({
      name: "game",
      params: { mode: "pass", opponent: null, side: "white", resume: false },
    });
    expect(root.querySelector("[data-game-portrait]")).toBeNull();
  });

  it("puts the opponent portrait on the result sheet and falls back without files", async () => {
    const finished: FinishedView = {
      token: "1-0",
      reason: "checkmate",
      moves: 21,
      rated: false,
      rating: null,
      ratingDelta: null,
      timeControl: null,
    };
    const show = async (): Promise<ParentNode> => {
      const test = await createTestEnv({});
      mounted = await mountWithEnv(
        test.env,
        <ResultSheet
          open
          finished={finished}
          vsAi
          humanWhite
          opponent="odette"
          onRematch={() => undefined}
          onNew={() => undefined}
          onShare={() => undefined}
          onHome={() => undefined}
          onClose={() => undefined}
        />,
      );
      await flush(4);
      return document.body;
    };
    const plain = await show();
    expect(
      plain.querySelector('[data-result-portrait="odette"] [data-art="portrait-club"]'),
    ).not.toBeNull();
    mounted?.unmount();
    mounted = null;
    document.body.replaceChildren();
    deliverAll();
    const art = await show();
    expect(art.querySelector('[data-result-portrait="odette"] img')?.getAttribute("src")).toBe(
      "/art/portrait-club.webp",
    );
  });
});
