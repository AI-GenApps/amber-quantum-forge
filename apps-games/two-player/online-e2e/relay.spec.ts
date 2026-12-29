import { expect, test } from "@playwright/test";

test("play through a local TURN relay", async ({ page, browser }) => {
  const credential = process.env.RELAY_SECRET;
  test.skip(!credential, "Requires a local TURN relay");
  const guest = await browser.newPage();
  for (const phone of [page, guest]) {
    await phone.addInitScript(() => {
      sessionStorage.setItem("duo.developerMode", "true");
      window.RTCPeerConnection = class extends RTCPeerConnection {
        constructor(options?: RTCConfiguration) {
          super({ ...options, iceTransportPolicy: "relay" });
        }
      };
    });
    await phone.route("http://127.0.0.1:8793/api/duo/v2/parties/*/ice", (route) =>
      route.fulfill({
        json: {
          iceServers: [
            { urls: ["turn:127.0.0.1:13478?transport=udp"], username: "duo", credential },
          ],
        },
      }),
    );
  }
  await page.goto("/");
  await page.getByRole("button", { name: /One Phone/ }).click();
  await page.getByText("Create room · 2–5 players", { exact: true }).click();
  await page.getByText("Create invite").click();
  await guest.goto(await page.getByLabel("Invitation link").inputValue());
  await guest.getByText("Ask to join", { exact: true }).click();
  await page.getByRole("button", { name: "Let them in", exact: true }).click({ timeout: 15000 });
  await page.locator('[data-game="tic-tac-toe"] button.catalog__open').click({ timeout: 15000 });
  for (const p of [page, guest]) {
    await expect(p.getByTestId("diagnostics")).toContainText("relay");
    await p.getByText("Ready", { exact: true }).click();
  }
  await expect(page.getByText("Your turn")).toBeVisible();
  await page.getByTestId("board-p1-tap-0-0").dispatchEvent("click");
  await expect(guest.getByText("Your turn")).toBeVisible();
  await guest.close();
});
