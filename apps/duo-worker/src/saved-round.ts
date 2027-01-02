import { isTurnless } from "@repo/duo-protocol/games";
import { buildDeck, type Card, cardKey } from "@web-games/two-player-core/games/1-card-chase";
import { FLEET_LENGTHS } from "@web-games/two-player-core/games/96-fleet-hunt";
import { DEALS, type DominoesState, TILES } from "@web-games/two-player-core/games/122-dominoes";
import {
  COLORS,
  DECK,
  DEALS as TINT_DEALS,
  type TintState,
} from "@web-games/two-player-core/games/123-tint-twist";
import { CELLS, type GomokuState } from "@web-games/two-player-core/games/124-gomoku";
import { SETS, type TrucoState } from "@web-games/two-player-core/games/127-truco";
import type { RummyState } from "@web-games/two-player-core/games/128-rummy";
import {
  ludoMoves,
  validCharades,
  validEights,
  validHousie,
  validImpostor,
  validQuiz,
  validSketch,
} from "@web-games/two-player-core/room";
import { cores, project, type Round } from "./table";

const cardsKey = (cards: Card[]) => cards.map(cardKey).sort().join(",");
const deckKey = cardsKey(buildDeck());

function validPoker(t: Extract<Round, { game: "poker" }>) {
  const p = t.state;
  if (
    !Array.isArray(p.players) ||
    p.players.length !== t.seats.length ||
    p.dealer < 0 ||
    p.dealer >= p.players.length ||
    p.lastSeat < -1 ||
    p.lastSeat >= p.players.length ||
    p.players.reduce((n, v) => n + v.chips + (p.settled ? 0 : v.paid), 0) !==
      1000 * t.seats.length ||
    (!p.settled && (p.players[p.turn]?.folded || !p.players[p.turn]?.chips)) ||
    p.settled !== (t.turn === null) ||
    (p.settled ? p.turn !== -1 : t.seats[p.turn] !== t.turn) ||
    !Array.isArray(p.deck) ||
    !Array.isArray(p.board) ||
    ![0, 3, 4, 5].includes(p.board.length) ||
    p.solo !== false ||
    p.limit !== 1 ||
    p.hand !== 1 ||
    ![p.dealer, p.price, p.raise, p.wait, p.serial, p.lastSeat, p.level].every(Number.isSafeInteger)
  )
    return false;
  if (
    !p.players.every(
      (v, i) =>
        v.name === String(t.seats[i]) &&
        Array.isArray(v.cards) &&
        v.cards.length === 2 &&
        Number.isSafeInteger(v.acted) &&
        Number.isSafeInteger(v.bet) &&
        typeof v.last === "string",
    )
  )
    return false;
  const cards = [...p.deck, ...p.board, ...p.players.flatMap((v) => v.cards)];
  if (
    cards.length !== 52 - (p.board.length ? p.board.length - 2 : 0) ||
    new Set(cards).size !== cards.length ||
    !cards.every((n) => Number.isInteger(n) && n >= 0 && n < 52)
  )
    return false;
  const best = Math.max(...p.players.map((v) => v.chips));
  const leaders = p.players.filter((v) => v.chips === best);
  return t.winner === (p.settled && leaders.length === 1 ? Number(leaders[0]?.name) : null);
}
export function validRound(t: Round, seats: number[], terminal: boolean) {
  if (
    !Array.isArray(t.seats) ||
    t.seats.length !== seats.length ||
    new Set(t.seats).size !== seats.length ||
    !t.seats.every((v) => seats.includes(v)) ||
    !Number.isSafeInteger(t.seq) ||
    t.seq < 0 ||
    (!isTurnless(t.game) && (t.turn === null) !== terminal) ||
    (!isTurnless(t.game) && !terminal && !seats.includes(t.turn ?? 0)) ||
    !t.state ||
    typeof t.state !== "object"
  )
    return false;
  if ("contest" in t) {
    if (t.state.game === "crazy-eights" && !validEights(t.state)) return false;
    if (t.state.game === "sketch-guess") {
      if (!validSketch(t.state, terminal) || !!t.autoAt !== !!t.state.deadline) return false;
    } else if (t.state.game === "impostor") {
      if (t.turn !== null || !validImpostor(t.state, terminal) || t.autoAt !== t.state.deadline)
        return false;
    } else if (t.state.game === "charades") {
      if (t.turn !== null || !validCharades(t.state, terminal) || t.autoAt !== t.state.deadline)
        return false;
    } else if (t.state.game === "quiz-night") {
      if (
        t.turn !== null ||
        !validQuiz(t.state, terminal) ||
        (t.autoAt === undefined
          ? t.state.phase !== "ready" && !terminal
          : terminal || !Number.isSafeInteger(t.autoAt) || t.autoAt <= 0)
      )
        return false;
    } else if (t.state.game === "housie") {
      if (
        t.turn !== null ||
        t.state.ended !== terminal ||
        !validHousie(t.state) ||
        t.seq !==
          t.state.calls.length +
            t.state.prizes.filter(Boolean).length +
            Number(terminal && !t.state.prizes[4]) ||
        (t.autoAt !== undefined && (terminal || !Number.isSafeInteger(t.autoAt) || t.autoAt <= 0))
      )
        return false;
    } else if (t.state.game === "ludo") {
      const c = t.state;
      const forced = c.pending && ludoMoves(c).length < 2;
      if (
        forced !== (t.autoAt !== undefined) ||
        (forced && (!Number.isSafeInteger(t.autoAt) || t.autoAt! <= 0)) ||
        (c.pending && (!c.last || c.last.seat !== c.turn || c.last.piece !== null)) ||
        c.rows.some(
          (p, i) =>
            p.corner !== (c.rows.length === 2 ? 2 * i : i) ||
            p.pieces.every((n) => n === 57) !== (c.winner === p.seat),
        )
      )
        return false;
    } else if (t.autoAt !== undefined) return false;
    if (
      t.state.game !== t.game ||
      t.state.seats.join() !== t.seats.join() ||
      t.state.turn !== t.turn ||
      t.state.winner !== t.winner
    )
      return false;
  } else if (t.game === "poker") {
    if (!validPoker(t)) return false;
  } else {
    if (t.seats.length !== 2 || t.seats[0] !== seats[0]) return false;
    const core = cores[t.game];
    const outcome = core.outcome(t.state);
    if (
      !!outcome !== terminal ||
      t.winner !==
        (!outcome || outcome.winner === "draw" ? null : t.seats[outcome.winner === "p1" ? 0 : 1])
    )
      return false;
    if (!terminal) {
      const who = t.turn === t.seats[0] ? "p1" : "p2";
      if (core.actor(t.state) !== who) return false;
      const moves = core.legalActions?.(t.state, who);
      if (
        !moves?.length &&
        !(
          t.game === "fleet-hunt" &&
          core.isLegal(t.state, who, {
            kind: "fleet",
            ships: FLEET_LENGTHS.map((length, row) => ({ length, row, col: 0, horizontal: true })),
          })
        )
      )
        return false;
    }
    if (t.game === "chess") {
      const { position, keys, hashes } = t.state as {
        position: { board: unknown; kings: unknown; rooks: unknown };
        keys: string[];
        hashes: number[];
      };
      if (
        !(position.board instanceof Uint8Array) ||
        !(position.kings instanceof Int8Array) ||
        !(position.rooks instanceof Int8Array) ||
        !Array.isArray(keys) ||
        !Array.isArray(hashes) ||
        keys.length !== hashes.length ||
        !keys.length ||
        !keys.every((k) => typeof k === "string") ||
        !hashes.every(Number.isSafeInteger)
      )
        return false;
    }
    if (t.game === "pair-flip") {
      const { history, layout, claimed, pairs } = t.state as {
        history: unknown[];
        layout: number[];
        claimed: unknown[];
        pairs: { p1: number; p2: number };
      };
      if (
        !Array.isArray(history) ||
        history.length > 128 ||
        !Array.isArray(claimed) ||
        claimed.length !== 20 ||
        claimed.filter((v) => v === "p1").length !== pairs.p1 * 2 ||
        claimed.filter((v) => v === "p2").length !== pairs.p2 * 2 ||
        !claimed.every(
          (v, i) =>
            v === null ||
            ((v === "p1" || v === "p2") &&
              claimed[layout.findIndex((x, j) => j !== i && x === layout[i])] === v),
        ) ||
        !Array.isArray(layout) ||
        layout.length !== 20 ||
        !layout.every(
          (v) =>
            Number.isInteger(v) && v >= 0 && v < 10 && layout.filter((n) => n === v).length === 2,
        )
      )
        return false;
    }
    if (t.game === "dice-sheet" || t.game === "dice-sheet-2") {
      const { sheetId } = t.state as { sheetId: string };
      if (sheetId !== (t.game === "dice-sheet" ? "classic" : "shapes")) return false;
    }
    if (t.game === "animal-quiz" || t.game === "mystery-faces") {
      const { layout } = t.state as { layout: number[] };
      const count = t.game === "animal-quiz" ? 24 : 30;
      if (
        !Array.isArray(layout) ||
        layout.length !== count ||
        new Set(layout).size !== count ||
        !layout.every((v) => Number.isInteger(v) && v >= 0 && v < count)
      )
        return false;
    }
    if (t.game === "dominoes") {
      const d = t.state as DominoesState;
      const tiles = [
        ...(d.hands?.p1 ?? []),
        ...(d.hands?.p2 ?? []),
        ...(d.stock ?? []),
        ...(d.chain ?? []).map((link) => link.tile),
      ];
      const open = (d.chain ?? []).map(({ tile, flip }) => {
        const pair = TILES[tile] ?? [-1, -1];
        return flip ? [pair[1], pair[0]] : [pair[0], pair[1]];
      });
      if (
        tiles.length !== TILES.length ||
        new Set(tiles).size !== TILES.length ||
        !tiles.every((n) => Number.isInteger(n) && n >= 0 && n < TILES.length) ||
        !open.every((link, i) => !i || open[i - 1]![1] === link[0]) ||
        !Number.isInteger(d.opening) ||
        d.opening < 0 ||
        d.opening >= Math.max(1, d.chain.length) ||
        !Number.isInteger(d.deal) ||
        d.deal < 1 ||
        d.deal > DEALS
      )
        return false;
    }
    if (t.game === "tint-twist") {
      const s = t.state as TintState;
      const cards = [
        ...(s.hands?.p1 ?? []),
        ...(s.hands?.p2 ?? []),
        ...(s.pile ?? []),
        ...(s.played ?? []),
      ];
      if (
        cards.length !== DECK ||
        new Set(cards).size !== DECK ||
        !cards.every((n) => Number.isInteger(n) && n >= 0 && n < DECK) ||
        !s.played.length ||
        !Number.isInteger(s.color) ||
        s.color < 0 ||
        s.color >= COLORS ||
        (s.drawn !== null && !(s.turn && s.hands[s.turn].includes(s.drawn))) ||
        !Number.isInteger(s.deal) ||
        s.deal < 1 ||
        s.deal > TINT_DEALS
      )
        return false;
    }
    if (t.game === "truco") {
      const s = t.state as TrucoState;
      const set = Object.hasOwn(SETS, s.rules) ? SETS[s.rules] : undefined;
      const dealt = [...(s.dealt?.p1 ?? []), ...(s.dealt?.p2 ?? [])];
      // The six cards dealt and, in a set that turns one up, the turned card.
      const drawn = s.vira === null ? dealt : [...dealt, s.vira];
      if (
        !set ||
        dealt.length !== 6 ||
        (s.vira !== null) !== set.turns ||
        new Set(drawn).size !== drawn.length ||
        !drawn.every((n) => Number.isInteger(n) && n >= 0 && n < 40) ||
        !(["p1", "p2"] as const).every(
          (seat) =>
            [...(s.hands?.[seat] ?? []), ...(s.table?.[seat] ?? [])]
              .sort((a, b) => a - b)
              .join() === [...s.dealt[seat]].sort((a, b) => a - b).join() &&
            Number.isInteger(s.scores?.[seat]) &&
            s.scores[seat] >= 0 &&
            s.scores[seat] <= set.target,
        ) ||
        (s.step === "eleven" && set.eleven === null) ||
        !set.stakes.includes(s.value) ||
        !Array.isArray(s.tricks) ||
        s.tricks.length > 3 ||
        (s.step === "truco" && !s.raise) ||
        (s.step === "envido" && !s.chain.length) ||
        !Number.isInteger(s.deal) ||
        s.deal < 1 ||
        s.deal > 60
      )
        return false;
    }
    if (t.game === "rummy") {
      const s = t.state as RummyState;
      const seats = ["p1", "p2"] as const;
      const cards = [
        ...(s.hands?.p1 ?? []),
        ...(s.hands?.p2 ?? []),
        ...(s.stock ?? []),
        ...(s.pile ?? []),
      ];
      // Eight cards for the seat that has taken and not yet put one down, otherwise seven.
      const holds = (seat: (typeof seats)[number]) =>
        s.phase === "play" && s.step === "drop" && s.turn === seat ? 8 : 7;
      if (
        cards.length !== 40 ||
        new Set(cards).size !== 40 ||
        !cards.every((n) => Number.isInteger(n) && n >= 0 && n < 40) ||
        !seats.every(
          (seat) =>
            s.hands[seat].length === holds(seat) &&
            Number.isInteger(s.scores?.[seat]) &&
            s.scores[seat] <= 50 &&
            (s.known?.[seat] ?? [-1]).every((card) => s.hands[seat].includes(card)),
        ) ||
        (s.taken !== null && !(s.turn && s.hands[s.turn].includes(s.taken))) ||
        !Number.isInteger(s.turns) ||
        s.turns < 0 ||
        !Number.isInteger(s.deal) ||
        s.deal < 1 ||
        s.deal > 10
      )
        return false;
    }
    if (t.game === "gomoku") {
      const { cells, moves } = t.state as GomokuState;
      if (!Array.isArray(cells) || cells.length !== CELLS) return false;
      const ones = cells.filter((mark) => mark === 1).length;
      const twos = cells.filter((mark) => mark === 2).length;
      if (
        !cells.every((mark) => mark === 0 || mark === 1 || mark === 2) ||
        ones + twos !== moves ||
        Math.abs(ones - twos) > 1
      )
        return false;
    }
    if (t.game === "card-chase") {
      const { deck, phase, shown } = t.state as {
        deck: { draw: Card[]; discard: Card[] };
        shown: Card | null;
        phase: string;
      };
      if (
        !Array.isArray(deck.draw) ||
        !Array.isArray(deck.discard) ||
        cardsKey([
          ...deck.draw,
          ...deck.discard,
          ...(phase === "move" && !terminal && shown ? [shown] : []),
        ]) !== deckKey
      )
        return false;
    }
  }
  return seats.every((seat) => {
    const frame = project(t, seat);
    return validView(frame.view) && JSON.stringify(frame).length < 45000;
  });
}
function validView(v: ReturnType<typeof project>["view"]) {
  if ("walls" in v)
    return (
      v.pawns.p1 < 49 &&
      v.pawns.p2 < 49 &&
      v.pawns.p1 !== v.pawns.p2 &&
      v.walls.length + v.wallsLeft.p1 + v.wallsLeft.p2 === 14
    );
  if ("game" in v) return true;
  if ("sheetId" in v)
    return (
      v.dice.length === 5 &&
      v.held.length === 5 &&
      v.dice.every((n) => n <= 6) &&
      v.sheets.p1.length === v.preview.length &&
      v.sheets.p2.length === v.preview.length
    );
  if ("points" in v)
    return (
      v.points.reduce((n, x) => n + Math.abs(x), 0) + v.bar.p1 + v.bar.p2 + v.off.p1 + v.off.p2 ===
        30 && v.remaining.every((n) => n >= 1 && n <= 6)
    );
  if ("squares" in v) return v.squares.every((n) => n <= 4) && (v.chain === null || v.chain < 32);
  if ("dots" in v)
    return v.dots.every((n) => n < 4) && v.waves.every((w) => w.every((i) => i < 25));
  if ("position" in v)
    return (
      v.position.turn <= 1 &&
      v.position.kings.every((i) => i >= 0 && i < 64) &&
      v.position.board.every((n) => n <= 14)
    );
  if ("open" in v)
    return [v.open.p1, v.open.p2].every(
      (xs) => new Set(xs).size === xs.length && xs.every((n) => n >= 1 && n <= 12),
    );
  if ("shots" in v)
    return (
      new Set(v.shots.map((s) => s.cell)).size === v.shots.length &&
      (v.phase !== "shooting" || (v.placed.p1 && v.placed.p2))
    );
  if ("asked" in v) return v.secret === null || v.layout.includes(v.secret);
  if ("discard" in v) return v.pawns.p1.length === 3 && v.pawns.p2.length === 3;
  return true;
}
