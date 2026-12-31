import { expect, type Page, test } from "@playwright/test";
import { automaticResume, button, chooseAnother, create, enter, tile } from "./group-helpers";
import { capture, connect } from "./tv-capture";

async function picture(tv: Page, game: string) {
  for (const width of [1920, 1280]) {
    await tv.setViewportSize({ width, height: (width * 9) / 16 });
    await tv.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    });
    const fits = await tv.locator(".tv-field,.tv-panel,.tv-who,.tv button").evaluateAll(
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
    expect(fits).toBe(true);
  }
  await capture(tv, game);
}
async function frameTimes(tv: Page, game: string) {
  const cdp = await tv.context().newCDPSession(tv);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  const times = await tv.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const values: number[] = [];
        function next(t: number) {
          values.push(t);
          if (values.length >= 100) resolve(values);
          else requestAnimationFrame(next);
        }
        requestAnimationFrame(next);
      }),
  );
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  console.log(game, "6x RAF", stats(times));
}
type Sample = { tick: number; at: number };
type Probe = Window & { samples: Sample[] };
function monitor() {
  const samples: Sample[] = [];
  Object.assign(window, { samples });
  function take(raw: string) {
    const state = JSON.parse(raw).frame?.state;
    if (state?.phase === "playing") samples.push({ tick: state.tick, at: Date.now() });
  }
  const open = RTCPeerConnection.prototype.createDataChannel;
  RTCPeerConnection.prototype.createDataChannel = function (label, options) {
    const c = open.call(this, label, options);
    c.addEventListener("message", (e) => take(e.data));
    const send = c.send.bind(c);
    c.send = (data: unknown) => {
      if (typeof data === "string") take(data);
      Reflect.apply(send, c, [data]);
    };
    return c;
  };
  window.WebSocket = class extends WebSocket {
    constructor(url: string | URL) {
      super(url);
      window.addEventListener("lose-room", () => this.close(), { once: true });
    }
  };
}
function stats(times: number[]) {
  const gaps = times
    .slice(1)
    .map((t, i) => t - times[i]!)
    .sort((a, b) => a - b);
  return [
    times.length,
    ((times.at(-1)! - times[0]!) / gaps.length).toFixed(1),
    gaps[Math.floor(gaps.length * 0.95)],
  ];
}
async function timing(p: Page, n: number) {
  await p.waitForFunction((count) => (window as unknown as Probe).samples.length >= count, n);
  return p.evaluate((count) => (window as unknown as Probe).samples.slice(-count), n);
}
async function start(p: Page, q: Page, game: string) {
  await tile(p, game).click();
  for (const phone of [p, q]) await button(phone, "Ready").click({ timeout: 15000 });
  await expect(p.locator('.online-board[data-phase="playing"]')).toBeVisible({ timeout: 15000 });
}
test("Audience baseline without a TV", async ({ page: p, browser }) => {
  const q = await browser.newPage({ viewport: p.viewportSize() });
  const sent: string[] = [];
  p.on("websocket", (ws) =>
    ws.on("framesent", (e) => {
      if (String(e.payload).startsWith("tv:")) sent.push(String(e.payload));
    }),
  );
  for (const phone of [p, q]) await phone.addInitScript(monitor);
  await enter(p, q, await create(p));
  await start(p, q, "mini-soccer");
  for (const phone of [p, q])
    console.log("No TV", stats((await timing(phone, 60)).map((s) => s.at)));
  expect(sent).toEqual([]);
  await q.close();
});
for (const game of [
  "air-hockey",
  "mini-soccer",
  "circuit-cars",
  "pool-8",
  "carrom",
  "track-racers",
  "rock-paper-scissors",
]) {
  test("Audience follows " + game, async ({ page: p, browser }) => {
    const q = await browser.newPage({ viewport: p.viewportSize() }),
      tv = await browser.newPage();
    const sentAt = new Map<number, number>(),
      delays: number[] = [];
    const sent: string[] = [],
      received: string[] = [];
    p.on("websocket", (ws) =>
      ws.on("framesent", (e) => {
        if (String(e.payload).startsWith("tv:")) {
          const raw = String(e.payload).slice(3);
          sent.push(raw);
          sentAt.set(JSON.parse(raw).tick, Date.now());
        }
      }),
    );
    tv.on("websocket", (ws) =>
      ws.on("framereceived", (e) => {
        if (String(e.payload).includes('"picture"')) {
          const raw = String(e.payload);
          received.push(raw);
          const at = sentAt.get(JSON.parse(raw).frame.tick);
          if (at) delays.push(Date.now() - at);
        }
      }),
    );
    for (const phone of [p, q]) await phone.addInitScript(monitor);
    await enter(p, q, await create(p));
    await connect(tv, p);
    const live = tv.locator('.tv-live[data-game="' + game + '"]');
    const displayed = async () => Number(await live.getAttribute("data-tick"));
    await start(p, q, game);
    await expect(live).toHaveAttribute("data-phase", "playing");
    if (game === "rock-paper-scissors") {
      await p.getByTestId("rps-rock-p1").click();
      await expect(live).toContainText("Chosen");
      for (const messages of [sent, received]) {
        const frames = messages
          .map((raw) => JSON.parse(raw))
          .map((m) => m.frame ?? m)
          .filter((f) => f.view.locked[0] && !f.view.revealed);
        expect(frames.length).toBeGreaterThan(0);
        for (const frame of frames)
          expect(JSON.stringify(frame.view)).not.toMatch(/rock|paper|scissors|own|past/);
      }
      const measured = frameTimes(tv, game);
      await q.getByTestId("rps-scissors-p2").click();
      await measured;
      await expect(live.locator("[data-pick]")).toHaveCount(2);
      await picture(tv, game);
    } else {
      await expect(live.locator("svg").first()).toBeVisible();
      if (game === "pool-8" || game === "carrom") {
        await timing(p, 32);
        const idle = sent.map((s) => JSON.parse(s)).filter((f) => f.phase === "playing");
        expect(idle).toHaveLength(1);
        const piece = game === "pool-8" ? ".pool-ball--cue" : ".cr-striker";
        const shooter = idle[0].view.turn === "p1" ? p : q;
        const box = await shooter.locator(piece).boundingBox();
        if (!box) throw Error("No striker");
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2;
        await shooter.mouse.move(x, y);
        await shooter.mouse.down();
        await shooter.mouse.move(x + 4, y + 100, { steps: 6 });
        await expect(shooter.locator(".pool-aim,.cr-aim")).toBeVisible();
        await expect(live.locator(".pool-aim,.cr-aim,.cr-slider:visible")).toHaveCount(0);
        await shooter.mouse.up();
        await expect(live.locator('[data-stage="roll"]')).toBeVisible();
      }
      if (game === "track-racers" || game === "circuit-cars") {
        const box = await p.locator(".online-board").boundingBox();
        if (!box) throw Error("No board");
        await p.mouse.move(box.x + box.width / 2, box.y + box.height * 0.65);
        await p.mouse.down();
        await p.mouse.move(box.x + box.width / 2, box.y + box.height * 0.4, { steps: 5 });
      }
      await frameTimes(tv, game);
      await picture(tv, game);
      if (game === "air-hockey") {
        const before = await displayed();
        await p.mouse.move(100, 565);
        await p.mouse.down();
        await expect.poll(displayed).toBeGreaterThan(before);
      }
      await p.mouse.up();
    }
    const leader = await timing(p, game === "mini-soccer" ? 60 : 32);
    const guest = await timing(q, game === "mini-soccer" ? 60 : 32);
    const sample = await live.evaluate((el) => {
      const target = el.querySelector(
        "[data-testid=puck]>circle:last-child,.sc-ball,.cars-racer[data-testid=cars-me-p1],.pool-ball--cue,.cr-striker,[data-testid=car-p1-p1]",
      );
      return {
        tick: Number(el.getAttribute("data-tick")),
        x: Number(
          target?.getAttribute("cx") ??
            target?.getAttribute("data-x") ??
            target?.getAttribute("data-s"),
        ),
      };
    });
    const tick = sample.tick;
    const source = sent.map((raw) => JSON.parse(raw)).find((f) => f.tick === tick)?.view;
    expect(source).toBeDefined();
    if (game !== "rock-paper-scissors") {
      const expected =
        source.puck?.x ??
        source.ball?.x ??
        source.me?.x ??
        source.balls?.[0]?.x ??
        source.striker?.x ??
        source.cars?.p1.s;
      expect(Math.abs(expected - sample.x)).toBeLessThan(0.06);
    }
    const latest = JSON.parse(sent.at(-1)!);
    expect(Math.abs(latest.tick - tick)).toBeLessThan(30);
    if (source.stage === "roll" || game === "air-hockey" || game === "track-racers")
      expect(Math.abs(leader.at(-1)!.tick - tick)).toBeLessThan(30);
    const frames = sent.map((s) => JSON.parse(s)).filter((f) => f.phase === "playing");
    const moving = frames.filter((f) => f.view.stage === "roll");
    const measured = moving.length ? moving : frames;
    const rate = (60 * (measured.length - 1)) / (measured.at(-1).tick - measured[0].tick || 1);
    console.log(
      game,
      "relay ms median",
      delays.sort((a, b) => a - b)[Math.floor(delays.length / 2)],
      "phone gaps",
      stats(leader.map((s) => s.at)),
      stats(guest.map((s) => s.at)),
      "Hz",
      rate,
      "bytes/min",
      Math.round(
        (rate * 60 * measured.reduce((a, b) => a + JSON.stringify(b).length + 3, 0)) /
          measured.length,
      ),
      "ticks behind",
      leader.at(-1)!.tick - tick,
    );
    if (game === "rock-paper-scissors") {
      for (const round of [2, 3]) {
        await expect(live).toHaveAttribute("data-phase", "round-end");
        await expect(live).toHaveAttribute("data-phase", "countdown");
        await expect(live.locator(".tv-win")).toHaveText("Round " + round);
        await p.getByTestId("rps-rock-p1").click();
        await q.getByTestId("rps-scissors-p2").click();
        await expect(live.locator("[data-pick]")).toHaveCount(2);
      }
      await expect(live).toHaveAttribute("data-phase", "round-end");
      await expect(live.locator(".tv-win")).toHaveText("Sun wins");
      await tv.clock.install();
    }
    await tv.reload();
    await expect(live).toBeVisible();
    if (game === "rock-paper-scissors") {
      await expect(live.locator(".tv-win")).toHaveText("Sun wins");
      await expect(live.locator("[data-pick]")).toHaveCount(2);
      await tv.clock.fastForward(20001);
      await expect(tv.locator(".tv-list")).toBeVisible();
    }
    if (game === "mini-soccer") {
      const ball = live.locator(".sc-ball__body");
      await expect(ball).toHaveCSS("transition-duration", "0.1s, 0.1s");
      await tv.emulateMedia({ reducedMotion: "reduce" });
      await expect(ball).toHaveCSS("transition-duration", "0s");
      await p.evaluate(() => window.dispatchEvent(new Event("lose-room")));
      await automaticResume(p, q);

      await expect.poll(displayed).toBeGreaterThan(tick + 60);
      await chooseAnother(p);
      await expect(live).toHaveCount(0);
      await start(p, q, "carrom");
      await expect(tv.locator('.tv-live[data-game="carrom"] .cr-svg')).toBeVisible();
    }
    await q.close();
    await tv.close();
  });
}
