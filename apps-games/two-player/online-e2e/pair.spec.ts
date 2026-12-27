import { expect, type Page, test } from "@playwright/test";

async function pair(host: Page, guest: Page, game: string) {
  await host.goto("/");
  await host.locator('[data-game="' + game + '"] button').click();
  await host.getByText("Play on two phones").click();
  await host.getByText("Create invite").click();
  await expect(host.getByAltText(/Scan this/)).toBeVisible();
  const link = await host.getByLabel("Invitation link").inputValue();
  await guest.goto(link);
  await expect(guest.getByRole("button", { name: "Join" })).toBeVisible();
  expect(new URL(guest.url()).hash).toBe("");
  await guest.getByRole("button", { name: "Join" }).click();
  await expect(guest.getByText("Ready", { exact: true })).toBeVisible({ timeout: 15000 });
  await host.getByText("Ready", { exact: true }).click();
  await guest.getByText("Ready", { exact: true }).click();
}
test("two browsers pair through the local worker", async ({ page, browser }) => {
  const guest = await browser.newPage({ viewport: { width: 360, height: 740 } });
  await pair(page, guest, "tic-tac-toe");
  await expect(page.getByText("Both ready")).toBeVisible();
  await expect(guest.getByText("Both ready")).toBeVisible();
  await guest.close();
});
