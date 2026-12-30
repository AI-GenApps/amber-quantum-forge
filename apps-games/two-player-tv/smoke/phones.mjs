import { chromium } from "playwright-core";
import { capture, chess, evaluate, origin, pairing, until } from "./device.mjs";

const button = (page, name) => page.getByRole("button", { name, exact: true });
async function remove(host) {
  const removeRoom = button(host, "Delete room");
  if (await button(host, "Game menu").isVisible()) {
    await button(host, "Game menu").click();
    await button(host, "Room settings").click();
  } else {
    for (let i = 0; i < 3 && (await button(host, "Done").last().isVisible()); i++) {
      await button(host, "Done").last().click();
    }
    await button(host, "Room menu").click();
  }
  host.once("dialog", (dialog) => dialog.accept());
  await removeRoom.click();
  await removeRoom.waitFor({ state: "hidden" });
  await until("room deleted", () =>
    host.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith("duo.saved.v1."))),
  );
}

export async function play(test) {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const host = await browser.newPage();
  const guest = await browser.newPage();
  let created = false;
  try {
    for (const phone of [host, guest]) {
      phone.setDefaultTimeout(15000);
      await phone.goto(origin);
      await phone.getByRole("button", { name: /One Phone/ }).click();
    }
    await button(host, "Create room · 2–5 players").click();
    await button(host, "Create invite").click();
    created = true;
    const link = await host.getByLabel("Invitation link").inputValue();
    await guest.getByLabel("Paste invitation link").fill(link);
    await button(guest, "Join room").click();
    await button(guest, "Ask to join").click();
    await button(host, "Let them in").click();
    await button(host, "Room menu").click();
    await button(host, "Show on TV").click();
    await host.getByLabel("TV code", { exact: true }).fill((await pairing()).toLowerCase());
    await button(host, "Connect TV").click();
    await until("two players in TV lobby", () =>
      evaluate("document.querySelectorAll('.tv-list .tv-row').length===2"),
    );
    await button(host, "Done").last().click();
    await button(host, "Done").click();
    await host.locator('[data-game="chess"] button.catalog__open').click();
    await button(host, "Ready").click();
    await until("Chess selected", () =>
      evaluate("document.querySelector('.tv-next')?.innerText.includes('1 of 2 ready')"),
    );
    await capture("lobby");
    await button(guest, "Ready").click();
    const room = await chess();
    await capture("chess-playing");
    await test(room);
  } finally {
    try {
      if (created) await remove(host);
    } finally {
      await browser.close();
    }
  }
}
