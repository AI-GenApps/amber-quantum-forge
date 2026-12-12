import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const API = "http://127.0.0.1:4101";
export const SHOTS = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-11/chess-release/M5",
);
mkdirSync(SHOTS, { recursive: true });

export interface Player {
  readonly name: string;
  readonly page: Page;
  readonly context: BrowserContext;
}

export const MOBILE = { width: 390, height: 844 } as const;
export const DESKTOP = { width: 1280, height: 800 } as const;

export type MainRoute = "home" | "stats" | "history" | "howto" | "settings";

export const appNav = (page: Page) => page.locator(".ch-app-nav");

export const appNavItem = (page: Page, route: MainRoute) =>
  appNav(page).locator(`[data-route="${route}"]`);

export const openDesignHome = async (
  browser: Browser,
  design: "classic" | "studio",
): Promise<Player> => {
  const context = await browser.newContext({ viewport: MOBILE, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto(`/?qa=reset:1,onboarded:1,design:${design}`);
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  await expect(page.locator(".ch-app")).toHaveAttribute("data-app-design", design);
  return { name: design, page, context };
};

/** A fresh browser profile (its own guest id), past the first-run tour. */
export const newPlayer = async (
  browser: Browser,
  name: string,
  viewport: { width: number; height: number } = MOBILE,
): Promise<Player> => {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.locator('[data-screen="designPicker"]')).toBeVisible();
  await page.getByRole("radio", { name: "Classic" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator('[data-screen="onboarding"]')).toBeVisible();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await expect(page.locator('[data-screen="home"]')).toBeVisible();
  return { name, page, context };
};

export const shot = async (player: Player, file: string): Promise<void> => {
  await player.page.screenshot({ path: join(SHOTS, `${file}.png`) });
};

/** Home to the lobby, choosing the username the first time (guests get a `guest_` prefix). */
export const openLobby = async ({ page, name }: Player): Promise<void> => {
  await page.getByRole("button", { name: "Play online" }).click();
  await page.locator("[data-nickname-input]").fill(name);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(`[data-online-profile="guest_${name}"]`)).toBeVisible();
};

/** Creates a private room with the given preset and returns its code. */
export const createRoom = async (host: Player, preset: string, rated: boolean): Promise<string> => {
  const { page } = host;
  await page.getByRole("button", { name: "Create private room" }).click();
  await page.locator(`[data-time="${preset}"]`).click();
  const sheet = page.getByRole("dialog", { name: "Private room" });
  if (rated) await sheet.getByRole("switch").click();
  await sheet.getByRole("button", { name: "Create room" }).click();
  const code = page.locator("[data-room-code]");
  await expect(code).toBeVisible();
  return (await code.getAttribute("data-room-code")) ?? "";
};

export const joinRoom = async ({ page }: Player, code: string): Promise<void> => {
  await page.locator("[data-room-code-input]").fill(code);
  await page.getByRole("button", { name: "Join room" }).click();
};

export const inGame = async (...players: Player[]): Promise<void> => {
  for (const { page } of players) {
    await expect(page.locator('[data-screen="online-game"]')).toBeVisible();
    await expect(page.locator("[data-online-banner]")).toHaveAttribute("data-banner", "playing");
  }
};

const banner = (player: Player) => player.page.locator("[data-online-banner]");
const plies = (player: Player) => player.page.locator(".ch-moves [data-ply]");

/** Plays `uci` for whoever is to move, then waits until both screens show the new move. */
export const playMove = async (players: [Player, Player], uci: string): Promise<void> => {
  const [first, second] = players;
  let mover: Player | null = null;
  await expect
    .poll(async () => {
      if ((await banner(first).getAttribute("data-turn")) === "mine") mover = first;
      else if ((await banner(second).getAttribute("data-turn")) === "mine") mover = second;
      else mover = null;
      return mover === null ? "none" : "found";
    })
    .toBe("found");
  if (mover === null) throw new Error("nobody is to move");
  const before = await plies(first).count();
  await (mover as Player).page.locator(`[data-square="${uci.slice(0, 2)}"]`).click();
  await (mover as Player).page.locator(`[data-square="${uci.slice(2, 4)}"]`).click();
  for (const player of players) await expect(plies(player)).toHaveCount(before + 1);
};

/** Drops every WebSocket on the server, as a network failure would. */
export const dropSockets = async (): Promise<void> => {
  const response = await fetch(`${API}/dev/drop-sockets`, { method: "POST" });
  expect(response.ok).toBe(true);
};
