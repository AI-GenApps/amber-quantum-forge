import type { Page } from "@playwright/test";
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
  await button(host, "Approve").click({ timeout: 15000 });
}
export async function create(host: Page) {
  host.setDefaultTimeout(9000);
  await host.goto("/");
  await host.getByRole("button", { name: /One Phone/ }).click();
  await button(host, "Create room · 2–5 players").click();
  await button(host, "Create invite").click();
  return host.getByLabel("Invitation link").inputValue();
}
