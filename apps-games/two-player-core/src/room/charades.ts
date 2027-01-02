import type { Rng } from "@web-games/kit";

export type CharadesWord = {
  id: string;
  category: string;
  en: string;
  es: string;
  "pt-BR": string;
};
type Language = "en" | "es" | "pt-BR";
type Card = { id: string; category: string; word: string };
type Phase = "waiting" | "ready" | "act" | "credit" | "reveal" | "result";
type Action =
  | { type: "begin"; number: number }
  | { type: "skip"; number: number; skips: number }
  | { type: "got"; number: number }
  | { type: "resume"; number: number }
  | { type: "credit"; number: number; seat: number | null };

/** Phase lengths in milliseconds: normal and for tests. `away` and `absent` are shorter waits. */
const TIMES = {
  ready: [30000, 3000],
  act: [60000, 5000],
  credit: [20000, 2000],
  reveal: [8000, 1500],
  away: [15000, 1000],
  absent: [4000, 1000],
} as const;
const turns = (players: number) => (players === 3 ? 9 : players === 4 ? 8 : 10);

/** Three words from three categories for each turn, or nothing when too few are left. */
function deal(rows: CharadesWord[], count: number) {
  const left = [...rows];
  const deck: [CharadesWord, CharadesWord, CharadesWord][] = [];
  while (deck.length < count) {
    const picked: CharadesWord[] = [];
    while (picked.length < 3) {
      const taken = picked.map((row) => row.category);
      // The first word also changes category from the turn before.
      if (!picked.length && deck.length) taken.push(deck.at(-1)![0].category);
      const i = left.findIndex((row) => !taken.includes(row.category));
      if (i < 0) return;
      picked.push(...left.splice(i, 1));
    }
    deck.push(picked as [CharadesWord, CharadesWord, CharadesWord]);
  }
  return deck;
}

/** `used` holds the room's word ids, oldest first. The guesser is a row position. */
export function newCharades(
  seats: number[],
  rng: Rng,
  bank: CharadesWord[],
  used: string[],
  content: Language,
) {
  if (seats.length < 3 || seats.length > 5) throw Error("Charades needs 3–5 players");
  const count = turns(seats.length);
  const fresh = () => {
    const taken = new Set(used);
    return deal(rng.shuffle(bank.filter((row) => !taken.has(row.id))), count);
  };
  let dealt = fresh();
  if (!dealt) {
    // A match uses at most thirty words, so this keeps all of the previous one.
    used.splice(0, used.length - 30);
    dealt = fresh();
    if (!dealt) throw Error("Insufficient Charades words");
  }
  used.push(...dealt.flat().map((row) => row.id));
  const card = (row: CharadesWord): Card => ({
    id: row.id,
    category: row.category,
    word: row[content],
  });
  return {
    game: "charades" as const,
    seats,
    turn: null,
    winner: null as number | null,
    attempt: 0 as const,
    order: [...seats],
    deck: dealt.map(([a, b, c]): [Card, Card, Card] => [card(a), card(b), card(c)]),
    number: 1,
    skips: 0 as 0 | 1 | 2,
    phase: "waiting" as Phase,
    duration: 0,
    deadline: undefined as number | undefined,
    /** Acting time left while the clock is stopped. */
    left: 0,
    resumed: false,
    away: "no" as "no" | "waiting" | "returned",
    guesser: null as number | null,
    outcome: null as "guessed" | "missed" | "absent" | null,
    rows: seats.map((seat) => ({ seat, points: 0 })),
  };
}
type Charades = ReturnType<typeof newCharades>;
const actor = (c: Charades) => (c.number - 1) % c.rows.length;
const current = (c: Charades) => c.deck[c.number - 1]![c.skips];

/** Only the actor acts. A change of phase is left to the tick that follows. */
export function actCharades(c: Charades, seat: number, action: Action, now: number) {
  if (
    c.seats.indexOf(seat) !== actor(c) ||
    action.number !== c.number ||
    c.deadline === undefined ||
    now >= c.deadline
  )
    return false;
  if (action.type === "begin") {
    if (c.phase !== "ready") return false;
    c.deadline = now;
  } else if (action.type === "skip") {
    if ((c.phase !== "ready" && c.phase !== "act") || action.skips !== c.skips || c.skips >= 2)
      return false;
    c.skips++;
  } else if (action.type === "got") {
    if (c.phase !== "act") return false;
    c.left = c.deadline - now;
    c.deadline = now;
  } else if (action.type === "resume") {
    if (c.phase !== "credit") return false;
    c.resumed = true;
    c.deadline = now;
  } else {
    // A pick in the reveal corrects the first one and does not add time.
    const picked = action.seat === null ? null : c.seats.indexOf(action.seat);
    if (
      (c.phase !== "credit" && c.phase !== "reveal") ||
      (picked === null && c.phase !== "reveal") ||
      c.outcome === "absent" ||
      picked === actor(c) ||
      (picked !== null && picked < 0) ||
      (c.phase === "reveal" && picked === c.guesser)
    )
      return false;
    c.guesser = picked;
    c.outcome = picked === null ? "missed" : "guessed";
    if (c.phase === "credit") c.deadline = now;
  }
  return true;
}

