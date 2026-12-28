import { createMemoryAdapter } from "@web-games/kit";
import { afterEach, describe, expect, it } from "vitest";
import { FAVOURITES_KEY, favouritesSchema } from "../../two-player-shared/src/shell/favourites";
import { click, game, type Harness, mountApp, settle } from "./helpers";

const games = [game(1, "RT"), game(2, "AS")];

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const press = async (selector: string): Promise<void> => {
  click(app?.host.querySelector(selector));
  await settle();
};
const listed = () =>
  [...(app?.host.querySelectorAll("[data-testid='favourites'] [data-game]") ?? [])].map((li) =>
    li.getAttribute("data-game"),
  );

describe("favourites", () => {
  it("starts empty, with a way back to the games", async () => {
    app = await mountApp({ games });
    await press("[data-testid='tab-favourites']");
    expect(app.host.querySelector("[data-testid='favourites-empty']")?.textContent).toContain(
      "No favourites yet",
    );
    await press("[data-testid='favourites-empty'] button");
    expect(app.host.querySelector("[data-screen='home']")).not.toBeNull();
  });

  it("saves a heart from a tile and restores it in a new session", async () => {
    const adapter = createMemoryAdapter();
    app = await mountApp({ games, adapter });
    await press("[data-testid='fav-g2']");
    expect(JSON.parse((await adapter.get(FAVOURITES_KEY)) ?? "{}").data).toEqual({
      slugs: ["g2"],
    });
    document.body.replaceChildren();
    app = await mountApp({ games, adapter });
    expect(app.host.querySelector("[data-testid='fav-g2']")?.getAttribute("aria-pressed")).toBe(
      "true",
    );
    await press("[data-testid='tab-favourites']");
    expect(listed()).toEqual(["g2"]);
    await press("[data-testid='fav-g2']");
    expect(listed()).toEqual([]);
    expect(app.host.querySelector("[data-testid='favourites-empty']")).not.toBeNull();
  });

  it("is toggled from the pre-game card", async () => {
    app = await mountApp({ games });
    await press("[data-game='g1'] button.catalog__open");
    await press("[data-testid='pregame-favourite']");
    expect(app.services.favourites.get().slugs).toEqual(["g1"]);
  });

  it("repairs bad saved data", () => {
    expect(favouritesSchema.parse({ slugs: ["a", 3, "a", null] })).toEqual({ slugs: ["a"] });
    expect(favouritesSchema.parse({ slugs: "a" })).toBeNull();
  });
});
