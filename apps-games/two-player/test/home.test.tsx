import { render } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import { GAME_TITLE } from "../src/brand";
import type { GameEntry } from "../src/catalog";
import { App } from "../src/shell/App";
import { Home } from "../src/shell/Home";

const sample: GameEntry[] = [
  {
    id: 33,
    slug: "tic-tac-toe",
    name: "Tic Tac Toe",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 1,
    blurb: "Three in a row.",
  },
  {
    id: 4,
    slug: "shape-snap",
    name: "Shape Snap",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 1,
    blurb: "Tap the match.",
  },
];

const mount = (node: preact.VNode): HTMLElement => {
  const host = document.createElement("div");
  document.body.append(host);
  render(node, host);
  return host;
};

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const click = (el: Element | null | undefined): void => {
  if (!el) throw new Error("element not found");
  (el as HTMLElement).click();
};

describe("home screen", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("boots to an empty home: header, archetype tabs and the empty catalog message", () => {
    const host = mount(<App />);
    expect(host.querySelector("[data-screen='home']")).not.toBeNull();
    expect(host.querySelector("[data-testid='brand']")?.textContent).toBe(GAME_TITLE);
    const tabs = [...host.querySelectorAll("[role='tab']")].map((tab) => tab.textContent);
    expect(tabs).toEqual(["All", "Grid", "Cards & dice", "Physics", "Reaction", "Aim", "Other"]);
    expect(host.querySelector("[aria-selected='true']")?.textContent).toBe("All");
    expect(host.querySelector("[data-testid='catalog-empty']")?.textContent).toContain("No games");
    expect(host.querySelector("[data-testid='catalog']")).toBeNull();
  });

  it("lists games and narrows them by archetype tab", async () => {
    const host = mount(<Home games={sample} />);
    expect(host.querySelectorAll("[data-game]")).toHaveLength(2);
    const tab = (label: string) =>
      [...host.querySelectorAll("[role='tab']")].find((t) => t.textContent === label);
    click(tab("Reaction"));
    await settle();
    expect(
      [...host.querySelectorAll("[data-game]")].map((li) => li.getAttribute("data-game")),
    ).toEqual(["shape-snap"]);
    click(tab("Physics"));
    await settle();
    expect(host.querySelector("[data-testid='catalog-empty']")).not.toBeNull();
  });
});
