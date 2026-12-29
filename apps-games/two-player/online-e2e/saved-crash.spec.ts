import { chromium, expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";

async function launch(dir: string, baseURL: string | undefined) {
  const context = await chromium.launchPersistentContext(dir, {
    baseURL: baseURL!,
    viewport: { width: 390, height: 844 },
  });
  const page = context.pages()[0]!;
  const cdp = await context.newCDPSession(page);
  return {
    page,
    context,
    kill: async () => {
      const closed = context.waitForEvent("close");
      await Promise.all([
        closed,
        cdp.send("Browser.crash").catch((e) => {
          expect(String(e)).toMatch(/closed|crash/i);
        }),
      ]);
    },
  };
}
test("a killed guest who never received a roster cannot inherit the room", async ({
  page: host,
  baseURL,
}, info) => {
  const link = await create(host);
  const guest = await launch(info.outputPath("guest"), baseURL);
  await guest.page.addInitScript(() => {
    window.WebSocket = class extends WebSocket {
      constructor(url: string | URL) {
        super(url);
        this.addEventListener("message", (e) => {
          if (JSON.parse(e.data).type === "roster") {
            e.stopImmediatePropagation();
            document.title = "Roster dropped";
          }
        });
      }
    };
  });
  await guest.page.goto(link);
  await button(guest.page, "Ask to join").click();
  await button(host, "Let them in").waitFor();
  await host.waitForTimeout(450);
  await button(host, "Let them in").click();
  await guest.page.waitForFunction(() => document.title === "Roster dropped");
  await guest.kill();
  await button(host, "Room menu").click();
  const dialog = host.waitForEvent("dialog");
  const click = button(host, "Leave room").click();
  const prompt = await dialog;
  expect(prompt.message()).toContain("Nobody else has finished joining");
  expect(prompt.message()).toContain("close the room for good");
  await prompt.dismiss();
  await click;
  await expect(host.locator(".room-lobby")).toBeVisible();
  await expect
    .poll(() =>
      host.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith("duo.saved."))),
    )
    .toBe(true);
});
test("a killed host's missing finish is covered by the guest's uncontested report", async ({
  page: guest,
  baseURL,
}, info) => {
  const dir = info.outputPath("host");
  const first = await launch(dir, baseURL),
    host = first.page;
  await host.addInitScript(() => {
    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (data) {
      if (typeof data === "string" && JSON.parse(data).type === "finish") {
        document.title = "Finish dropped";
        return;
      }
      send.call(this, data);
    };
  });
  await enter(host, guest, await create(host));
  await tile(host, "tic-tac-toe").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  for (const round of [1, 2, 3]) {
    for (const cell of round === 2 ? [3, 0, 4, 1, 6, 2] : [0, 3, 1, 4, 2]) {
      const p = cell < 3 ? host : guest;
      await expect(p.getByText("Your turn")).toBeVisible({ timeout: 12000 });
      await p
        .getByTestId(`board-${p === host ? "p1" : "p2"}-tap-${cell % 3}-${Math.floor(cell / 3)}`)
        .dispatchEvent("click");
    }
    await expect(guest.locator(".online-board")).toHaveAttribute("data-score-p1", String(round));
  }
  await host.waitForFunction(() => document.title === "Finish dropped");
  await first.kill();
  const back = await launch(dir, baseURL);
  try {
    const p = back.page;
    await p.addInitScript(() => {
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (data) {
        if (typeof data === "string" && JSON.parse(data).type === "noReport") {
          document.documentElement.dataset.answer = "held";
          window.addEventListener("release-answer", () => send.call(this, data), { once: true });
          return;
        }
        send.call(this, data);
      };
    });
    await p.goto("/");
    await p.getByRole("button", { name: /One Phone/ }).click();
    await p.locator(".your-open").click({ timeout: 10000 });
    await button(p, "See history").click({ timeout: 10000 });
    await expect(p.locator(".room-history")).toContainText("Waiting for confirmation");
    await expect(p.locator("html")).toHaveAttribute("data-answer", "held");
    await p.evaluate(() => window.dispatchEvent(new Event("release-answer")));
    await expect(p.locator(".room-history")).toContainText("You won");
    await button(p, "Done").click();
    await tile(p, "chess").click();
    for (const q of [p, guest]) await button(q, "Ready").click({ timeout: 15000 });
    await expect(p.locator("[data-live=true]")).toBeVisible();
    await expect
      .poll(
        () =>
          p.evaluate(async () => {
            const [room, secret] = sessionStorage
              .getItem("duo.party.resume")!
              .replace(/^host:/, "")
              .split(".");
            const res = await fetch("/api/duo/v2/parties/" + room + "/summary", {
              method: "POST",
              headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
              body: "{}",
            });
            return (await res.json()).standings.headToHead.wins;
          }),
        { timeout: 20000, intervals: [1000, 2000] },
      )
      .toEqual([1, 0]);
  } finally {
    await back.context.close();
  }
});
test("a guest with only tab storage can play but cannot inherit on reconnect", async ({
  page: host,
  browser,
}) => {
  const guest = await browser.newPage();
  await guest.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error("blocked");
      },
    }),
  );
  await enter(host, guest, await create(host));
  await expect(guest.getByText(/Storage is blocked/)).toBeVisible();
  await guest.reload();
  await expect(guest.locator(".room-pair")).toBeVisible();
  await tile(host, "chess").click();
  for (const p of [host, guest]) await button(p, "Ready").click({ timeout: 15000 });
  await expect(guest.locator("[data-live=true]")).toBeVisible();
  await button(host, "Game menu").click();
  await button(host, "Room settings").click();
  const dialog = host.waitForEvent("dialog");
  const click = button(host, "Leave room").click({ timeout: 5000 });
  const prompt = await dialog;
  expect(prompt.message()).toContain("close the room for good");
  await prompt.dismiss();
  await click;
  await guest.close();
});
