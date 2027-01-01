import type { Rng } from "@web-games/kit";

export type ImpostorWord = {
  id: string;
  category: string;
  en: string;
  es: string;
  "pt-BR": string;
};
type Language = "en" | "es" | "pt-BR";
type Secret = {
  id: string;
  category: string;
  word: string;
  options: string[];
  impostor: number;
};
type Phase = "waiting" | "look" | "clues" | "vote" | "guess" | "reveal" | "result";
type Action =
  | { type: "seen"; round: number }
  | { type: "said"; round: number; step: number }
  | { type: "vote"; round: number; seat: number }
  | { type: "name"; round: number; option: number };

/** Phase lengths in milliseconds: normal and for tests. */
const TIMES = {
  look: [30000, 3000],
  clues: [20000, 1000],
  vote: [60000, 4000],
  guess: [20000, 2000],
  reveal: [12000, 1500],
} as const;
const HURRY = [10000, 1000] as const;
const rounds = (players: number) => (players === 5 ? 5 : 4);

/** `used` holds the room's word ids, oldest first. Roles and votes are row positions. */
export function newImpostor(
  seats: number[],
  rng: Rng,
  bank: ImpostorWord[],
  used: string[],
  content: Language,
) {
  if (seats.length < 3 || seats.length > 5) throw Error("Impostor needs 3–5 players");
  const count = rounds(seats.length);
  const pools = () => {
    const taken = new Set(used);
    const groups = new Map<string, ImpostorWord[]>();
    for (const row of bank)
      if (!taken.has(row.id)) {
        const group = groups.get(row.category);
        if (group) group.push(row);
        else groups.set(row.category, [row]);
      }
    return [...groups.values()].filter((group) => group.length >= 6);
  };
  let open = pools();
  if (open.length < count) {
    // A match uses at most five words, so this keeps all of the previous one.
    used.splice(0, used.length - 5);
    open = pools();
    if (open.length < count) throw Error("Insufficient Impostor words");
  }
  const deck: Secret[] = rng
    .shuffle(open)
    .slice(0, count)
    .map((group) => {
      const [card, ...others] = rng.shuffle(group);
      return {
        id: card!.id,
        category: card!.category,
        word: card![content],
        options: rng.shuffle([card!, ...others.slice(0, 5)]).map((row) => row[content]),
        impostor: rng.shuffle(seats.map((_, i) => i))[0]!,
      };
    });
  used.push(...deck.map((secret) => secret.id));
  return {
    game: "impostor" as const,
    seats,
    turn: null,
    winner: null as number | null,
    attempt: 0 as const,
    order: [...seats],
    deck,
    round: 1,
    first: 0,
    step: 0,
    phase: "waiting" as Phase,
    duration: 0,
    deadline: undefined as number | undefined,
    hurried: false,
    outcome: null as "escaped" | "named" | "missed" | "void" | null,
    rows: seats.map((seat) => ({
      seat,
      points: 0,
      gain: 0,
      seen: false,
      vote: null as number | null,
    })),
  };
}
type Impostor = ReturnType<typeof newImpostor>;
const secret = (c: Impostor) => c.deck[c.round - 1]!;
const speaker = (c: Impostor) => (c.first + c.step) % c.rows.length;

/** An accepted action is only recorded. The tick that follows it changes the phase. */
export function actImpostor(c: Impostor, seat: number, action: Action, now: number) {
  const actor = c.seats.indexOf(seat);
  const row = c.rows[actor];
  if (!row || action.round !== c.round || c.deadline === undefined || now >= c.deadline)
    return false;
  if (action.type === "seen") {
    if (c.phase !== "look" || row.seen) return false;
    row.seen = true;
  } else if (action.type === "said") {
    if (c.phase !== "clues" || action.step !== c.step || actor !== speaker(c)) return false;
    c.deadline = now;
  } else if (action.type === "vote") {
    const target = c.seats.indexOf(action.seat);
    if (c.phase !== "vote" || row.vote !== null || target < 0 || target === actor) return false;
    row.vote = target;
  } else {
    const picked = secret(c).options[action.option];
    if (c.phase !== "guess" || actor !== secret(c).impostor || picked === undefined) return false;
    c.outcome = picked === secret(c).word ? "named" : "missed";
    c.deadline = now;
  }
  return true;
}

function enter(c: Impostor, phase: keyof typeof TIMES, now: number, fast: boolean) {
  c.phase = phase;
  c.duration = TIMES[phase][fast ? 1 : 0];
  c.deadline = now + c.duration;
  c.hurried = false;
}
function idle(c: Impostor, phase: "waiting" | "result") {
  c.phase = phase;
  c.duration = 0;
  c.deadline = undefined;
  c.hurried = false;
}
function reveal(c: Impostor, now: number, fast: boolean) {
  const { impostor } = secret(c);
  if (c.outcome !== "void")
    for (const [i, row] of c.rows.entries()) {
      row.gain =
        i === impostor
          ? c.outcome === "named"
            ? 2
            : c.outcome === "escaped"
              ? 3
              : 0
          : Number(row.vote === impostor) + Number(c.outcome === "missed");
      row.points += row.gain;
    }
  enter(c, "reveal", now, fast);
}
function count(c: Impostor, now: number, fast: boolean) {
  const votes = c.rows.flatMap((row) => (row.vote === null ? [] : [row.vote]));
  const received = (i: number) => votes.filter((vote) => vote === i).length;
  const { impostor } = secret(c);
  if (votes.length < 2) c.outcome = "void";
  else if (c.rows.every((_, i) => i === impostor || received(i) < received(impostor)))
    return enter(c, "guess", now, fast);
  else c.outcome = "escaped";
  reveal(c, now, fast);
}

