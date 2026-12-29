import { type Dialog, expect, type Page } from "@playwright/test";
export const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
export const tile = (p: Page, slug: string) =>
  p.locator('[data-game="' + slug + '"] button.catalog__open');
export async function enter(host: Page, guest: Page, link: string) {
  guest.setDefaultTimeout(9000);
  await guest.goto("/");
  await guest.getByRole("button", { name: /One Phone/ }).click();
  await guest.getByLabel("Paste invitation link").fill(link);
  await button(guest, "Join room").click();
  await button(guest, "Ask to join").click();
  await button(host, "Let them in").click({ timeout: 15000 });
}
export async function create(host: Page) {
  host.setDefaultTimeout(9000);
  await host.goto("/");
  await host.getByRole("button", { name: /One Phone/ }).click();
  await button(host, "Create room · 2–5 players").click();
  await button(host, "Create invite").click();
  return host.getByLabel("Invitation link").inputValue();
}

export async function automaticResume(host: Page, guest: Page) {
  await expect(host.locator(".resume-count")).toBeVisible({ timeout: 15000 });
  for (const p of [host, guest])
    await expect(p.locator(".online-board")).toHaveJSProperty("inert", false, { timeout: 15000 });
}
export async function chooseAnother(p: Page) {
  await button(p, "Game menu").click();
  const accept = (d: Dialog) => d.accept();
  p.once("dialog", accept);
  await button(p, "Choose another game").click();
  p.off("dialog", accept);
}

export async function watch(p: Page, selector: string) {
  await expect(p.locator(selector)).toBeVisible({ timeout: 15000 });
  const board = await p.locator(selector).elementHandle();
  if (!board) throw Error("Missing match board");
  await board.evaluate((el) => {
    const check = () => {
      if (
        !el.isConnected ||
        !el.getClientRects().length ||
        getComputedStyle(el).visibility === "hidden"
      )
        el.setAttribute("data-lost", "true");
    };
    new MutationObserver(check).observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "style", "class"],
    });
  });
  return async () => {
    expect(await board.isVisible()).toBe(true);
    expect(await board.getAttribute("data-lost")).toBeNull();
  };
}
