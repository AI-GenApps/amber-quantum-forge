import { isPhoneBoard } from "@repo/duo-protocol/games";
import type { SavedCommand } from "@repo/duo-protocol/saved-party";
import { type PhoneBoard, phoneBoard } from "@repo/duo-protocol/tv";
import { createRng } from "@web-games/kit/rng";
import { core as superTic } from "@web-games/two-player-core/games/9-super-tic-tac-toe";
import { core as tic } from "@web-games/two-player-core/games/33-tic-tac-toe";
import { core as nim } from "@web-games/two-player-core/games/55-bubble-nim";
import { core as mancala } from "@web-games/two-player-core/games/58-mancala";
import { core as dots } from "@web-games/two-player-core/games/84-dots-and-boxes";
import { core as reversi } from "@web-games/two-player-core/games/90-reversi";
import { core as four } from "@web-games/two-player-core/games/103-four-in-a-row";
import { firstSeatOf, type GameCore, leader } from "@web-games/two-player-core/match";
import type { Saved } from "./saved-state";
import { consistent } from "./tv-position";

const games = {
  "tic-tac-toe": tic,
  "four-in-a-row": four,
  "super-tic-tac-toe": superTic,
  reversi,
  mancala,
  "dots-and-boxes": dots,
  "bubble-nim": nim,
};
function initial(game: PhoneBoard["game"], seats: number[], blueStarts = false, round = 1) {
  const view = games[game].init({
    firstSeat: firstSeatOf(blueStarts ? "p2" : "p1", round),
    round,
    seed: 0,
    rng: createRng(0),
    mode: "friend",
    level: null,
    options: {},
  });
  return phoneBoard.parse({
    game,
    board: { seats, round, move: 0, scores: { p1: 0, p2: 0 }, view },
  });
}
export function currentPhone(s: Saved) {
  const a = s.active;
  if (!a || !isPhoneBoard(a.game)) return;
  const prev = a.feed?.value;
  return prev && prev.game !== "snakes-ladders"
    ? prev
    : initial(
        a.game,
        a.playerIds.map((id) => s.members.find((m) => m.id === id)!.seat),
        a.blueStarts,
      );
}
function action(next: PhoneBoard, old: PhoneBoard) {
  switch (next.game) {
    case "tic-tac-toe":
      return {
        cell:
          old.game === "tic-tac-toe"
            ? next.board.view.board.cells.findIndex((v, i) => v !== old.board.view.board.cells[i])
            : -1,
      };
    case "four-in-a-row":
      return { column: next.board.view.last?.x };
    case "reversi":
      return { cell: next.board.view.last };
    case "super-tic-tac-toe":
      return next.board.view.last;
    case "dots-and-boxes":
      return { line: next.board.view.last };
    case "mancala":
      return { pit: next.board.view.last?.pit };
    case "bubble-nim": {
      const l = next.board.view.last;
      return l && { row: l.row, from: l.from, to: l.to };
    }
  }
}
function outcome({ game, board: { view, scores, round } }: PhoneBoard) {
  const config = games[game].match;
  return view.winner &&
    (round === config.maxRounds || Math.max(scores.p1, scores.p2) >= config.pointsToWin!)
    ? leader(scores)
    : null;
}
function advance(old: PhoneBoard, next: PhoneBoard, blueStarts = false) {
  const { game, board: b } = old;
  const n = next.board;
  if (game !== next.game || n.move <= b.move || outcome(old)) return;
  if (n.move > b.move + 1) {
    const { maxRounds, pointsToWin } = games[game].match;
    const skipped = n.round - b.round - Number(!!b.view.winner);
    const red = n.scores.p1 - Number(n.view.winner === "p1");
    const blue = n.scores.p2 - Number(n.view.winner === "p2");
    if (
      skipped < 0 ||
      n.round > maxRounds! ||
      red < b.scores.p1 ||
      blue < b.scores.p2 ||
      red + blue > b.scores.p1 + b.scores.p2 + skipped ||
      Math.max(red, blue) >= pointsToWin! ||
      !consistent(next, blueStarts)
    )
      return;
    return { lastCell: next.game === "tic-tac-toe" ? next.board.lastCell : undefined };
  }
  let view: unknown;
  const scores = { ...b.scores };
  const round = b.round + Number(!!b.view.winner);
  let lastCell: number | undefined;
  if (b.view.winner) view = initial(game, b.seats, blueStarts, round).board.view;
  else {
    const core: Pick<GameCore<unknown, unknown>, "isLegal" | "apply"> = games[game];
    const move = action(next, old);
    if (!move || !core.isLegal(b.view, b.view.turn, move)) return;
    view = core.apply(b.view, b.view.turn, move, { rng: createRng(0) });
    if (game === "tic-tac-toe" && "cell" in move) lastCell = move.cell ?? undefined;
    const winner = next.board.view.winner;
    if (winner && winner !== "draw") scores[winner]++;
  }
  const expected = phoneBoard.safeParse({
    game,
    board: {
      seats: b.seats,
      move: b.move + 1,
      view,
      scores,
      round,
      ...(next.game === "tic-tac-toe" && next.board.lastCell !== undefined ? { lastCell } : {}),
    },
  });
  if (expected.success && JSON.stringify(expected.data) === JSON.stringify(next))
    return { lastCell };
}
export function finalPhone(s: Saved, winnerId: string | null) {
  const f = s.finished;
  if (!f?.phone || !f.players) return;
  const winner = outcome(f.phone);
  if (winner && winnerId === (winner === "draw" ? null : f.players[winner === "p1" ? 0 : 1]))
    return f.phone;
}
export function acceptPhone(
  s: Saved,
  member: string,
  c: Extract<SavedCommand, { type: "progress" | "finish" }>,
  feed: PhoneBoard,
  now: number,
) {
  const { board: b, game } = feed;
  const ids = b.seats.map((n) => s.members.find((m) => m.seat === n)?.id);
  if (ids[0] !== member || !ids[1]) return false;
  if (c.type === "finish") {
    const f = s.finished;
    const winner = outcome(feed);
    if (
      !f ||
      f.matchId !== c.matchId ||
      c.game !== game ||
      !winner ||
      f.players?.join() !== ids.join() ||
      c.winnerId !== (winner === "draw" ? null : ids[winner === "p1" ? 0 : 1])
    )
      return false;
    const prior = f.phone ?? initial(game, b.seats, f.blueStarts);
    if (JSON.stringify(prior) === JSON.stringify(feed)) return true;
    const update = advance(prior, feed, f.blueStarts);
    if (!update) return false;
    f.phone = feed;
    f.lastCell = update.lastCell;
    return true;
  }
  const a = s.active;
  if (
    !a ||
    a.game !== game ||
    s.selected !== game ||
    s.phase !== "playing" ||
    a.playerIds.join() !== ids.join() ||
    a.matchId !== c.matchId ||
    c.move !== b.move
  )
    return false;
  const prior = currentPhone(s);
  const update = prior && advance(prior, feed, a.blueStarts);
  if (!update) return false;
  const next = Math.max(now, a.feed?.next ?? 0);
  const publish = next <= now + 300;
  a.feed = {
    value: feed,
    next: publish ? next + 100 : next,
    ...(publish ? {} : { pending: next - 300 }),
  };
  a.lastCell = update.lastCell;
  return publish;
}