/** Makes at most one phase change and says whether anything changed. */
export function tickImpostor(c: Impostor, online: number[], now: number, fast: boolean): boolean {
  const ready = online.length >= 3;
  if (c.phase === "result") return false;
  if (c.phase === "waiting") {
    if (!ready) return false;
    enter(c, "look", now, fast);
    return true;
  }
  const finished =
    c.phase === "look"
      ? (row: Impostor["rows"][number]) => row.seen
      : c.phase === "vote"
        ? (row: Impostor["rows"][number]) => row.vote !== null
        : undefined;
  if (now < c.deadline! && !(finished && c.rows.every(finished))) {
    // Everyone still connected has finished: wait only a little longer for the others.
    const soon = now + HURRY[fast ? 1 : 0];
    if (
      !finished ||
      c.hurried ||
      c.deadline! <= soon ||
      !online.length ||
      !c.rows.every((row) => finished(row) || !online.includes(row.seat))
    )
      return false;
    c.deadline = soon;
    c.hurried = true;
    return true;
  }
  if (c.phase === "look") enter(c, "clues", now, fast);
  else if (c.phase === "clues") {
    if (c.step + 1 === 2 * c.rows.length) enter(c, "vote", now, fast);
    else {
      c.step++;
      enter(c, "clues", now, fast);
    }
  } else if (c.phase === "vote") count(c, now, fast);
  else if (c.phase === "guess") {
    c.outcome ??= "missed";
    reveal(c, now, fast);
  } else if (c.round === c.deck.length) {
    idle(c, "result");
    const best = Math.max(...c.rows.map((row) => row.points));
    c.order = c.rows.filter((row) => row.points === best).map((row) => row.seat);
    c.winner = c.order.length === 1 ? c.order[0]! : null;
  } else {
    c.round++;
    c.first = (c.round - 1) % c.rows.length;
    c.step = 0;
    c.outcome = null;
    for (const row of c.rows) {
      row.gain = 0;
      row.seen = false;
      row.vote = null;
    }
    if (ready) enter(c, "look", now, fast);
    else idle(c, "waiting");
  }
  return true;
}

/** Without a seat this is the public view. Every field is named, so the deck never leaves. */
export function impostorView(c: Impostor, seat?: number, now = Date.now()) {
  const { game, seats, turn, winner, attempt, order, phase, round, duration } = c;
  const card = secret(c);
  const actor = seat === undefined ? -1 : seats.indexOf(seat);
  const open = phase === "look" || phase === "clues" || phase === "vote";
  const shown = phase === "reveal" || phase === "result";
  const told = shown || phase === "guess";
  const vote = c.rows[actor]?.vote;
  return {
    game,
    seats,
    turn,
    winner,
    attempt,
    order,
    phase,
    round,
    rounds: c.deck.length,
    category: card.category,
    duration,
    remaining: c.deadline === undefined ? 0 : Math.max(0, c.deadline - now),
    speaker: phase === "clues" ? seats[speaker(c)]! : null,
    lap: phase === "clues" ? Math.floor(c.step / c.rows.length) + 1 : null,
    outcome: shown ? c.outcome : null,
    impostor: told ? seats[card.impostor]! : null,
    word: shown ? card.word : null,
    rows: c.rows.map((row) => ({
      seat: row.seat,
      points: row.points,
      gain: shown ? row.gain : 0,
      seen: row.seen,
      voted: row.vote !== null,
      vote: told && row.vote !== null ? seats[row.vote]! : null,
    })),
    card: open && actor >= 0 ? { word: actor === card.impostor ? null : card.word } : null,
    mine: (told || phase === "vote") && vote !== null && vote !== undefined ? seats[vote]! : null,
    options: phase === "guess" && actor === card.impostor ? card.options : [],
  };
}

export function validImpostor(c: Impostor, terminal: boolean) {
  const players = c.rows.length;
  const position = (n: unknown) => Number.isInteger(n) && Number(n) >= 0 && Number(n) < players;
  const within = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
  if (
    players < 3 ||
    players > 5 ||
    c.deck.length !== rounds(players) ||
    new Set(c.deck.map((s) => s.id)).size !== c.deck.length ||
    !c.deck.every(
      (s) =>
        s.options.length === 6 &&
        new Set(s.options).size === 6 &&
        s.options.includes(s.word) &&
        position(s.impostor),
    ) ||
    !Number.isInteger(c.round) ||
    c.round < 1 ||
    c.round > c.deck.length ||
    c.first !== (c.round - 1) % players ||
    !within(c.step, 2 * players - 1) ||
    (c.deadline === undefined) !== (c.phase === "waiting" || c.phase === "result") ||
    (c.deadline !== undefined && !(Number.isSafeInteger(c.deadline) && c.deadline > 0)) ||
    !c.rows.every(
      (row, i) =>
        within(row.points, 15) &&
        within(row.gain, 3) &&
        (row.vote === null || (position(row.vote) && row.vote !== i)),
    )
  )
    return false;
  const best = Math.max(...c.rows.map((row) => row.points));
  const leaders = terminal ? c.rows.filter((r) => r.points === best).map((r) => r.seat) : c.seats;
  return (
    terminal === (c.phase === "result") &&
    (!terminal || c.round === c.deck.length) &&
    c.order.join() === leaders.join() &&
    c.winner === (terminal && leaders.length === 1 ? leaders[0] : null)
  );
}
