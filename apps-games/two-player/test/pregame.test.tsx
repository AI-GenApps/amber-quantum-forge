import { afterEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "../../two-player-shared/src/i18n";
import { click, game, type Harness, mountApp, settle } from "./helpers";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const open = async (patch = {}) => {
  app = await mountApp({
    games: [game(33, "GT", { name: "Tic Tac Toe", rules: "Three in a row wins.", ...patch })],
  });
  click(app.host.querySelector("[data-game='g33'] button"));
  await settle();
  return app;
};

const pressed = (host: HTMLElement, id: string) =>
  host.querySelector(`[data-testid='${id}']`)?.getAttribute("aria-pressed");

describe("pre-game card", () => {
  it("shows the game's name and rules text", async () => {
    const { host } = await open();
    expect(host.querySelector("[data-testid='pregame-title']")?.textContent).toBe("Tic Tac Toe");
    expect(host.querySelector("[data-testid='pregame-rules']")?.textContent).toBe(
      "Three in a row wins.",
    );
  });

  it("shows the three steps in place of the rules when a game has them", async () => {
    const { host } = await open({ steps: ["Mark a square.", "Take turns.", "Line up three."] });
    const steps = [...host.querySelectorAll("[data-testid='pregame-rules'] li")].map(
      (li) => li.textContent,
    );
    expect(steps).toEqual(["Mark a square.", "Take turns.", "Line up three."]);
    expect(host.textContent).not.toContain("Three in a row wins.");
  });

  it("defaults to vs Friend and shows the three bot levels only for vs Bot", async () => {
    const { host } = await open();
    expect(pressed(host, "mode-friend")).toBe("true");
    expect(host.querySelector("[data-testid='levels']")).toBeNull();
    click(host.querySelector("[data-testid='mode-bot']"));
    await settle();
    expect(pressed(host, "mode-bot")).toBe("true");
    const levels = [...host.querySelectorAll("[data-testid='levels'] button")].map(
      (b) => b.textContent,
    );
    expect(levels).toEqual(["Easy", "Medium", "Hard"]);
    expect(pressed(host, "level-2")).toBe("true");
    click(host.querySelector("[data-testid='level-3']"));
    await settle();
    expect(pressed(host, "level-3")).toBe("true");
    expect(pressed(host, "level-2")).toBe("false");
  });

  it("disables vs Bot for a game without a bot", async () => {
    const { host } = await open({ hasBot: false });
    expect(host.querySelector<HTMLButtonElement>("[data-testid='mode-bot']")?.disabled).toBe(true);
  });

  it("starts the match with the chosen mode and level", async () => {
    const { host, services } = await open();
    click(host.querySelector("[data-testid='mode-bot']"));
    await settle();
    click(host.querySelector("[data-testid='level-3']"));
    await settle();
    click(host.querySelector("[data-testid='start']"));
    await settle();
    expect(services.router.current.name).toBe("play");
    expect(services.router.current.params).toMatchObject({ slug: "g33", mode: "bot", level: 3 });
  });

  it("starts a friend match without a bot level", async () => {
    const { host, services } = await open();
    click(host.querySelector("[data-testid='start']"));
    await settle();
    expect(services.router.current.params).toMatchObject({ mode: "friend", level: null });
  });

  it("mentions how many fingers a multi-touch game uses", async () => {
    const { host } = await open({ minTouchPoints: 2 });
    expect(host.textContent).toContain("Uses 2 fingers at once.");
  });

  it("explains a game that is not in the catalog", async () => {
    app = await mountApp();
    app.services.router.push("card", { slug: "ghost" });
    await settle();
    expect(app.host.querySelector("[data-testid='pregame-missing']")).not.toBeNull();
  });
});

describe("truco rules choice", () => {
  const card = async (slug: string) => {
    app = await mountApp({ games: [game(127, "CD", { slug, name: slug })] });
    click(app.host.querySelector(`[data-game='${slug}'] button`));
    await settle();
    return app;
  };

  it("appears only for Truco", async () => {
    const { host } = await card("tic-tac-toe");
    expect(host.querySelector("[data-testid='truco-rules']")).toBeNull();
  });

  it("starts Argentine and reaches the match", async () => {
    const { host, services } = await card("truco");
    expect(pressed(host, "rules-ar")).toBe("true");
    const push = vi.spyOn(services.router, "push");
    click(host.querySelector("[data-testid='rules-br']"));
    await settle();
    expect(pressed(host, "rules-br")).toBe("true");
    click(host.querySelector("[data-testid='start']"));
    await settle();
    expect(push).toHaveBeenCalledWith(
      "play",
      expect.objectContaining({ slug: "truco", options: { rules: "br" } }),
    );
  });

  it("starts Brazilian on a Portuguese phone", async () => {
    await setLanguage("pt-BR");
    try {
      const { host } = await card("truco");
      expect(pressed(host, "rules-br")).toBe("true");
      expect(host.querySelector("[data-testid='truco-rules']")?.textContent).toContain("Paulista");
    } finally {
      await setLanguage("en");
    }
  });
});
