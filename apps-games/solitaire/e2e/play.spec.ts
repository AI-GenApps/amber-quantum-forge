import { expect, type Page, test } from "@playwright/test";
import {
  type GameOptions,
  klondikeOptions,
  newGame,
  spiderOptions,
  type VariantId,
} from "@web-games/solitaire-core";
import { certifiedSolution } from "@web-games/solitaire-core/certified";
import {
  advance,
  centreOf,
  drag,
  evidence,
  gripOf,
  movingCardId,
  seedProfile,
  targetSlot,
} from "./helpers";

interface Case {
  readonly name: string;
  readonly variant: VariantId;
  readonly options: GameOptions;
  /** data-value of the option to click in the picker, by group name. */
  readonly picks: Readonly<Record<string, string>>;
}

const CASES: readonly Case[] = [
  { name: "klondike-d1", variant: "klondike", options: klondikeOptions(1), picks: { draw: "1" } },
  { name: "klondike-d3", variant: "klondike", options: klondikeOptions(3), picks: { draw: "3" } },
  { name: "spider-s1", variant: "spider", options: spiderOptions(1), picks: { suits: "1" } },
  { name: "spider-s2", variant: "spider", options: spiderOptions(2), picks: { suits: "2" } },
  { name: "freecell", variant: "freecell", options: { variant: "freecell" }, picks: {} },
];

const VIEWPORTS = [
  { tag: "390", width: 390, height: 844 },
  { tag: "1280", width: 1280, height: 800 },
] as const;

const readSeed = async (page: Page): Promise<number> => {
  const text = (await page.getByTestId("deal-seed").textContent()) ?? "";
  return Number(text.replace(/\D/g, ""));
};

for (const viewport of VIEWPORTS) {
  test.describe(`certified deals at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    for (const item of CASES) {
      // Every certified deal is played at both sizes for Klondike draw 1, Spider 1 suit and FreeCell;
      // the other option sets run at the phone size to keep the run short.
      const full = ["klondike-d1", "spider-s1", "freecell"].includes(item.name);
      if (!full && viewport.tag !== "390") continue;

      test(`wins ${item.name} through the UI`, async ({ page }) => {
        test.setTimeout(240_000);
        const requests: string[] = [];
        page.on("request", (request) => {
          const url = new URL(request.url());
          if (
            !["127.0.0.1", "localhost"].includes(url.hostname) &&
            url.protocol.startsWith("http")
          ) {
            requests.push(request.url());
          }
        });
        await seedProfile(page);
        await page.goto("/");
        if (item.name === "klondike-d1") {
          await page.screenshot({ path: evidence(`home-${viewport.tag}.png`) });
        }
        await page.getByTestId(`tile-${item.variant}`).click();
        for (const [group, value] of Object.entries(item.picks)) {
          await page.locator(`[data-name=${group}] [data-value="${value}"]`).click();
        }
        if (item.variant !== "freecell") {
          await page.locator('[data-name=source] [data-value="winnable"]').click();
        }
        if (item.name === "klondike-d1" || item.name === "spider-s1") {
          await page.screenshot({ path: evidence(`picker-${item.variant}-${viewport.tag}.png`) });
        }
        await page.getByRole("button", { name: "Play", exact: true }).click();
        await expect(page.getByTestId("table")).toBeVisible();

        const seed = await readSeed(page);
        const solution = certifiedSolution({ options: item.options, seed });
        expect(solution, `certificate for deal ${seed}`).not.toBeNull();
        const moves = solution ?? [];
        let state = newGame({ options: item.options, seed });
        const half = Math.floor(moves.length / 2);

        for (const [index, m] of moves.entries()) {
          if (index === half) {
            await page.screenshot({ path: evidence(`${item.name}-${viewport.tag}-midgame.png`) });
          }
          if (m.kind === "draw" || m.kind === "recycle") {
            const stock = await centreOf(page, "[data-slot=stock]");
            await page.mouse.click(stock.x, stock.y);
          } else {
            const id = movingCardId(state, m);
            const from = await gripOf(page, `[data-card="${id}"]`);
            const to = await centreOf(page, `[data-slot=${targetSlot(state, m)}]`);
            await drag(page, from, to);
          }
          state = advance(state, m);
          await expect(page.getByTestId("moves")).toHaveText(String(state.moves));
        }

        await expect(page.getByTestId("win-moves")).toHaveText(String(state.moves));
        await expect(page.getByTestId("win-stars")).toBeVisible();
        await page.screenshot({ path: evidence(`${item.name}-${viewport.tag}-win.png`) });
        expect(requests, "the app must not leave localhost").toEqual([]);
      });
    }
  });
}
