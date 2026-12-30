import { expect, type Page, test } from "@playwright/test";
import { button, chooseAnother, create, enter, tile } from "./group-helpers";
import { connect, picture } from "./tv-capture";

const plays = {
  "four-in-a-row": [3, 4, 4, 2, 3, 3, 5, 4, 2, 1],
  "super-tic-tac-toe": [36, 4, 37, 13, 38, 21, 33, 55, 10, 17],
  "dots-and-boxes": [0, 5, 30, 31, 1, 6, 32, 12, 37, 11, 36, 7, 38, 33],
  "bubble-nim": [0, 8, 14, 20, 25, 26, 27, 19, 13, 7],
  mancala: [0, 0, 1],
  reversi: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
};
type Game = keyof typeof plays;
async function start(p: Page, q: Page, tv: Page, slug: string) {
  await tile(p, slug).click();
  for (const phone of [p, q]) await button(phone, "Ready").click({ timeout: 15000 });
  await expect(tv.locator(`[data-game="${slug}"] .tv-phone`)).toHaveAttribute("data-move", "0");
  await expect(p.getByText("Your turn")).toBeVisible({ timeout: 15000 });
}
function target(p: Page, game: Game, n: number, seat: string) {
  switch (game) {
    case "four-in-a-row":
      return p.getByTestId(`fiar-col-${seat}-${n}`);
    case "super-tic-tac-toe":
      return p.getByTestId(`sttt-cell-${seat}-${Math.floor(n / 9)}-${n % 9}`);
    case "dots-and-boxes":
      return p.getByTestId(`dab-pick-${seat}-${n}`);
    case "bubble-nim":
      return p.getByTestId(`bn-btn-${seat}-${Math.floor(n / 6)}-${n % 6}`);
    case "mancala":
      return p.getByTestId(`mancala-tap-${seat}-${n}`);
    case "reversi":
      return p.locator('[aria-label$="playable"]').nth(n);
  }
}
async function position(page: Page, game: Game) {
  const selector = {
    "four-in-a-row": ".fiar-board [data-seat]",
    "super-tic-tac-toe": ".sttt-board [data-mark],.sttt-board [data-forced]",
    "dots-and-boxes": ".dab-board [data-drawer],.dab-board [data-owner]",
    "bubble-nim": ".bn-sheet [data-pressed]",
    mancala: ".mancala-board [data-stones]",
    reversi: ".rev-board .grid-cell,.tv-phone [data-mark]",
  }[game];
  return page.locator(selector).evaluateAll(
    (els, slug) =>
      els.map((el) => {
        if (slug === "reversi")
          return (
            el.getAttribute("data-mark") ??
            el.parentElement?.querySelector("[data-disc]")?.getAttribute("data-disc") ??
            "empty"
          );
        return [
          el.getAttribute("data-testid")?.split("-").slice(-2).join("-"),
          ...["seat", "mark", "forced", "drawer", "owner", "pressed", "stones"].map((k) =>
            el.getAttribute("data-" + k),
          ),
        ];
      }),
    game,
  );
}
for (const games of [
  ["four-in-a-row", "super-tic-tac-toe", "reversi"],
  ["mancala", "dots-and-boxes", "bubble-nim"],
] as const) {
  test(
    "Phone boards follow moves and game changes · " + games.join(", "),
    async ({ page: p, browser }) => {
      const q = await browser.newPage({ viewport: p.viewportSize() }),
        tv = await browser.newPage();
      await enter(p, q, await create(p));
      await connect(tv, p);
      const board = tv.locator(".tv-phone");
      for (const game of games) {
        if (game !== games[0]) await chooseAnother(p);
        await start(p, q, tv, game);
        const delays = [];
        for (const [i, n] of plays[game].entries()) {
          const first =
            (await tv.locator(".tv-who.tv-yellow .tv-avatar").getAttribute("data-seat")) === "1";
          const phone = first ? p : q;
          await expect(phone.getByText("Your turn")).toBeVisible();
          const cell = target(phone, game, n, first ? "p1" : "p2");
          await expect(cell).toBeEnabled();
          const at = Date.now();
          await cell.dispatchEvent("click");
          await expect(board).toHaveAttribute("data-move", String(i + 1));
          delays.push(Date.now() - at);
        }
        console.log(game, "tap to TV ms", delays.join(","));
        const expected = await position(tv, game);
        expect(expected.length).toBeGreaterThan(0);
        await expect.poll(() => position(p, game)).toEqual(expected);
        if (game === "four-in-a-row") {
          await tv.reload();
          await expect(board).toHaveAttribute("data-move", String(plays[game].length));
          expect(await position(tv, game)).toEqual(expected);
          await expect(board.locator(".fiar-fall")).toHaveCount(0);
          await tv.emulateMedia({ reducedMotion: "reduce" });
        }
        if (
          game === "reversi" ||
          game === "super-tic-tac-toe" ||
          game === "dots-and-boxes" ||
          game === "mancala"
        ) {
          const [label, red, blue] = {
            reversi: ["Discs", "7", "9"],
            "super-tic-tac-toe": ["Boards won", "1", "0"],
            "dots-and-boxes": ["Boxes", "1", "2"],
            mancala: ["Seeds stored", "1", "0"],
          }[game] as [string, string, string];
          await expect(tv.locator(".tv-caption span").last()).toHaveText(label);
          await expect(tv.locator(".tv-who strong")).toHaveText([red, blue]);
        }
        await picture(tv, game);
      }
      await Promise.all([q.close(), tv.close()]);
    },
  );
}
test("Phone boards keep Tic Tac Toe rounds and the winning line through confirmation", async ({
  page: p,
  browser,
}) => {
  const q = await browser.newPage(),
    tv = await browser.newPage();
  await enter(p, q, await create(p));
  await connect(tv, p);
  await start(p, q, tv, "tic-tac-toe");
  let move = 0;
  for (const round of [1, 2, 3]) {
    if (round > 1) move++;
    for (const cell of round === 2 ? [3, 0, 4, 1, 6, 2] : [0, 3, 1, 4, 2]) {
      const phone = cell < 3 ? p : q;
      await expect(phone.getByText("Your turn")).toBeVisible({ timeout: 12000 });
      await phone
        .getByTestId(`board-${phone === p ? "p1" : "p2"}-tap-${cell % 3}-${Math.floor(cell / 3)}`)
        .dispatchEvent("click");
      await expect(tv.locator(".tv-phone")).toHaveAttribute("data-move", String(++move));
      if (move === 4) {
        const marks = await p
          .locator(".ttt-board .grid-cell")
          .evaluateAll((els) =>
            els.map((el) =>
              el.parentElement?.querySelector(".ttt-mark--p1")
                ? "p1"
                : el.parentElement?.querySelector(".ttt-mark--p2")
                  ? "p2"
                  : "empty",
            ),
          );
        expect(
          await tv
            .locator(".tv-phone [data-mark]")
            .evaluateAll((els) => els.map((el) => el.getAttribute("data-mark"))),
        ).toEqual(marks);
        await picture(tv, "tic-tac-toe");
      }
    }
    await expect(tv.locator(".tv-phone line")).toHaveCount(1);
    await expect(tv.locator(".tv-who strong").first()).toHaveText(String(round));
  }
  await expect(tv.locator(".tv-win")).toHaveText("Sun wins");
  await expect(tv.locator(".tv-phone line")).toHaveCount(1);
  await tv.reload();
  await expect(tv.locator(".tv-win")).toHaveText("Sun wins");
  await expect(tv.locator(".tv-phone line")).toHaveCount(1);
  await picture(tv, "tic-tac-toe-result");
  for (const phone of [p, q]) await button(phone, "Rematch").click();
  await expect(q.getByText("Your turn")).toBeVisible({ timeout: 12000 });
  await expect(tv.locator(".tv-who.tv-yellow")).toContainText("Star");
  await q.getByTestId("board-p2-tap-1-1").dispatchEvent("click");
  await expect(tv.locator(".tv-phone .ttt-mark--p2")).toHaveCount(1);
  await Promise.all([q.close(), tv.close()]);
});
test("the leader loses its room socket while two peer moves continue, then catches up without another tap", async ({
  page: p,
  browser,
}) => {
  const q = await browser.newPage(),
    tv = await browser.newPage();
  const lost: number[] = [];
  let offline = false;
  let disconnect: () => void = () => {
    throw Error("No saved room socket");
  };
  await p.routeWebSocket(/\/signal\?lifecycle=/, (socket) => {
    const server = socket.connectToServer();
    disconnect = () => {
      offline = false;
      void socket.close();
      void server.close();
    };
    socket.onMessage((raw) => {
      if (!offline) return server.send(raw);
      const msg = JSON.parse(String(raw));
      if (msg.type === "progress") lost.push(msg.move);
    });
  });
  await enter(p, q, await create(p));
  await connect(tv, p);
  await start(p, q, tv, "tic-tac-toe");
  const board = tv.locator(".tv-phone");
  for (const [i, cell] of [0, 3, 1, 4, 2].entries()) {
    const phone = i % 2 ? q : p;
    await expect(phone.getByText("Your turn")).toBeVisible();
    if (i === 3) offline = true;
    await phone
      .getByTestId(`board-${phone === p ? "p1" : "p2"}-tap-${cell % 3}-${Math.floor(cell / 3)}`)
      .dispatchEvent("click");
    if (!offline) await expect(board).toHaveAttribute("data-move", String(i + 1));
  }
  await expect.poll(() => lost).toEqual([4, 5, 6]);
  await expect(board).toHaveAttribute("data-move", "3");
  disconnect();
  await expect(board).toHaveAttribute("data-move", "6", { timeout: 15000 });
  await expect(board).toHaveAttribute("data-round", "2");
  await expect(tv.locator(".tv-who strong")).toHaveText(["1", "0"]);
  await expect(q.getByText("Your turn")).toBeVisible({ timeout: 15000 });
  await q.getByTestId("board-p2-tap-1-1").dispatchEvent("click");
  await expect(board).toHaveAttribute("data-move", "7");
  await expect(board.locator("[data-last=true]")).toHaveAttribute("data-mark", "p2");
  await Promise.all([q.close(), tv.close()]);
});
test("a pass and a drawn result fit alongside long names", async ({ page }) => {
  const members = [1, 2, 3, 4, 5].map((seat) => ({
    seat,
    name: "W".repeat(19) + seat,
    online: true,
    ready: true,
    wins: 99,
  }));
  const cells = Array.from({ length: 64 }, (_, i) => (i % 2 ? "p1" : "p2"));
  const view = {
    board: { width: 8, height: 8, cells },
    turn: "p1",
    winner: null,
    counts: { p1: 32, p2: 32 },
    moves: 60,
    legal: [],
    last: 63,
    flipped: [62],
    passed: "p2",
  };
  const phone = {
    game: "reversi",
    board: { seats: [1, 2], move: 60, round: 1, scores: { p1: 0, p2: 0 }, view },
  };
  const base = {
    members,
    title: "W".repeat(24),
    game: "reversi",
    players: [1, 2],
    waiting: [3, 4, 5],
    paused: false,
  };
  await page.routeWebSocket("**/parties/tv", (socket) =>
    socket.send(JSON.stringify({ room: "a".repeat(64), secret: "b".repeat(64) })),
  );
  let draw: () => void = () => {
    throw Error("No TV connection");
  };
  await page.routeWebSocket(/\/signal\?version=/, (socket) => {
    const pass = {
      ...view,
      board: { ...view.board, cells: cells.map((v, i) => (i === 63 ? null : i === 61 ? "p2" : v)) },
      moves: 59,
      counts: { p1: 30, p2: 33 },
      legal: [63],
      last: 59,
      flipped: [58],
    };
    const live = { ...phone, board: { ...phone.board, move: 59, view: pass } };
    socket.onMessage(() =>
      socket.send(JSON.stringify({ ...base, live: true, turn: 1, phone: live })),
    );
    draw = () => {
      Object.assign(view, { passed: null, winner: "draw" });
      socket.send(
        JSON.stringify({
          ...base,
          live: false,
          turn: null,
          last: { game: "reversi", players: [1, 2], remaining: 20000, winner: null, phone },
        }),
      );
    };
  });
  await page.goto("/tv");
  await expect(page.locator(".tv-board-note")).toContainText("Opponent passes");
  await expect(page.locator(".tv-who.tv-yellow")).toContainText(members[0]!.name);
  await picture(page, "reversi-pass");
  draw();
  await expect(page.locator(".tv-win")).toHaveText("Draw");
  await expect(page.locator(".tv-who strong")).toHaveText(["32", "32"]);
  await picture(page, "reversi-draw");
});
