import { expect, type Page, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";
import { inspectLooks, selectLook } from "./tv-layout";

async function sailboat(p: Page) {
  const canvas = p.locator(".sketch canvas");
  await expect(canvas).toHaveAttribute("data-seq", "0");
  const box = await canvas.boundingBox();
  if (!box) throw Error("No canvas");
  expect(box.width).toBeGreaterThan(180);
  expect(box.height).toBeCloseTo(box.width, 0);
  const stroke = async (...points: number[]) => {
    for (let i = 0; i < points.length; i += 2) {
      const x = box.x + (box.width * points[i]!) / 100,
        y = box.y + (box.height * points[i + 1]!) / 100;
      await p.mouse.move(x, y, { steps: i ? 4 : 1 });
      if (!i) await p.mouse.down();
    }
    await p.mouse.up();
  };
  await stroke(16, 66, 85, 66, 70, 82, 30, 82, 16, 66);
  await stroke(48, 66, 48, 13);
  await button(p, "Red").click();
  await stroke(44, 18, 44, 59, 16, 59, 44, 18);
  await button(p, "Orange").click();
  await stroke(54, 26, 54, 59, 79, 59, 54, 26);
  await button(p, "Blue").click();
  await stroke(8, 88, 21, 85, 34, 90, 47, 85, 60, 90, 73, 85, 86, 90, 94, 87);
}
function pixels(p: Page) {
  return p
    .locator("canvas")
    .first()
    .evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}
test("Sketch & Guess needs three, draws live on five phones and TV, reloads and rotates on rematch", async ({
  page,
  browser,
}) => {
  test.setTimeout(180000);
  const phones = [
    page,
    ...(await Promise.all(
      Array.from({ length: 4 }, () => browser.newPage({ viewport: { width: 390, height: 844 } })),
    )),
  ];
  const tv = await browser.newPage();
  if (process.env.THEME_ROOMS === "1") await Promise.all(phones.map((p, i) => selectLook(p, i)));
  if (process.env.THEME_ROOMS === "1")
    await Promise.all(
      [...phones, tv].map((p) =>
        p.routeWebSocket(/\/signal/, (socket) => {
          socket.connectToServer().onMessage((raw) => {
            if (raw === "pong") return socket.send(raw);
            const msg = JSON.parse(String(raw));
            if (
              p === phones[2] &&
              msg.type === "ink" &&
              !msg.snapshot &&
              msg.round === 1 &&
              msg.seq === 1
            )
              return;
            const v = msg.table?.view ?? msg.contest?.view;
            if (v?.game === "sketch-guess" && v.round === 1) {
              if (v.word) v.word = "boat";
              if (v.mask) v.mask = "____";
            }
            socket.send(JSON.stringify(msg));
          });
        }),
      ),
    );
  const link = await create(page);
  for (const [i, p] of phones.slice(1).entries()) {
    await enter(page, p, link);
    if (!i) {
      await tile(page, "sketch-guess").click();
      await expect(page.getByText(/needs at least 3/)).toBeVisible();
    }
  }
  await connect(tv, page);
  await tile(page, "sketch-guess").click();
  for (const p of phones) await button(p, "Ready").click();
  const screen = tv.locator(".tv-sketch");
  for (let i = 0; i < 10; i++) {
    const artist = phones[i % 5]!;
    const others = phones.filter((p) => p !== artist);
    const pick = artist.locator(".sk-pick button");
    await expect(pick).toHaveCount(3, { timeout: 15000 });
    const word = await pick.first().innerText();
    await pick.first().click();
    await expect(screen).toHaveAttribute("data-phase", "draw");
    if (!i) {
      await sailboat(artist);
      const guest = others[0]!;
      await guest.reload();
      await expect(guest.locator(".sketch canvas")).toBeVisible();
      await expect
        .poll(async () => {
          const [a, b, c, d] = await Promise.all([artist, guest, tv, phones[2]!].map(pixels));
          return a === b && b === c && c === d;
        })
        .toBe(true);
      await Promise.all([
        capture(artist, "phone-sketch-guess-drawer"),
        capture(guest, "phone-sketch-guess-guesser"),
        capture(tv, "sketch-guess-drawing"),
      ]);
      await guest.setViewportSize({ width: 320, height: 318 });
      await guest.getByLabel("Your guess").focus();
      await expect(guest.locator(".sketch canvas")).toBeInViewport({ ratio: 0.99 });
      await expect(button(guest, "Send")).toBeInViewport({ ratio: 0.99 });
      await guest.setViewportSize({ width: 390, height: 844 });
      await guest.getByLabel("Your guess").fill("zzzzzzz");
      await button(guest, "Send").click();
      await expect(guest.locator(".sk-toolbox")).toContainText("Try again");
      await guest.waitForTimeout(375);
    }
    if (i === 1 && process.env.THEME_ROOMS === "1") {
      await inspectLooks(phones, "sketch-guess");
      await Promise.all(
        phones.map(async (p) => {
          await p.setViewportSize({ width: 360, height: 740 });
          await capture(
            p,
            "sketch-guess-" + (await p.locator("html").getAttribute("data-duo-theme")) + "-360",
          );
          await p.setViewportSize({ width: 390, height: 844 });
        }),
      );
    }
    if (i === 1) await artist.setViewportSize({ width: 320, height: 568 });
    if (i === 2) await artist.setViewportSize({ width: 568, height: 320 });
    if (i === 1 || i === 2) {
      await expect(button(artist, "Undo")).toBeInViewport();
      await expect(artist.locator(".sketch canvas")).toBeInViewport();
      await artist.setViewportSize({ width: 390, height: 844 });
    }
    await Promise.all(
      others.map(async (p) => {
        await p.getByLabel("Your guess").fill(word);
        await button(p, "Send").click();
      }),
    );
    await expect(screen).toHaveAttribute("data-phase", "reveal");
    await expect(screen.locator(".sk-answer")).toHaveText(
      !i && process.env.THEME_ROOMS === "1" ? "boat" : word,
    );
    if (!i)
      await Promise.all([
        capture(page, "phone-sketch-guess-reveal"),
        capture(tv, "sketch-guess-reveal"),
      ]);
  }
  await expect(tv.locator(".tv-win")).toBeVisible();
  await capture(tv, "sketch-guess-result");
  for (const p of phones) await button(p, "Play again").click();
  await expect(phones[1]!.locator(".sk-pick button")).toHaveCount(3);
  await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
});
test("Sketch & Guess keeps five long labels and an 18 character clue inside 720p", async ({
  page,
}) => {
  const seats = [1, 2, 3, 4, 5];
  const game = "sketch-guess";
  const view = {
    game,
    seats,
    turn: null,
    winner: null,
    attempt: 0,
    order: seats,
    phase: "draw",
    drawer: 1,
    round: 10,
    remaining: 60000,
    choices: [],
    word: null,
    mask: "_________ ________",
    skipped: false,
    rows: seats.map((seat) => ({ seat, points: 9000, gain: 0, solved: seat > 2 })),
  };
  const frame = {
    members: seats.map((seat) => ({
      seat,
      name: "W".repeat(19) + seat,
      online: true,
      ready: true,
      wins: 0,
    })),
    title: "Sketch",
    game,
    live: true,
    paused: false,
    players: seats,
    waiting: [],
    turn: null,
    contest: { seq: 1, view },
  };
  await page.routeWebSocket("**/parties/tv", (socket) =>
    socket.send(JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) })),
  );
  await page.routeWebSocket(/\/signal\?version=/, (socket) =>
    socket.onMessage((raw) => {
      if (raw === "ink") socket.send("pong");
      socket.send(
        JSON.stringify(
          raw === "ink"
            ? { type: "ink", matchId: "c".repeat(64), round: 10, seq: 0, snapshot: true, ops: [] }
            : frame,
        ),
      );
    }),
  );
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/tv");
  await expect(page.locator(".tv-standing")).toHaveCount(5);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".tv-sketch canvas")).toHaveAttribute("data-seq", "0");
  expect(errors).toEqual([]);
  await capture(page, "sketch-guess-long");
  expect(
    await page.locator(".tv-standing,.sk-answer,.sk-caption,canvas").evaluateAll((els) =>
      els.every((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.left >= 64 &&
          r.right <= 1216 &&
          r.top >= 36 &&
          r.bottom <= 684 &&
          el.scrollWidth <= el.clientWidth + 1
        );
      }),
    ),
  ).toBe(true);
});
test("Sketch & Guess restores the current canvas for a late watcher", async ({ page, browser }) => {
  const [second, third, late] = await Promise.all([
    browser.newPage(),
    browser.newPage(),
    browser.newPage(),
  ]);
  const link = await create(page);
  for (const p of [second!, third!]) await enter(page, p, link);
  await tile(page, "sketch-guess").click();
  for (const p of [page, second!, third!]) await button(p, "Ready").click();
  await page.locator(".sk-pick button").first().click();
  await sailboat(page);
  await late!.goto(link);
  await button(late!, "Ask to join").click();
  await expect(page.getByText("1 waiting to watch")).toBeVisible();
  await button(page, "Game menu").click();
  await button(page, "Let them in").click();
  await expect(late!.locator(".sk-toolbox")).toContainText("Watching");
  await expect(late!.locator(".sketch input,.sketch button")).toHaveCount(0);
  await expect.poll(async () => (await pixels(late!)) === (await pixels(second!))).toBe(true);
  await Promise.all([second!, third!, late!].map((p) => p.close()));
});
