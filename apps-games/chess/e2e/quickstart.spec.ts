import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Browser, expect, type Page, test } from "@playwright/test";

const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/chess-play-modes/M12",
);
mkdirSync(SHOTS, { recursive: true });

type Design = "classic" | "studio";

const open = async (browser: Browser, design: Design): Promise<Page> => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto(`/?qa=reset:1,onboarded:1,design:${design}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await expect(page.locator(".ch-app")).toHaveAttribute("data-app-design", design);
  return page;
};

const shot = async (page: Page, design: Design, name: string): Promise<void> => {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(SHOTS, `${design}-${name}.png`) });
};

const screen = (page: Page, name: string) => page.locator(`[data-screen="${name}"]`);
const subtitle = (page: Page) => page.locator("[data-quick-subtitle]");
const plies = (page: Page, count: number) =>
  count === 0
    ? expect(page.locator("[data-ply]")).toHaveCount(0)
    : expect(page.locator("[data-ply-count]").first()).toHaveAttribute(
        "data-ply-count",
        String(count),
      );

/** Home, Play the computer, Ravi with a 5 minute clock, Start game. */
const startRavi = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Play the computer" }).click();
  await expect(screen(page, "setup")).toBeVisible();
  await page.locator('[data-persona="ravi"]').click();
  await page.locator('[data-time="5+0"]').click();
  await page.getByRole("button", { name: "Start game" }).click();
  await expect(screen(page, "game")).toBeVisible();
};

/** The board reads the tap position, so the legal-move dot over e4 may take the click. */
const playE4 = async (page: Page): Promise<void> => {
  await page.locator('[data-square="e2"]').click();
  await page.locator('[data-square="e4"]').click({ force: true });
  await plies(page, 2);
};

const saveAndQuit = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Save and quit" }).click();
  await expect(screen(page, "home")).toBeVisible();
};

const resign = async (page: Page): Promise<void> => {
  await page.locator('[data-tool="resign"]').click();
  await page.getByRole("dialog").getByRole("button", { name: "Resign", exact: true }).click();
  await expect(page.locator('[data-result-reason="resign"]')).toBeVisible();
};

const modeCards = async (page: Page): Promise<void> => {
  for (const name of ["Play the computer", "Play online", "Pass and play"]) {
    await expect(page.getByRole("button", { name })).toBeVisible();
  }
};

for (const design of ["classic", "studio"] as const) {
  test(`${design}: quick start repeats the last game from Home`, async ({ browser }) => {
    const page = await open(browser, design);

    // No setup remembered yet: Home keeps its own primary action.
    await expect(page.locator("[data-quick-start]")).toHaveCount(0);
    await shot(page, design, "01-home-empty");

    await startRavi(page);
    await playE4(page);
    await saveAndQuit(page);

    // A game in progress: Continue with its summary, and a compact + New.
    await expect(page.locator("[data-quick-start]")).toHaveAttribute(
      "data-quick-start",
      "continue",
    );
    await expect(page.locator("[data-quick-main] .ch-quick-title")).toHaveText("Continue game");
    await expect(subtitle(page)).toHaveText("vs Ravi (1350) · move 2 · 5+0");
    await expect(page.locator("[data-quick-new]")).toHaveText("+ New");
    await modeCards(page);
    await shot(page, design, "02-home-continue-and-new");

    // + New asks first because a move was played; Cancel keeps the game.
    await page.locator("[data-quick-new]").click();
    await expect(page.getByRole("dialog", { name: "Start a new game?" })).toBeVisible();
    await shot(page, design, "03-new-confirm");
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await expect(screen(page, "home")).toBeVisible();
    await expect(subtitle(page)).toHaveText("vs Ravi (1350) · move 2 · 5+0");

    // Confirming replaces it with a fresh game from the saved setup.
    await page.locator("[data-quick-new]").click();
    await page.getByRole("dialog").getByRole("button", { name: "Start new game" }).click();
    await expect(screen(page, "game")).toBeVisible();
    await plies(page, 0);
    await expect(page.locator(".ch-panel-name", { hasText: "Ravi" }).first()).toBeVisible();
    await resign(page);
    await shot(page, design, "04-fresh-game-resigned");
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(screen(page, "home")).toBeVisible();

    // Finished: Quick Play with the saved setup as its subtitle, and a gear.
    await expect(page.locator("[data-quick-start]")).toHaveAttribute("data-quick-start", "play");
    await expect(page.locator("[data-quick-main] .ch-quick-title")).toHaveText("Quick play");
    await expect(subtitle(page)).toHaveText("vs Ravi (1350) · 5 min");
    await expect(page.getByRole("button", { name: "Change setup" })).toBeVisible();
    await modeCards(page);
    await shot(page, design, "05-home-quick-play");

    // One tap: a new game against the same bot with the same clock.
    await page.locator("[data-quick-main]").click();
    await expect(screen(page, "game")).toBeVisible();
    await plies(page, 0);
    await expect(page.locator(".ch-panel-name", { hasText: "Ravi" }).first()).toBeVisible();
    await expect(page.locator('[data-clock-slot="bottom"]')).toHaveText("5:00");
    await shot(page, design, "06-quick-play-game");
    await resign(page);
    await page.getByRole("button", { name: "Home", exact: true }).click();

    // The gear opens the setup with the same choices already made.
    await page.getByRole("button", { name: "Change setup" }).click();
    await expect(screen(page, "setup")).toBeVisible();
    await expect(page.locator('[data-persona="ravi"]')).toHaveAttribute("aria-checked", "true");
    await expect(page.locator('[data-time="5+0"]')).toHaveAttribute("aria-checked", "true");
    await shot(page, design, "07-setup-prefilled");
    await page.context().close();
  });
}

test("quick start remembers Pass and Play names, clocks and start mode", async ({ browser }) => {
  const design: Design = "classic";
  const page = await open(browser, design);
  await page.getByRole("button", { name: "Pass and play" }).click();
  await expect(screen(page, "setup")).toBeVisible();
  await page.locator('[data-name-field="white"]').fill("Asha");
  await page.locator('[data-name-field="black"]').fill("Ben");
  await page.locator('[data-start-mode="chess960"]').click();
  await page.getByRole("button", { name: "Start game" }).click();
  await expect(screen(page, "game")).toBeVisible();
  await resign(page);
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(subtitle(page)).toHaveText("Pass and Play · 10 min · Chess960");
  await shot(page, design, "08-home-quick-play-pass");
  await page.getByRole("button", { name: "Change setup" }).click();
  await expect(page.locator('[data-name-field="white"]')).toHaveValue("Asha");
  await expect(page.locator('[data-name-field="black"]')).toHaveValue("Ben");
  await expect(page.locator('[data-start-mode="chess960"]')).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await shot(page, design, "09-setup-pass-prefilled");
  await page.context().close();
});
