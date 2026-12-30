import { expect, test } from "@playwright/test";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";
import { inspectLooks, selectLook } from "./tv-layout";

const longest =
  "Which of these places would you visit to see the world's most spectacular mountain scenery?"
    .padEnd(90, "?")
    .slice(0, 90);
const game = "quiz-night";
test("Quiz Night opens a saved room without local controls", async ({ page }) => {
  await page.goto("/");
  await tile(page, game).click();
  await expect(page.getByTestId("start")).toHaveCount(0);
  await button(page, "Create room · 2–5 players").click();
  await expect(button(page, "Create invite")).toBeVisible();
});
test("Quiz Night five phones, simultaneous answers, TV, result and rematch", async ({
  page,
  browser,
}) => {
  test.setTimeout(240000);
  const tv = await browser.newPage();
  const phones = [
    page,
    ...(await Promise.all(
      Array.from({ length: 4 }, () => browser.newPage({ viewport: { width: 390, height: 844 } })),
    )),
  ];
  const themed = process.env.THEME_ROOMS === "1";
  if (themed)
    await Promise.all(
      phones.map(async (phone, i) => {
        await selectLook(phone, i);
        await phone.emulateMedia({ reducedMotion: "reduce" });
        await phone.routeWebSocket(/\/signal/, (socket) => {
          socket.connectToServer().onMessage((raw) => {
            const msg = JSON.parse(String(raw));
            const v = msg.table?.view;
            if (v?.question === 2 && v.phase !== "ready") {
              v.q = longest;
              v.category = "history";
              v.options = Array.from({ length: 4 }, (_, n) => "Mountains of Western Europe" + n);
            }
            socket.send(JSON.stringify(msg));
          });
        });
      }),
    );
  const link = await create(page);
  for (const p of phones.slice(1)) await enter(page, p, link);
  await connect(tv, page);
  await tile(page, game).click();
  for (const p of phones) await button(p, "Ready").click({ timeout: 15000 });
  const screen = tv.locator(".tv-contest");
  const shots = async (stage: string) =>
    Promise.all([capture(page, "phone-quiz-night-" + stage), capture(tv, "quiz-night-" + stage)]);
  const seen = new Set<string>();
  await page.setViewportSize({ width: 320, height: 568 });
  for (let i = 1; i <= 10; i++) {
    await expect(tv.locator('.tv-quiz[data-phase=open][data-number="' + i + '"]')).toBeVisible({
      timeout: 15000,
    });
    const q = await screen.locator(".qn-question").innerText();
    expect(seen.has(q)).toBe(false);
    seen.add(q);
    if (i === 1) {
      await expect(screen.locator(".tv-standing")).toHaveCount(5);
      await expect(page.locator(".qn-option")).toHaveCount(4);
      expect(
        await page
          .locator(".quiz-night")
          .evaluate(
            (el) => el.clientHeight >= el.scrollHeight - 1 && el.clientWidth >= el.scrollWidth - 1,
          ),
      ).toBe(true);
      await page.setViewportSize({ width: 390, height: 844 });
      await shots("question");
      await page.locator(".qn-option").first().click();
      await expect(page.locator(".quiz-night strong")).toContainText("Answer locked");
      await expect(screen).toContainText("1 of 5 locked");
      await expect(screen.locator("[data-right=true]")).toHaveCount(0);
    }
    if (i === 2 && themed) {
      await Promise.all(
        phones.map(async (p) => {
          await p.setViewportSize({ width: 320, height: 568 });
          await expect(p.locator(".qn-question")).toHaveText(longest);
          await p.evaluate(() => document.fonts.ready);
          expect(
            await p
              .locator(".qn-question,.qn-option,.qn-meta,.quiz-night strong")
              .evaluateAll((els) =>
                els
                  .filter(
                    (el) =>
                      el.scrollWidth > el.clientWidth + 1 ||
                      el.scrollHeight > el.clientHeight + 1 ||
                      (el.matches(".qn-option") && el.clientHeight < 44),
                  )
                  .map((el) => [el.className, el.clientHeight, el.scrollHeight]),
              ),
          ).toEqual([]);
        }),
      );
      await inspectLooks(phones, game);
    }
    if (i === 3 && themed)
      await Promise.all(
        phones.map(async (p) => {
          await p.setViewportSize({ width: 360, height: 740 });
          await capture(
            p,
            game + "-" + (await p.locator("html").getAttribute("data-duo-theme")) + "-360",
          );
        }),
      );
    await Promise.all(
      phones.map(async (p, n) => {
        if (i === 1 && n === 0) return;
        const panel = p.locator('.quiz-night[data-phase=open][data-number="' + i + '"]');
        await expect(panel.locator(".qn-question")).toHaveText(i === 2 && themed ? longest : q);
        await panel
          .locator("button")
          .nth(n % 4)
          .click();
      }),
    );
    await expect(screen).toHaveAttribute("data-phase", "reveal");
    await expect(screen.locator("[data-right=true]")).toHaveCount(1);
    await expect(page.locator(".quiz-night strong")).toContainText("pts");
    if (i === 1) await shots("reveal");
  }
  await expect(tv.locator(".tv-win")).toBeVisible();
  for (const p of phones) await expect(button(p, "Play again")).toBeVisible();
  await shots("result");
  for (const p of phones) await button(p, "Play again").click();
  await expect(screen).toHaveAttribute("data-number", "1", { timeout: 15000 });
  await expect(screen).toHaveAttribute("data-phase", "open");
  expect(seen.has(await screen.locator(".qn-question").innerText())).toBe(false);
  await Promise.all([...phones.slice(1), tv].map((p) => p.close()));
});

