import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

test.use({ viewport: { width: 320, height: 568 }, reducedMotion: "reduce" });
for (const slug of ["chess", "animal-quiz", "snakes-ladders"])
  test("change " + slug, async ({ page: host, browser }) => {
    const guest = await browser.newPage({ viewport: host.viewportSize() });
    await enter(host, guest, await create(host));
    async function start(game: string) {
      await tile(host, game).click();
      for (const p of [host, guest]) await button(p, "Ready").click();
      if (game === "snakes-ladders") await button(host, "Start game").click();
      for (const p of [host, guest])
        await expect(p.locator("[data-live=true]")).toBeVisible({ timeout: 15000 });
    }
    await start(slug);
    const modern = test.info().project.name === "party-4";
    const capture = async (p: typeof host, name: string) => {
      if (process.env.CHANGE_CAPTURES && modern && slug === "chess")
        await p.screenshot({ path: process.env.CHANGE_CAPTURES + "/" + name + ".png" });
    };
    await button(guest, "Game menu").click();
    await expect(button(guest, "Back to game")).toBeVisible();
    await expect(button(guest, "Change game")).toHaveCount(0);
    if (modern) {
      await capture(guest, "guest-request");
      await button(guest, "Ask to change game").click();
      await expect(guest.getByText(/Request sent/)).toBeVisible();
      await expect(host.getByText(/asked to change/)).toBeVisible();
      await capture(host, "host-prompt");
      if (slug === "chess") {
        await host.reload();
        await expect(host.getByText(/asked to change/)).toBeVisible();
      }
      await button(host, "Keep playing").click();
      await expect(guest.locator("dialog").getByText(/host chose to keep/)).toBeVisible();
    } else await expect(guest.getByText("Only the host can change the game")).toBeVisible();
    await button(host, "Game menu").click();
    await expect(button(host, "Change game")).toBeInViewport();
    await capture(host, "host-menu");
    await button(host, "Change game").click();
    await expect(host.getByText(/Earlier scores stay/)).toBeVisible();
    await capture(host, "host-confirmation");
    await button(host, "Change game").click();
    for (const p of [host, guest]) await expect(p.locator(".room-lobby")).toBeVisible();
    await start(slug === "chess" ? "animal-quiz" : "chess");
    if (modern) {
      await button(guest, "Game menu").click();
      await expect(guest.getByText(/host chose to keep/)).toHaveCount(0);
      await button(guest, "Ask to change game").click();
      await expect(host.getByText(/asked to change/)).toBeVisible();
      await button(host, "Change game").click();
      for (const p of [host, guest]) await expect(p.locator(".room-lobby")).toBeVisible();
    }
    await guest.close();
  });