function enter(c: Charades, phase: "ready" | "act" | "credit" | "reveal", ms: number, now: number) {
  c.phase = phase;
  c.duration = ms;
  c.deadline = now + ms;
}
function idle(c: Charades, phase: "waiting" | "result") {
  c.phase = phase;
  c.duration = 0;
  c.deadline = undefined;
}
/** An actor who is not there is only waited for briefly. */
function wait(c: Charades, now: number, fast: boolean) {
  c.away = "waiting";
  c.deadline = Math.min(c.deadline!, now + TIMES.away[fast ? 1 : 0]);
}
function prepare(c: Charades, online: number[], now: number, fast: boolean) {
  enter(c, "ready", TIMES.ready[fast ? 1 : 0], now);
  if (!online.includes(c.seats[actor(c)]!)) wait(c, now, fast);
}

/** Makes at most one phase change and says whether anything changed. */
export function tickCharades(c: Charades, online: number[], now: number, fast: boolean): boolean {
  const t = fast ? 1 : 0;
  const ready = online.length >= 2;
  if (c.phase === "result") return false;
  if (c.phase === "waiting") {
    if (!ready) return false;
    prepare(c, online, now, fast);
    return true;
  }
  const over = now >= c.deadline!;
  if (c.phase === "ready") {
    const here = online.includes(c.seats[actor(c)]!);
    if (over) {
      if (here) enter(c, "act", TIMES.act[t], now);
      else {
        c.outcome = "absent";
        enter(c, "reveal", TIMES.absent[t], now);
      }
    } else if (!here && c.away === "no") wait(c, now, fast);
    else if (here && c.away === "waiting") {
      enter(c, "ready", TIMES.ready[t], now);
      c.away = "returned";
    } else return false;
    return true;
  }
  if (!over) return false;
  if (c.phase === "act") {
    if (c.left) enter(c, "credit", TIMES.credit[t], now);
    else {
      c.outcome = "missed";
      enter(c, "reveal", TIMES.reveal[t], now);
    }
  } else if (c.phase === "credit") {
    if (c.resumed) {
      enter(c, "act", TIMES.act[t], now);
      c.deadline = now + c.left;
      c.resumed = false;
    } else {
      c.outcome ??= "missed";
      enter(c, "reveal", TIMES.reveal[t], now);
    }
    c.left = 0;
  } else {
    if (c.guesser !== null) {
      c.rows[c.guesser]!.points += 2;
      c.rows[actor(c)]!.points += 1;
    }
    if (c.number === c.deck.length) {
      idle(c, "result");
      const best = Math.max(...c.rows.map((row) => row.points));
      c.order = c.rows.filter((row) => row.points === best).map((row) => row.seat);
      c.winner = c.order.length === 1 ? c.order[0]! : null;
    } else {
      c.number++;
      c.skips = 0;
      c.away = "no";
      c.guesser = null;
      c.outcome = null;
      if (ready) prepare(c, online, now, fast);
      else idle(c, "waiting");
    }
  }
  return true;
}

/** Without a seat this is the public view. Every field is named, so the deck never leaves. */
export function charadesView(c: Charades, seat?: number, now = Date.now()) {
  const { game, seats, turn, winner, attempt, order, phase, number, skips, duration } = c;
  const card = current(c);
  const acting = actor(c);
  const revealed = phase === "reveal";
  const secret = phase === "ready" || phase === "act" || phase === "credit";
  const gain = (i: number) =>
    !revealed || c.guesser === null ? 0 : i === c.guesser ? 2 : i === acting ? 1 : 0;
  return {
    game,
    seats,
    turn,
    winner,
    attempt,
    order,
    phase,
    number,
    turns: c.deck.length,
    actor: seats[acting]!,
    next: revealed && number < c.deck.length ? seats[number % seats.length]! : null,
    category: card.category,
    skips,
    duration,
    remaining: c.deadline === undefined ? 0 : Math.max(0, c.deadline - now),
    outcome: revealed ? c.outcome : null,
    guesser: revealed && c.guesser !== null ? seats[c.guesser]! : null,
    word: revealed && c.outcome !== "absent" ? card.word : null,
    /** `gain` is pending: it joins the points when the reveal ends. */
    rows: c.rows.map((row, i) => ({ seat: row.seat, points: row.points, gain: gain(i) })),
    card:
      secret && seat !== undefined && seats.indexOf(seat) === acting ? { word: card.word } : null,
  };
}

export function validCharades(c: Charades, terminal: boolean) {
  const players = c.rows.length;
  const within = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
  const cards = c.deck.flat();
  if (
    players < 3 ||
    players > 5 ||
    c.deck.length !== turns(players) ||
    !c.deck.every(
      (three) => three.length === 3 && new Set(three.map((w) => w.category)).size === 3,
    ) ||
    new Set(cards.map((w) => w.id)).size !== cards.length ||
    !Number.isInteger(c.number) ||
    c.number < 1 ||
    c.number > c.deck.length ||
    !within(c.skips, 2) ||
    !within(c.left, 60000) ||
    c.left > 0 !== (c.phase === "credit") ||
    (c.deadline === undefined) !== (c.phase === "waiting" || c.phase === "result") ||
    (c.deadline !== undefined && !(Number.isSafeInteger(c.deadline) && c.deadline > 0)) ||
    (c.guesser !== null && (!within(c.guesser, players - 1) || c.guesser === actor(c))) ||
    (c.guesser !== null) !== (c.outcome === "guessed") ||
    !c.rows.every((row) => within(row.points, 20))
  )
    return false;
  const best = Math.max(...c.rows.map((row) => row.points));
  const leaders = terminal ? c.rows.filter((r) => r.points === best).map((r) => r.seat) : c.seats;
  return (
    terminal === (c.phase === "result") &&
    (!terminal || c.number === c.deck.length) &&
    c.order.join() === leaders.join() &&
    c.winner === (terminal && leaders.length === 1 ? leaders[0] : null)
  );
}
