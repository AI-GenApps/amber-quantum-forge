import { publicBoard } from "@repo/duo-protocol/tv";
import { core as chase } from "@web-games/two-player-core/games/1-card-chase";
import { type core as dash, routeOf } from "@web-games/two-player-core/games/6-wall-dash";
import { type core as backgammon, pipCount } from "@web-games/two-player-core/games/26-backgammon";
import { core as flip } from "@web-games/two-player-core/games/35-pair-flip";
import { core as bloom } from "@web-games/two-player-core/games/64-dot-bloom";
import { core as sheet } from "@web-games/two-player-core/games/89-dice-sheet-2";
import { core as box } from "@web-games/two-player-core/games/92-shut-the-box";
import { project, type Round } from "./table";

export type Highlight = {
  landing?: number | "off";
  scored?: { seat: "p1" | "p2"; row: number };
  changed?: number;
  shut?: { seat: "p1" | "p2"; tiles: number[] };
};

export function screen(t?: Round) {
  if (!t) return;
  const { game, seq, state, highlight } = t;
  switch (game) {
    case "chess":
    case "checkers":
      return publicBoard.parse(project(t, t.seats[0]!).view);
    case "pair-flip": {
      const s = state as ReturnType<typeof flip.init>;
      const { cards, pairs } = flip.view(s, "p1");
      const recent = s.history.slice(s.first === null ? -2 : -1).map((r) => r.pos);
      return publicBoard.parse({ game, seq, cards, recent, scores: pairs });
    }
    case "card-chase": {
      const s = state as ReturnType<typeof chase.init>;
      const { pawns, shown, shownBy, phase, extra, deckLeft, last, discard } = chase.view(s, "p1");
      return publicBoard.parse({
        game,
        seq,
        pawns,
        shown,
        shownBy,
        phase,
        extra,
        deckLeft,
        last,
        played: discard.slice(-3),
        scores: chase.score!(s),
      });
    }
    case "wall-dash": {
      const s = state as ReturnType<typeof dash.init>;
      const { pawns, walls, wallsLeft, last } = s;
      return publicBoard.parse({
        game,
        seq,
        pawns,
        walls,
        wallsLeft,
        last,
        scores: { p1: routeOf(s, "p1"), p2: routeOf(s, "p2") },
      });
    }
    case "dot-bloom": {
      const s = state as ReturnType<typeof bloom.init>;
      const { owner, dots, last, waves } = s;
      return publicBoard.parse({
        game,
        seq,
        owner,
        dots,
        last,
        bursts: waves.flat().length,
        scores: bloom.score!(s),
      });
    }
    case "backgammon": {
      const s = state as ReturnType<typeof backgammon.init>;
      const { points, bar, remaining, roll, off } = s;
      return publicBoard.parse({
        game,
        seq,
        points,
        bar,
        remaining,
        roll,
        scores: off,
        pips: { p1: pipCount(s, "p1"), p2: pipCount(s, "p2") },
        landing: highlight?.landing ?? null,
      });
    }
    case "dice-sheet-2": {
      const { dice, held, rollsLeft, rolled, sheets, totals } = sheet.view(
        state as ReturnType<typeof sheet.init>,
        "p1",
      );
      return publicBoard.parse({
        game,
        seq,
        dice,
        held,
        rollsLeft,
        rolled,
        sheets,
        scores: totals,
        scored: highlight?.scored ?? null,
        changed: highlight?.changed ?? null,
      });
    }
    case "shut-the-box": {
      const s = state as ReturnType<typeof box.init>;
      const { open, dice, stuck, phase } = s;
      return publicBoard.parse({
        game,
        seq,
        open,
        dice,
        stuck,
        phase,
        scores: box.score!(s),
        shut: highlight?.shut ?? null,
      });
    }
  }
}
