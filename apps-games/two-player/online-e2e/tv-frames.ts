import { expect, test, type WebSocketRoute } from "@playwright/test";
import { liveGames, play } from "../test/stream-match";
import { button, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";

test("TV draws sampled games through the result on both displays", async ({ page }) => {
  let socket: WebSocketRoute | undefined;
  let serial = 0;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("Invalid keyframe")) errors.push(m.text());
  });
  await page.routeWebSocket(/.*/, (ws) => {
    socket = ws;
    ws.send(JSON.stringify({ code: "ABCDEF" }));
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tv");
  await page.locator(".tv-qr").waitFor();
  const players = [1, 2];
  const members = ["Sun", "Moon"].map((name, i) => ({
    name,
    seat: i + 1,
    wins: 0,
    online: true,
    ready: true,
  }));
  for (const game of liveGames) {
    const { middle, final, bytes } = await play(game);
    console.log(game, bytes, "bytes/min");
    const stream = (++serial).toString(16).padStart(64, "0");
    for (const sample of [middle, final]) {
      const live = sample === middle;
      const last = live
        ? undefined
        : {
            game,
            players,
            winner: sample.winner === "p1" ? "Sun" : sample.winner === "p2" ? "Moon" : null,
            remaining: 20000,
          };
      if (!socket) throw Error("Missing TV socket");
      socket.send(
        JSON.stringify({
          game,
          title: "Sun & Moon",
          stream,
          members,
          players,
          waiting: [],
          live,
          paused: false,
          turn: null,
          last,
        }),
      );
      socket.send(
        JSON.stringify({
          type: "picture",
          frame: { ...sample, matchId: stream },
          serial: ++serial,
        }),
      );
      const field = page.locator(`.tv-live[data-game="${game}"][data-phase="${sample.phase}"]`);
      await expect(field.locator(".tv-field svg:visible").first(), game).toBeVisible();
      if (!live) await expect(field.locator(".tv-win")).toHaveText(/wins|Draw/);
      for (const width of [1920, 1280]) {
        await page.setViewportSize({ width, height: (width * 9) / 16 });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise<void>((r) =>
            requestAnimationFrame(() => requestAnimationFrame(() => r())),
          );
        });
        const fit = await field.locator(".tv-field,.tv-panel,.tv-who,header button").evaluateAll(
          (nodes) =>
            nodes.length >= 5 &&
            nodes.every((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.left >= 0.05 * innerWidth &&
                r.right <= 0.95 * innerWidth &&
                r.top >= 0.05 * innerHeight &&
                r.bottom <= 0.95 * innerHeight
              );
            }),
        );
        expect(fit, game).toBe(true);
        await expect(
          field.locator(
            ".tv-field :is(button,input,[role=button],[role=slider],.duo-hud,[data-testid^=hint-],.fh-btn,.tank-seat__sticks,.rag__zones,.pd__pad,.sf-ring,.pt-gizmo,.cd-bars,.ham-box,.tt__pads,.rd-hints,.bm-pad,.rr-aim,.fs__clock,.hd__bar,.fr__hud,.fish__gaplabel,.mg-flower,[data-testid=power-bar],[data-testid=landing-marker]):visible",
          ),
        ).toHaveCount(0);
        expect(errors, game).toEqual([]);
      }
      if (game === "flip-runner") {
        const fills = await field
          .locator(".fr-body")
          .evaluateAll((els) => els.map((el) => getComputedStyle(el).fill));
        expect(fills).toHaveLength(2);
        expect(fills[0]).not.toBe(fills[1]);
      }
      if (game === "rag-kick") {
        const own = await field.getByTestId("rag-goal-own").boundingBox();
        const rival = await field.getByTestId("rag-goal-rival").boundingBox();
        if (!own || !rival) throw Error("Missing Rag Kick goal");
        expect(own.x).toBeLessThan(rival.x);
      }
      if ("active" in sample.view && sample.view.phase === "turn" && live) {
        const current = field.locator(".tv-who[data-turn=true]");
        await expect(current).toContainText(sample.view.active === "p1" ? "Sun" : "Moon");
      }
      if (live) await capture(page, game);
      if (live && game === "cab-dash") {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        for (const tick of [sample.tick + 6, sample.tick + 12]) {
          socket.send(
            JSON.stringify({
              type: "picture",
              frame: { ...sample, tick, matchId: stream },
              serial: ++serial,
            }),
          );
          await expect(field).toHaveAttribute("data-tick", String(tick));
        }
        await page.emulateMedia({ reducedMotion: "reduce" });
        expect(errors).toEqual([]);
      }
    }
  }
});

for (const game of [
  "bullseye-bow",
  "court-hop",
  "tank-duel",
  "table-tennis",
  "spot-kicks",
  "flip-runner",
  "flick-soccer",
]) {
  test("Two phones share " + game + " on TV", async ({ page: p, browser }) => {
    const q = await browser.newPage({ viewport: p.viewportSize() }),
      tv = await browser.newPage();
    await enter(p, q, await create(p));
    await connect(tv, p);
    await tile(p, game).click();
    for (const phone of [p, q]) await button(phone, "Ready").click();
    const field = tv.locator(`.tv-live[data-game="${game}"][data-phase=playing]`);
    await expect(field.locator("svg:visible").first()).toBeVisible();
    const tick = async () => Number(await field.getAttribute("data-tick"));
    const before = await tick();
    if (game === "spot-kicks") {
      await p.mouse.move(190, 500);
      await p.mouse.down();
      await p.mouse.move(110, 380, { steps: 5 });
      await p.mouse.up();
      await expect(field).toContainText("Locked");
      await expect(field.getByTestId("keeper-p1")).toHaveAttribute("data-dive", "none");
    }
    if (game === "flip-runner")
      await expect(field.locator(".tv-lane:has(svg:visible)")).toHaveCount(2);
    if (game === "flick-soccer") {
      await expect(field.locator(".fs-disc")).toHaveCount(10);
      for (const disc of await field.locator(".fs-disc").all())
        await expect(disc).toHaveCSS("opacity", "1");
      const board = await p.locator(".online-board").boundingBox();
      if (!board) throw Error("No board");
      for (const phone of [p, q])
        for (const y of [0.6, 0.65, 0.7, 0.75, 0.8]) {
          await phone.mouse.move(board.x + board.width / 2, board.y + board.height * y);
          await phone.mouse.down();
          await phone.mouse.move(board.x + board.width / 2, board.y + board.height * (y + 0.15), {
            steps: 4,
          });
          await phone.mouse.up();
        }
    }
    if (game === "tank-duel") {
      await p.mouse.move(80, 480);
      await p.mouse.down();
      await p.mouse.move(100, 400, { steps: 5 });
      await expect.poll(tick).toBeGreaterThan(before);
      await p.mouse.up();
    }
    if (game === "bullseye-bow") {
      const shooter = await field.locator(".tv-who[data-turn=true]").innerText();
      const phone = shooter.includes("Sun") ? p : q;
      const board = await phone.locator(".online-board").boundingBox();
      if (!board) throw Error("No board");
      await phone.mouse.move(board.x + board.width / 2, board.y + board.height * 0.45);
      await phone.mouse.down();
      await phone.mouse.move(board.x + board.width * 0.65, board.y + board.height * 0.7, {
        steps: 5,
      });
      await expect(field.locator("[data-testid^=sight]")).toHaveCount(0);
      await phone.mouse.up();
    }
    await expect.poll(tick).toBeGreaterThan(before);
    await expect(q.locator(".online-board")).toBeVisible();
    await q.close();
    await tv.close();
  });
}
