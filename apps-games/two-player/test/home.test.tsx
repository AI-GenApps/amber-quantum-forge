import { afterEach, describe, expect, it } from "vitest";
import { GAME_TITLE } from "../../two-player-shared/src/brand";
import { ARCHETYPES, CATALOG } from "../../two-player-shared/src/catalog";
import { byPopularity, deviceCountry } from "../../two-player-shared/src/catalog/popular";
import { ROW_LIMIT } from "../../two-player-shared/src/shell/Home";
import { dailyPick } from "../../two-player-shared/src/shell/picks";
import { SANDBOX_ENTRIES } from "../../two-player-shared/src/shell/sandbox";
import { click, game, type Harness, mountApp, settle } from "./helpers";

const sample = [
  game(33, "GT", { name: "Tic Tac Toe", blurb: "Three in a row." }),
  game(4, "RT", { name: "Shape Snap", blurb: "Tap the match.", minTouchPoints: 2 }),
];

const tab = (host: HTMLElement, label: string) =>
  [...host.querySelectorAll("[role='tab']")].find((t) => t.textContent === label);

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

describe("home screen", () => {
  it("boots to an empty home: header, archetype tabs and the empty catalog message", async () => {
    app = await mountApp();
    const { host } = app;
    expect(host.querySelector("[data-screen='home']")).not.toBeNull();
    expect(host.querySelector("[data-testid='brand']")?.textContent).toBe(GAME_TITLE);
    const tabs = [...host.querySelectorAll("[role='tab']")].map((t) => t.textContent);
    expect(tabs).toEqual(["All", "Grid", "Cards & dice", "Physics", "Reaction", "Aim", "Other"]);
    expect(host.querySelector("[aria-selected='true']")?.textContent).toBe("All");
    expect(host.querySelector("[data-testid='catalog-empty']")?.textContent).toContain("No games");
    expect(host.querySelector("[data-testid='catalog']")).toBeNull();
    expect(host.querySelector("[data-testid='sandbox']")).toBeNull();
  });

  it("lists games and narrows them by archetype tab", async () => {
    app = await mountApp({ games: sample });
    const { host } = app;
    expect(host.querySelectorAll("[data-game]")).toHaveLength(2);
    click(tab(host, "Reaction"));
    await settle();
    expect(
      [...host.querySelectorAll("[data-game]")].map((li) => li.getAttribute("data-game")),
    ).toEqual(["g4"]);
    click(tab(host, "Physics"));
    await settle();
    expect(host.querySelector("[data-testid='catalog-empty']")).not.toBeNull();
  });

  it("lists the real catalog and narrows it by each archetype tab", async () => {
    app = await mountApp({ games: CATALOG });
    const { host } = app;
    const listed = () =>
      [...host.querySelectorAll("[data-game]")].map((li) => li.getAttribute("data-game"));
    expect(listed()).toHaveLength(109);
    const expected: Record<string, string[]> = {
      Grid: [
        "wall-dash",
        "super-tic-tac-toe",
        "tic-tac-toe",
        "checkers",
        "bubble-nim",
        "mancala",
        "dot-bloom",
        "chess",
        "dots-and-boxes",
        "reversi",
        "fleet-hunt",
        "four-in-a-row",
        "gomoku",
      ],
      "Cards & dice": [
        "card-chase",
        "dice-sheet",
        "backgammon",
        "pair-flip",
        "snakes-ladders",
        "dice-sheet-2",
        "shut-the-box",
        "poker",
        "dominoes",
        "tint-twist",
        "truco",
        "rummy",
      ],
      Physics: [
        "critter-stack",
        "flip-runner",
        "court-hop",
        "spinner-bowl",
        "circuit-cars",
        "tank-duel",
        "shield-fleet",
        "crab-volley",
        "cop-and-robber",
        "frog-flies",
        "beetle-ball",
        "crown-chase",
        "fish-dash",
        "rag-kick",
        "cracking-ice",
        "cab-dash",
        "flip-wrestle",
        "air-hockey",
        "flow-hoops",
        "spike-grid",
        "car-clash",
        "wobble-stack",
        "brick-rally",
        "table-tennis",
        "bumper-arena",
        "pinball-duel",
        "star-catcher",
        "mini-soccer",
        "beach-ball",
        "hoops-duel",
        "blade-toss",
        "ice-waddle",
      ],
      Reaction: [
        "shape-snap",
        "tri-match",
        "common-symbol",
        "track-racers",
        "knife-toss",
        "tug-of-war",
        "palm-slap",
        "rock-paper-scissors",
        "sushi-snatch",
        "mole-pop",
        "gem-snatch",
        "bow-rush",
        "quick-math",
        "timber-tap",
        "hammer-strike",
        "block-hop",
        "wheelie",
        "gobble-gators",
        "sumo-tap",
        "splat-race",
        "reel-race",
        "castle-smash",
        "cheese-dash",
        "spike-flap",
        "hot-potato",
        "hoop-flap",
        "road-dodge",
        "stampede",
        "cash-grab",
        "beat-match",
        "fruit-slash",
      ],
      Other: ["mystery-faces", "topping-memory", "animal-quiz"],
      Aim: [
        "snow-fight",
        "putt-shot",
        "cup-toss",
        "bullseye-bow",
        "quick-shot",
        "dart-board",
        "cannon-duel",
        "flick-soccer",
        "pool-8",
        "spot-kicks",
        "bamboo-slice",
        "rocket-barrage",
        "bag-toss",
        "sling-puck",
        "mini-golf",
        "ten-pin-bowling",
        "carrom",
        "power-kick-golf",
      ],
    };
    for (const [label, slugs] of Object.entries(expected)) {
      click(tab(host, label));
      await settle();
      const inTab = CATALOG.filter((entry) => slugs.includes(entry.slug));
      expect(inTab, label).toHaveLength(slugs.length);
      expect(listed(), label).toEqual(
        byPopularity(inTab, deviceCountry()).map((entry) => entry.slug),
      );
    }
  });

  it("opens the pre-game card for a tapped game, and goes back", async () => {
    app = await mountApp({ games: sample });
    click(app.host.querySelector("[data-game='g33'] button.catalog__open"));
    await settle();
    expect(app.host.querySelector("[data-screen='pregame']")).not.toBeNull();
    expect(app.host.querySelector("[data-testid='pregame-title']")?.textContent).toBe(
      "Tic Tac Toe",
    );
    click(app.host.querySelector("[data-testid='pregame-back']"));
    await settle();
    expect(app.host.querySelector("[data-screen='home']")).not.toBeNull();
  });

  it("searches all games and preserves the chosen tab", async () => {
    app = await mountApp({ games: sample });
    const { host } = app;
    click(tab(host, "Reaction"));
    click(host.querySelector(".search-trigger"));
    const search = async (value: string) => {
      const input = host.querySelector<HTMLInputElement>("[data-testid='catalog-search']");
      if (!input) throw new Error("no search box");
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await settle();
    };
    await search("tictac");
    await expect
      .poll(() => host.querySelector(".search-game")?.textContent)
      .toContain("Tic Tac Toe");
    await search("unknown");
    expect(host.querySelector(".search-list")?.textContent).toContain("No games match “unknown”");
    click(host.querySelector(".search-bar button"));
    await settle();
    expect(
      [...host.querySelectorAll("[data-game]")].map((li) => li.getAttribute("data-game")),
    ).toEqual(["g4"]);
  });

  it("shows a placeholder on a card without a thumbnail", async () => {
    app = await mountApp({ games: sample });
    expect(app.host.querySelector("[data-game='g33'] .catalog__thumb")?.textContent).toBe("TT");
  });

  it("has a lazy thumbnail for every game in the catalog", async () => {
    app = await mountApp({ games: CATALOG });
    const images = app.host.querySelectorAll("[data-game] img.catalog__thumb[loading='lazy']");
    expect(images).toHaveLength(CATALOG.length);
  });

  it("shows today's pick and opens its card from Play", async () => {
    app = await mountApp({ games: CATALOG });
    const pick = dailyPick(CATALOG, new Date());
    const hero = app.host.querySelector("[data-testid='daily-pick']");
    expect(hero?.getAttribute("data-pick")).toBe(pick?.slug);
    click(app.host.querySelector("[data-testid='daily-play']"));
    await settle();
    expect(app.host.querySelector("[data-testid='pregame-title']")?.textContent).toBe(pick?.name);
  });

  it("has a row for each category, apart from the grid, and See all picks its chip", async () => {
    app = await mountApp({ games: CATALOG });
    const { host } = app;
    for (const { id } of ARCHETYPES) {
      const inCategory = CATALOG.filter((entry) => entry.archetype === id).length;
      expect(host.querySelectorAll(`[data-testid='row-${id}'] [data-row-game]`)).toHaveLength(
        Math.min(inCategory, ROW_LIMIT),
      );
    }
    expect(host.querySelectorAll("[data-game='chess']")).toHaveLength(1);
    click(host.querySelector("[data-testid='see-all-AS']"));
    await settle();
    expect(host.querySelector("[aria-selected='true']")?.textContent).toBe("Aim");
    expect(host.querySelectorAll("[data-testid='catalog'] [data-game]")).toHaveLength(
      CATALOG.filter((entry) => entry.archetype === "AS").length,
    );
  });

  it("keeps the chip and search when coming back from a card", async () => {
    app = await mountApp({ games: sample });
    click(tab(app.host, "Reaction"));
    await settle();
    click(app.host.querySelector("[data-game='g4'] button.catalog__open"));
    await settle();
    app.back();
    await settle();
    expect(app.host.querySelector("[aria-selected='true']")?.textContent).toBe("Reaction");
  });

  it("opens settings", async () => {
    app = await mountApp();
    click(app.host.querySelector("[data-testid='open-settings']"));
    await settle();
    expect(app.host.querySelector("[data-screen='settings']")).not.toBeNull();
  });

  it("lists the developer sandbox games apart from the catalog when given", async () => {
    app = await mountApp({ sandbox: SANDBOX_ENTRIES });
    expect(app.host.querySelectorAll("[data-testid='sandbox'] [data-game]")).toHaveLength(2);
    expect(app.host.querySelector("[data-testid='catalog-empty']")).not.toBeNull();
  });
});

describe("tournament scoreboard", () => {
  it("shows wins for Red and Blue on the pill and the Score tab, and resets them", async () => {
    app = await mountApp();
    await app.services.scoreboard.update(() => ({ p1: 3, p2: 1, draws: 1 }));
    await settle();
    const text = (id: string) => app?.host.querySelector(`[data-testid='${id}']`)?.textContent;
    expect(text("wins-p1")).toBe("3");
    expect(text("wins-p2")).toBe("1");
    click(app.host.querySelector("[data-testid='score-pill']"));
    await settle();
    expect(app.host.querySelector("[data-screen='score']")).not.toBeNull();
    expect(text("wins-p1")).toBe("3");
    expect(text("scoreboard")).toContain("5 played, 1 drawn");
    click(app.host.querySelector("[data-testid='scoreboard-reset']"));
    await settle();
    expect(text("wins-p1")).toBe("0");
    expect(app.host.querySelector("[data-testid='scoreboard-reset']")).toBeNull();
  });
});
