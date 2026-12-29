import { expect, test } from "@playwright/test";
import { button, create, enter, tile, watch } from "./group-helpers";

test("waiting actions and room expiry preserve the board", async ({ page: host, browser }) => {
  const guest = await browser.newPage();
  await host.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(url: string | URL) {
        super(url);
        window.addEventListener("expired", () =>
          this.dispatchEvent(new CloseEvent("close", { code: 4001 })),
        );
      }
    };
  });
  await enter(host, guest, await create(host));
  await tile(host, "chess").click();
  for (const p of [host, guest]) await button(p, "Ready").click();
  await expect(host.locator("[data-live=true]")).toBeVisible();
  const check = await watch(host, ".online-board");
  await host.clock.install();
  await guest.close();
  await expect(host.locator(".stage-player[data-away=true] small")).toBeVisible();
  await expect(button(host, "Keep waiting")).toHaveCount(0);
  await host.clock.fastForward(31000);
  await expect(host.locator(".stage-menu")).toHaveAttribute("data-attention", "true");
  await button(host, "Game menu").click();
  await expect(button(host, "Keep waiting")).toBeVisible();
  await expect(button(host, "Choose another game")).toBeVisible();
  await expect(button(host, "Close room")).toBeVisible();
  await expect(host.getByRole("button", { name: /Remove .*Star/ })).toBeVisible();
  await check();
  await button(host, "Keep waiting").click();
  await expect(button(host, "Keep waiting")).toHaveCount(0);
  await check();
  await host.evaluate(() => {
    const now = Date.now;
    Date.now = () => now() + 7200000;
  });
  await host.clock.fastForward(1000);
  await expect(host.locator("[data-live=true]")).toBeVisible();
  await host.evaluate(() => window.dispatchEvent(new Event("expired")));
  await expect(host.getByRole("alert")).toContainText("Match ended");
  await check();
});

for (const slug of ["tic-tac-toe", "snakes-ladders"]) {
  test(
    slug + " ends on lost host checkpoint and keeps the guest board and room",
    async ({ page: host, browser }) => {
      const guest = await browser.newPage();
      await enter(host, guest, await create(host));
      await tile(host, slug).click();
      for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
      const race = slug === "snakes-ladders";
      if (race) {
        await button(host, "Start game").click();
        await button(host, "Roll").click();
        await expect(guest.locator(".party-grid")).toHaveAttribute("data-move", "1");
      } else {
        await host.getByTestId("board-p1-tap-0-0").click();
        await expect(guest.getByText("Your turn")).toBeVisible();
      }
      const board = await guest.locator(race ? ".party-grid" : ".online-board").elementHandle();
      await host.addInitScript(() => sessionStorage.removeItem("duo.party.resume.state"));
      await host.reload();
      for (const p of [host, guest])
        await expect(p.getByRole("alert")).toContainText("Match ended", { timeout: 12000 });
      expect(await board?.isVisible()).toBe(true);
      await button(host, "Choose another game").click();
      await expect(guest.getByText("104 games for 2")).toBeVisible();
      await guest.close();
    },
  );
}
