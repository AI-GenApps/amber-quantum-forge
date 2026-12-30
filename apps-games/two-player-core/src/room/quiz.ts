import type { Rng } from "@web-games/kit";

type Card = {
  id: string;
  category: string;
  level: number;
  q: string;
  options: string[];
  answer: number;
};
type Phase = "ready" | "open" | "reveal" | "result";

export function newQuiz(seats: number[], rng: Rng, bank: Card[], used: string[]) {
  const deck: Card[] = [];
  for (const [level, count] of [
    [1, 4],
    [2, 4],
    [3, 2],
  ] as const) {
    const pool = rng.shuffle(bank.filter((q) => q.level === level && !used.includes(q.id)));
    if (pool.length < count) {
      if (!used.length) throw Error("Insufficient Quiz Night questions for level " + level);
      used.length = 0;
      return newQuiz(seats, rng, bank, used);
    }
    for (let i = 0; i < count; i++) {
      const index = pool.findIndex((q) => q.category !== deck.at(-1)?.category);
      const card = pool.splice(Math.max(0, index), 1)[0]!;
      const order = rng.shuffle([0, 1, 2, 3]);
      deck.push({
        ...card,
        options: order.map((n) => card.options[n]!),
        answer: order.indexOf(card.answer),
      });
    }
  }
  used.push(...deck.map((q) => q.id));
  return {
    game: "quiz-night" as const,
    seats,
    turn: null,
    winner: null as number | null,
    attempt: 0,
    order: [...seats],
    deck,
    question: 1,
    phase: "ready" as Phase,
    duration: 0,
    rows: seats.map((seat) => ({ seat, points: 0, choice: null as number | null, gain: 0 })),
  };
}
type Quiz = ReturnType<typeof newQuiz>;
export function answerQuiz(
  c: Quiz,
  seat: number,
  question: number,
  choice: number,
  remaining: number,
) {
  const row = c.rows.find((r) => r.seat === seat);
  if (
    !row ||
    row.choice !== null ||
    c.phase !== "open" ||
    question !== c.question ||
    remaining <= 0 ||
    remaining > c.duration ||
    !Number.isInteger(choice) ||
    choice < 0 ||
    choice > 3
  )
    return false;
  row.choice = choice;
  if (c.deck[question - 1]!.answer === choice)
    row.gain = 500 + 10 * Math.round((50 * remaining) / c.duration);
  return true;
}
export function tickQuiz(
  c: Quiz,
  online: number[],
  now: number,
  deadline: number | undefined,
  fast: boolean,
) {
  if (c.phase === "result") return;
  if (c.phase === "ready" && !online.length) return;
  if (
    deadline &&
    now < deadline &&
    !(
      c.phase === "open" &&
      online.length &&
      online.every((seat) => c.rows.some((r) => r.seat === seat && r.choice !== null))
    )
  )
    return deadline;
  if (deadline) {
    if (c.phase === "ready") c.phase = "open";
    else if (c.phase === "open") {
      c.phase = "reveal";
      for (const r of c.rows) r.points += r.gain;
    } else if (c.question === 10) {
      c.phase = "result";
      const best = Math.max(...c.rows.map((r) => r.points));
      c.order = c.rows.filter((r) => r.points === best).map((r) => r.seat);
      c.winner = c.order.length === 1 ? c.order[0]! : null;
      return;
    } else {
      c.question++;
      c.phase = "ready";
      for (const r of c.rows) {
        r.choice = null;
        r.gain = 0;
      }
      if (!online.length) return;
    }
  }
  c.duration = (
    fast ? { ready: 600, open: 5000, reveal: 1500 } : { ready: 3000, open: 15000, reveal: 5000 }
  )[c.phase];
  return now + c.duration;
}
export function quizView(c: Quiz, deadline?: number, seat?: number) {
  const { game, seats, turn, winner, attempt, order, phase, question, duration } = c;
  const card = c.deck[question - 1]!;
  const revealed = phase === "reveal" || phase === "result";
  return {
    game,
    seats,
    turn,
    winner,
    attempt,
    order,
    phase,
    question,
    duration,
    remaining: deadline ? Math.max(0, deadline - Date.now()) : 0,
    category: card.category,
    q: phase === "ready" ? null : card.q,
    options: phase === "ready" ? [] : card.options,
    answer: revealed ? card.answer : null,
    mine: c.rows.find((r) => r.seat === seat)?.choice ?? null,
    rows: c.rows.map(({ seat, points, choice, gain }) => ({
      seat,
      points,
      answered: choice !== null,
      choice: revealed ? choice : null,
      gain: revealed ? gain : 0,
    })),
  };
}
export function validQuiz(c: Quiz, terminal: boolean) {
  if (
    c.deck.length !== 10 ||
    new Set(c.deck.map((q) => q.id)).size !== 10 ||
    !c.deck.every(
      (q, i) =>
        q.level === (i < 4 ? 1 : i < 8 ? 2 : 3) &&
        q.options.length === 4 &&
        Number.isInteger(q.answer) &&
        q.answer >= 0 &&
        q.answer <= 3,
    )
  )
    return false;
  const best = Math.max(...c.rows.map((r) => r.points));
  return (
    terminal === (c.phase === "result") &&
    (!terminal || c.question === 10) &&
    c.order.join() ===
      (terminal ? c.rows.filter((r) => r.points === best).map((r) => r.seat) : c.seats).join() &&
    c.rows.every(
      (r) =>
        (r.choice === null ||
          (Number.isInteger(r.choice) && r.choice >= 0 && r.choice <= 3 && c.phase !== "ready")) &&
        (r.choice === c.deck[c.question - 1]!.answer
          ? r.gain >= 500 && r.gain <= 1000 && r.gain % 10 === 0
          : r.gain === 0),
    )
  );
}
