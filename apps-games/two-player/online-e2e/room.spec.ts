import { expect, test } from "@playwright/test";

test("pair first, suggest, play, restore a guest and switch without rescanning", async ({
  page,
  browser,
}) => {
  let offers = 0;
  page.on("websocket", (socket) =>
    socket.on("framesent", (e) => {
      if (typeof e.payload === "string") {
        const msg = JSON.parse(e.payload);
        if (msg.type === "offer" || (msg.type === "signal" && msg.kind === "offer")) offers++;
      }
    }),
  );
  const guest = await browser.newPage({ viewport: { width: 360, height: 740 } });
  for (const p of [page, guest]) {
    await p.goto("/");
    await p.getByRole("button", { name: /One Phone/ }).click();
    await p.getByText("Edit profile", { exact: false }).click();
    await p.getByLabel("Player name").fill(p === page ? "River" : "Rain");
    await p.getByText("Save profile").click();
  }
  await page.getByText("Create room · 2–5 players", { exact: true }).click();
  await page.getByText("Create invite").click();
  const link = await page.getByLabel("Invitation link").inputValue();
  await guest.getByLabel("Paste invitation link").fill(link);
  await guest.getByText("Join room", { exact: true }).click();
  await guest.getByText("Ask to join", { exact: true }).click();
  await page.getByRole("button", { name: "Approve", exact: true }).click({ timeout: 15000 });
  for (const p of [page, guest]) {
    await expect(p.getByText("104 games for 2")).toBeVisible({ timeout: 15000 });
    await expect(p.locator(".party-seats")).toContainText("River");
    await expect(p.locator(".party-seats")).toContainText("Rain");
    await expect(p.getByTestId("catalog").locator("li")).toHaveCount(104);
  }
  await expect(page.locator('[data-game="chess"] button.catalog__open')).toBeEnabled();
  await page.getByTestId("fav-mancala").click();
  await page.getByText("Favourites", { exact: true }).click();
  await expect(page.getByTestId("catalog").locator("li")).toHaveCount(1);
  await page.getByText("Favourites", { exact: true }).click();
  await guest.getByLabel("Search games").fill("tictac");
  await guest.locator('[data-game="tic-tac-toe"] button.catalog__open').click();
  await page.getByText("Play this").click();
  for (const p of [page, guest])
    await p.getByText("Ready", { exact: true }).click({ timeout: 15000 });
  await expect(page.getByText("Your turn")).toBeVisible({ timeout: 10000 });
  await page.getByTestId("board-p1-tap-0-0").dispatchEvent("click");
  await expect(guest.getByText("Your turn")).toBeVisible();
  offers = 0;
  await guest.reload();
  for (const p of [page, guest]) {
    await expect(p.getByText("Resume", { exact: true })).toBeVisible({ timeout: 18000 });
    await p.getByText("Resume", { exact: true }).click();
  }
  await expect(guest.getByText("Your turn")).toBeVisible();
  expect(offers).toBe(1);
  offers = 0;
  await page.reload();
  for (const p of [page, guest]) {
    await expect(p.getByText("Resume", { exact: true })).toBeVisible({ timeout: 18000 });
    await p.getByText("Resume", { exact: true }).click();
  }
  await expect(guest.getByText("Your turn")).toBeVisible();
  expect(offers).toBe(1);
  for (const p of [page, guest])
    await expect(p.locator(".online-board")).toHaveJSProperty("inert", false);
  await guest.getByTestId("board-p2-tap-1-0").click();
  await expect(page.getByText("Your turn")).toBeVisible();
  await page.getByText("Pause", { exact: true }).click();
  await page.getByText("Leave match").click();
  await page.locator('[data-game="reversi"] button.catalog__open').click();
  for (const p of [page, guest])
    await expect(p.getByRole("heading", { name: "Reversi" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByText("Close room", { exact: true }).click();
  await expect(page.getByText("Ready", { exact: true })).toBeVisible();
  await guest.getByText("Leave room", { exact: true }).click();
  await expect(page.getByText("1 / 5 players")).toBeVisible({ timeout: 15000 });
  await guest.close();
});

test("scanner accepts the displayed QR and releases the camera", async ({ page, browser }) => {
  const guest = await browser.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: /One Phone/ }).click();
  await page.getByText("Create room · 2–5 players", { exact: true }).click();
  await page.getByText("Create invite").click();
  const image = await page.getByAltText("Scan to join the room").getAttribute("src");
  if (!image) throw Error("QR unavailable");
  await guest.goto("/");
  await guest.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Missing canvas");
    const video = canvas.captureStream(10);
    const frame = setInterval(() => ctx.drawImage(img, 0, 0), 75);
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => video });
    Object.defineProperty(window, "cameraOff", {
      get: () => {
        const stopped = video.getTracks().every((t) => t.readyState === "ended");
        if (stopped) clearInterval(frame);
        return stopped;
      },
    });
  }, image);
  await guest.getByRole("button", { name: /One Phone/ }).click();
  await guest.getByText("Scan QR code").click();
  await guest.getByText("Ask to join", { exact: true }).click({ timeout: 10000 });
  await page.getByRole("button", { name: "Approve", exact: true }).click({ timeout: 15000 });
  await expect(guest.getByText("104 games for 2")).toBeVisible({ timeout: 15000 });
  expect(await guest.evaluate(() => Reflect.get(window, "cameraOff"))).toBe(true);
  await guest.getByText("Leave room").click();
  await guest.close();
});