test("Quiz Night fits five long names and maximum question and answer lengths at 720p", async ({
  page,
}) => {
  const seats = [1, 2, 3, 4, 5];
  const names = seats.map((n) => "W".repeat(19) + n);
  const members = seats.map((seat, i) => ({
    seat,
    name: names[i],
    online: true,
    ready: true,
    wins: 0,
  }));
  const view = {
    game,
    phase: "result",
    turn: null,
    winner: 1,
    attempt: 0,
    order: [1],
    seats,
    question: 10,
    category: "science",
    remaining: 0,
    duration: 5000,
    mine: null,
    answer: 0,
    q: "Which of these places would you visit to see the world's most spectacular mountain scenery?"
      .slice(0, 90)
      .padEnd(90, "?"),
    options: Array.from({ length: 4 }, (_, i) => "Mountains of Western Europe" + i),
    rows: seats.map((seat) => ({
      seat,
      points: 10000 - (seat - 1) * 10,
      answered: true,
      choice: 0,
      gain: 1000,
    })),
  };
  const frame = {
    members,
    title: "Quiz",
    game,
    live: false,
    paused: false,
    players: seats,
    waiting: [],
    turn: null,
    last: { game, players: seats, winner: names[0], remaining: 20000, contest: { seq: 70, view } },
  };
  await page.routeWebSocket("**/parties/tv", (socket) =>
    socket.send(JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) })),
  );
  await page.routeWebSocket(/\/signal\?version=/, (socket) =>
    socket.onMessage(() => socket.send(JSON.stringify(frame))),
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/tv");
  await expect(page.locator(".qn-names b")).toHaveCount(5);
  await expect(page.locator(".qn-names b").first()).toHaveText("1 · " + names[0]);
  await page.evaluate(() => document.fonts.ready);
  await capture(page, "quiz-night-long");
  expect(
    await page.locator(".qn-option").evaluateAll((els) => {
      const labels = els.map((el) => el.children[1]!.getBoundingClientRect());
      return (
        labels.every((r) => r.left === labels[0]!.left) &&
        labels[0]!.bottom <= els[0]!.lastElementChild!.getBoundingClientRect().top
      );
    }),
  ).toBe(true);
  expect(
    await page
      .locator(".qn-question,.qn-option,.tv-standing,.tv-win,.tv header")
      .evaluateAll((els) =>
        els.every((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.left >= 64 &&
            r.top >= 36 &&
            r.bottom <= 684 &&
            r.right <= 1216 &&
            el.scrollWidth <= el.clientWidth + 1 &&
            el.scrollHeight <= el.clientHeight + 1
          );
        }),
      ),
  ).toBe(true);
});

test("Quiz Night admits a late watcher and restores a locked answer on reload", async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage();
  const late = await browser.newPage();
  const link = await create(page);
  await enter(page, guest, link);
  await tile(page, game).click();
  for (const p of [page, guest]) await button(p, "Ready").click();
  await expect(page.locator(".quiz-night")).toBeVisible();
  await late.goto(link);
  await button(late, "Ask to join").click();
  await expect(page.getByText("1 waiting to watch")).toBeVisible();
  await button(page, "Game menu").click();
  await button(page, "Let them in").click();
  await expect(late.locator(".quiz-night")).toBeVisible();
  await expect(late.locator(".quiz-night[data-phase=open] strong")).toHaveText("Watching", {
    timeout: 12000,
  });
  await expect(late.locator(".qn-option:enabled")).toHaveCount(0);
  await expect(guest.locator(".quiz-night[data-phase=ready]")).toBeVisible({ timeout: 11000 });
  await guest.locator(".qn-option").first().click();
  await expect(guest.locator(".quiz-night strong")).toHaveText("Answer locked · A");
  const question = await guest.locator(".qn-question").innerText();
  await guest.reload();
  await expect(guest.locator(".quiz-night strong")).toHaveText("Answer locked · A");
  await expect(guest.locator(".qn-question")).toHaveText(question);
  await Promise.all([guest.close(), late.close()]);
});
