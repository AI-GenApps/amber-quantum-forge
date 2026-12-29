import { expect, type Page, test } from "@playwright/test";
import { qrImage } from "../../two-player-shared/src/online/qr";
import { fakeCamera } from "./fake-camera";
import { button, create } from "./group-helpers";

async function camera(page: Page) {
  await page.goto("/multiplayer");
  await fakeCamera(page, await qrImage("https://example.invalid/"));
  await button(page, "Scan QR code").click();
  await expect(page.getByText(/Wrong code/)).toBeVisible();
  await expect(page.locator("video")).toHaveJSProperty("playsInline", true);
  expect(await page.evaluate(() => Reflect.get(window, "cameraOff"))).toBe(false);
}
for (const exit of ["Close camera", "back", "hide", "Paste a link"]) {
  test("scanner keeps looking after a wrong code and stops on " + exit, async ({ page }) => {
    await camera(page);
    if (exit === "back") await page.goBack();
    else if (exit === "hide")
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", { value: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
    else await button(page, exit).click();
    await expect(page.locator("video")).toHaveCount(0);
    if (exit === "Paste a link")
      await expect(page.getByLabel("Paste invitation link")).toBeFocused();
    expect(await page.evaluate(() => Reflect.get(window, "cameraOff"))).toBe(true);
  });
}
test("a denied camera leaves the link field available", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() =>
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        throw new DOMException("Denied", "NotAllowedError");
      },
    }),
  );
  await page.getByRole("button", { name: /One Phone/ }).click();
  await button(page, "Scan QR code").click();
  await expect(page.getByText(/Camera blocked/)).toBeVisible();
  await button(page, "Paste a link").click();
  await expect(page.getByLabel("Paste invitation link")).toBeFocused();
});

async function request(page: Page, link: string, name: string) {
  await page.addInitScript(
    (player) =>
      localStorage.setItem(
        "duo.phone.profile",
        JSON.stringify({ name: player, avatar: "★", color: "sky" }),
      ),
    name,
  );
  await page.goto(link);
  await button(page, "Ask to join").click();
  const code = page.getByRole("status").filter({ hasText: "Tell the host" });
  await expect(code).toBeVisible();
  return (await code.innerText()).slice(-4);
}
test("check two numbers, defer, decline one and admit the next", async ({
  page: host,
  browser,
}) => {
  const first = await browser.newPage(),
    second = await browser.newPage();
  const link = await create(host);
  const one = await request(first, link, "River");
  const dialog = host.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("River wants to join");
  await expect(dialog).toContainText("★");
  await expect(dialog.getByText(one, { exact: true })).toBeVisible();
  await expect(button(host, "Let them in")).toBeFocused();
  const two = await request(second, link, "Moon");
  await host.goBack();
  await expect(dialog).toHaveCount(0);
  await host.getByRole("button", { name: /Review requests/ }).click();
  await expect(dialog).toHaveAccessibleName("River wants to join");
  await button(host, "Decline").click();
  await expect(first.getByRole("alert")).toBeVisible();
  await expect(dialog).toHaveAccessibleName("Moon wants to join");
  await expect(dialog.getByText(two, { exact: true })).toBeVisible();
  await button(host, "Let them in").click();
  await expect(second.locator(".party-seats")).toContainText("Moon");
  await first.close();
  await second.close();
});
test("settings subpages support links, reload and browser history", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.locator(".samples")).toHaveCount(0);
  await expect(page.getByRole("switch")).toHaveCount(3);
  for (const id of ["profile", "performance", "help", "appearance"]) {
    const row = page.getByTestId("settings-" + id);
    if (id === "appearance" && process.env.THEME_ROOMS !== "1" && !(await row.count())) continue;
    await row.click();
    await expect(page).toHaveURL(new RegExp("/settings/" + id + "$"));
    await page.reload();
    await expect(page.getByTestId("settings-back")).toBeVisible();
    await page.goBack();
    await expect(row).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(new RegExp("/settings/" + id + "$"));
    await page.getByTestId("settings-back").click();
    await expect(row).toBeVisible();
  }
});
test("an older worker can complete a request without a profile exchange", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  const link = await create(host);
  await guest.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(input: string | URL, protocols?: string | string[]) {
        const url = new URL(input);
        url.searchParams.delete("profiles");
        super(url, protocols);
      }
    };
  });
  const sent: string[] = [];
  guest.on("websocket", (socket) =>
    socket.on("framesent", (e) => sent.push(JSON.parse(String(e.payload)).type)),
  );
  const code = await request(guest, link, "River");
  const dialog = host.getByRole("dialog", { name: "Someone wants to join" });
  await expect(dialog.getByText(code, { exact: true })).toBeVisible();
  expect(sent).toEqual(["auth"]);
  await button(host, "Let them in").click();
  await expect(guest.locator(".party-seats")).toContainText("River");
  await guest.close();
});
