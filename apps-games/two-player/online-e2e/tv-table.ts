import { expect, type Locator, type Page, test } from "@playwright/test";
import { type Audience, tvFrame } from "@repo/duo-protocol/tv";
import { subsetsSumming } from "@web-games/two-player-core/games/92-shut-the-box";
import { button, chooseAnother, create, enter, tile } from "./group-helpers";
import { connect, picture } from "./tv-capture";

async function tap(el: Locator) {
  await expect
    .poll(() =>
      el.evaluateAll((nodes) => {
        const [button] = nodes;
        if (
          nodes.length !== 1 ||
          !(button instanceof HTMLButtonElement) ||
          button.matches(":disabled")
        )
          return false;
        button.click();
        return true;
      }),
    )
    .toBe(true);
}
const attrs = (el: Locator, key: string) =>
  el.evaluateAll((els, k) => els.map((e) => e.getAttribute("data-" + k)), key);
async function play(p: Page, seat: string, v: Audience, memory: Map<number, number>) {
  const key = (name: string) => p.getByTestId(name + "-" + seat);
  const n = v.seq;
  switch (v.game) {
    case "wall-dash": {
      if (n < 2) {
        if ((await key("wd").getAttribute("data-mode")) !== "wall")
          await p.getByTestId("wd-mode-" + seat + "-wall").click();
        await expect(key("wd")).toHaveAttribute("data-mode", "wall");
        const rect = await p.locator(".wd-cell").nth(15).boundingBox();
        if (!rect) throw Error("No board");
        await p.mouse.click(rect.x + rect.width, rect.y + rect.height);
      } else
        await p
          .getByTestId("wd-board-" + seat + "-step-" + [38, 10, 31, 17, 24][n - 2])
          .dispatchEvent("click");
      break;
    }
    case "dot-bloom": {
      const cell = [17, 16, 16, 16, 18, 18, 18, 21, 15][Math.floor(n / 2)]!;
      await tap(p.getByTestId("bd-btn-" + seat + "-" + (seat === "p1" ? cell : 24 - cell)));
      break;
    }
    case "backgammon": {
      await p.locator(".room-field").evaluate((root, seq) => {
        if (root.getAttribute("data-move") !== String(seq)) return;
        const game = root.querySelector(".bg");
        const offer = game
          ?.querySelector(".bg-offer")
          ?.getAttribute("data-testid")
          ?.replace("offer", "key");
        const target = offer
          ? game?.querySelector<HTMLButtonElement>('[data-testid="' + offer + '"]')
          : game?.querySelector<HTMLButtonElement>(".bg__key, .bg-roll:enabled");
        target?.click();
      }, n);
      break;
    }
    case "dice-sheet-2": {
      if (n === 13) await tap(p.getByTestId("ds-die-" + seat + "-0"));
      else {
        if (v.rolled && n < 13) {
          const row = Math.floor(n / 4);
          await tap(p.getByTestId("ds-row-" + seat + "-" + row));
          await expect(key("ds-roll")).toHaveAttribute("data-mode", "score");
        }
        await tap(key("ds-roll"));
      }
      break;
    }
    case "shut-the-box": {
      if (v.phase === "roll") await key("roll").click();
      else {
        const tiles = subsetsSumming(
          v.open[seat === "p1" ? "p1" : "p2"],
          v.dice![0]! + v.dice![1]!,
        ).at(-1)!;
        await expect(key("sb-sum")).toHaveText("0 / " + (v.dice![0]! + v.dice![1]!));
        for (const tile of tiles) {
          const button = p.getByTestId("tile-" + seat + "-" + tile);
          await button.click();
          await expect(button).toHaveAttribute("aria-pressed", "true");
        }
        await key("shut").click();
      }
      break;
    }
    case "pair-flip": {
      const down = [...memory.keys()].filter((i) => v.cards[i]?.state === "down");
      const up = v.cards.find((c) => c.state === "up");
      const pos =
        n < 12
          ? n
          : (down.find((i) =>
              up?.state === "up"
                ? memory.get(i) === up.symbol
                : down.some((j) => j !== i && memory.get(i) === memory.get(j)),
            ) ?? v.cards.findIndex((c, i) => c.state === "down" && !memory.has(i)));
      await tap(p.getByTestId("card-" + seat + "-" + pos));
      break;
    }
    case "card-chase": {
      if (v.phase === "draw") await key("cc-deck").dispatchEvent("click");
      // Look and tap in one step: a lone move plays itself, so the pawn can vanish in between.
      else
        await p.locator(".room-field").evaluate((root, seq) => {
          if (root.getAttribute("data-move") !== String(seq)) return;
          const pawn =
            root.querySelector(".cc-pawn[data-target=true] [role=button]") ??
            root.querySelector(".cc-pawn[data-movable=true] [role=button]");
          pawn?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }, n);
      break;
    }
  }
}
async function match(p: Page, tv: Page, v: Audience) {
  switch (v.game) {
    case "pair-flip":
      expect(await attrs(tv.locator(".public-board [data-state]"), "state")).toEqual(
        v.cards.map((c) => c.state),
      );
      await expect
        .poll(() => attrs(p.locator(".pf__card"), "symbol"))
        .toEqual(v.cards.map((c) => (c.state === "down" ? null : String(c.symbol))));
      break;
    case "card-chase":
      expect(await attrs(tv.locator("[data-progress]"), "progress")).toEqual(
        [...v.pawns.p1, ...v.pawns.p2].map(String),
      );
      await expect
        .poll(() => attrs(p.locator('[data-testid^="cc-pawn-p1-mine-"]'), "progress"))
        .toEqual(v.pawns.p1.map(String));
      await expect(p.getByTestId("cc-left-p1")).toHaveText(v.deckLeft + " left");
      break;
    case "wall-dash":
      expect(await attrs(tv.locator("[data-pawn]"), "pawn")).toEqual([
        String(v.pawns.p1),
        String(v.pawns.p2),
      ]);
      await expect(p.locator(".wd-board [data-by]")).toHaveCount(v.walls.length);
      break;
    case "backgammon":
      expect(await attrs(tv.locator("[data-point]"), "point")).toEqual(v.points.map(String));
      for (const [i, n] of v.points.entries())
        if (n)
          await expect(p.getByTestId("bg-stack-p1-" + i)).toHaveAttribute(
            "data-count",
            String(Math.abs(n)),
          );
      break;
    case "dot-bloom":
      expect(await attrs(tv.locator("[data-dots]"), "dots")).toEqual(v.dots.map(String));
      await expect
        .poll(() => attrs(p.locator(".bd-board [data-dots]"), "dots"))
        .toEqual(v.dots.map(String));
      break;
    case "dice-sheet-2":
      expect(await attrs(tv.locator("[data-die]"), "die")).toEqual(v.dice.map(String));
      await expect(p.getByTestId("ds-die-p1-0")).toHaveAttribute("aria-label", /held/);
      await expect(p.locator(".ds-row[data-state=filled]")).toHaveCount(3);
      break;
    case "shut-the-box":
      await expect(tv.locator("[data-open=true]")).toHaveCount(v.open.p1.length + v.open.p2.length);
      await expect(p.locator(".sb-tile--shut")).toHaveCount(12 - v.open.p1.length);
      break;
  }
}
for (const games of [
  ["wall-dash", "dot-bloom", "pair-flip"],
  ["backgammon", "dice-sheet-2", "shut-the-box"],
  ["card-chase"],
] as const) {
  test("Worker boards · " + games.join(", "), async ({ page: p, browser }) => {
    const q = await browser.newPage({ viewport: p.viewportSize() }),
      watch = await browser.newPage({ viewport: p.viewportSize() }),
      tv = await browser.newPage();

    const link = await create(p);
    for (const phone of [q, watch]) await enter(p, phone, link);
    const frames: string[] = [];
    tv.on("websocket", (socket) => {
      if (socket.url().includes("/signal?"))
        socket.on("framereceived", (e) => frames.push(String(e.payload)));
    });
    await connect(tv, p);
    const board = tv.locator(".public-board>svg");
    const current = () => {
      const f = tvFrame.parse(JSON.parse(frames.at(-1)!));
      const v = f.board ?? f.last?.board;
      if (!v || !("game" in v)) throw Error("Missing public position");
      return { v, turn: f.turn };
    };
    for (const game of games) {
      if (game !== games[0]) await chooseAnother(p);
      await tile(p, game).click();
      for (const phone of [p, q]) await button(phone, "Ready").click({ timeout: 15000 });
      await expect(board).toHaveAttribute("aria-label", game + " board");
      await expect(board).toHaveAttribute("data-move", "0");
      await expect(watch.locator(".public-board>svg")).toHaveAttribute(
        "aria-label",
        game + " board",
      );
      const limit = {
        "wall-dash": 7,
        "dot-bloom": 18,
        "pair-flip": 16,
        backgammon: 8,
        "dice-sheet-2": 15,
        "shut-the-box": 60,
        "card-chase": 16,
      }[game];
      const memory = new Map<number, number>();
      let captured = false;
      for (let n = 0; n < limit || (game === "card-chase" && !captured); n++) {
        const { v, turn } = current();
        if (turn === null) break;
        const phone = turn === 1 ? p : q,
          seat = turn === 1 ? "p1" : "p2";
        await expect(phone.locator("[data-live=true]")).toBeVisible();
        await expect(phone.locator(".room-field")).toHaveAttribute("data-move", String(n));
        await expect(tv.locator(".tv-who.tv-yellow")).toContainText(turn === 1 ? "Sun" : "Star");
        if (game === "card-chase" || game === "backgammon" || (game === "wall-dash" && n < 2)) {
          await expect
            .poll(
              async () => {
                if (current().v.seq === n) await play(phone, seat, v, memory);
                return current().v.seq;
              },
              { intervals: [50, 100, 150] },
            )
            .toBeGreaterThan(n);
          n = current().v.seq - 1;
        } else await play(phone, seat, v, memory);
        await expect(board).toHaveAttribute("data-move", String(n + 1));
        const after = current().v;
        if (after.game === "pair-flip")
          after.cards.forEach((c, i) => {
            if (c.state !== "down") memory.set(i, c.symbol);
          });
        await expect(tv.locator(".tv-who strong")).toHaveText([
          String(after.scores.p1),
          String(after.scores.p2),
        ]);
        if (game === "pair-flip" && n === 4) {
          await tv.reload();
          await expect(board).toHaveAttribute("data-move", "5");
          expect(current().v).toEqual(after);
        }
        if (
          after.game === "shut-the-box"
            ? after.phase === "roll" &&
              after.shut !== null &&
              (!captured || after.open.p2.length < 12)
            : n >= limit - 1 && (after.game !== "card-chase" || after.phase === "draw")
        ) {
          await match(p, tv, after);
          await tv.emulateMedia({ reducedMotion: "reduce" });
          await expect(watch.locator(".public-board>svg")).toHaveAttribute(
            "data-move",
            String(n + 1),
          );
          await picture(tv, game);
          captured = true;
        }
      }
      if (game === "shut-the-box") {
        await expect(tv.locator(".tv-win")).toBeVisible();
        await tv.reload();
        await expect(tv.locator(".tv-win")).toBeVisible();
        await expect(board).toHaveAttribute("aria-label", game + " board");
      }
      expect(captured).toBe(true);
    }
    expect(frames.length).toBeGreaterThan(10);
    for (const raw of frames) {
      expect(raw).not.toMatch(
        /"(layout|history|seed|deck|hand|draws|rng|order|future|preview|id)":/,
      );
      const f = tvFrame.parse(JSON.parse(raw));
      const b = f.board ?? f.last?.board;
      if (b && "game" in b && b.game === "pair-flip") {
        for (const [pos, c] of b.cards.entries()) {
          if ((b.seq <= 12 && pos >= b.seq) || (!b.recent.includes(pos) && c.state !== "claimed"))
            expect(c).toEqual({ state: "down" });
        }
      }
    }
    await Promise.all([q, watch, tv].map((p) => p.close()));
  });
}
