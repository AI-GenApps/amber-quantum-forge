import type { Rng } from "@web-games/kit";

type Phase = "waiting" | "pick" | "draw" | "reveal" | "result";
export function newSketch(seats: number[], rng: Rng, bank: string[][], used: string[]) {
  if (seats.length < 3 || seats.length > 5) throw Error("Sketch needs 3–5 players");
  const pools = bank.map((group) => rng.shuffle(group.filter((x) => !used.includes(x))));
  const deck = Array.from({ length: seats.length * 2 }, () => {
    if (pools.some((p) => !p.length)) {
      used.length = 0;
      bank.forEach((g, i) => {
        pools[i] = rng.shuffle(g);
      });
    }
    return rng.shuffle(
      pools.map((p) => {
        const entry = p.pop()!;
        used.push(entry);
        const names = entry.split("|"),
          word = names[0]!;
        const letters = Array.from(word, (_, i) => i).filter((i) => word[i] !== " ");
        return { names, hints: letters.length < 5 ? [] : rng.shuffle(letters).slice(0, 2) };
      }),
    );
  });
  return {
    game: "sketch-guess" as const,
    seats,
    order: [...seats],
    turn: null,
    winner: null as number | null,
    attempt: 0,
    round: 1,
    deck,
    choice: 0,
    phase: "waiting" as Phase,
    deadline: 0,
    offlineAt: 0,
    duration: 60000,
    hints: 0,
    skipped: false,
    rows: seats.map((seat) => ({ seat, points: 0, gain: 0, solved: false })),
  };
}
type Sketch = ReturnType<typeof newSketch>;
export const drawer = (c: Sketch) => c.seats[(c.round - 1) % c.seats.length]!;
const card = (c: Sketch) => c.deck[c.round - 1]![c.choice]!;
function normalize(s: string) {
  return s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}
function near(a: string, b: string) {
  if (a.length < b.length) return near(b, a);
  if (a.length - b.length > 1) return false;
  let i = 0;
  while (i < b.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + Number(a.length === b.length));
}
export function matchWord(names: string[], input: string) {
  const guess = normalize(input);
  let close = false;
  for (const name of names) {
    const word = normalize(name);
    const plural = /[^aeiou]y$/.test(word)
      ? word.slice(0, -1) + "ies"
      : word + (/(s|x|z|ch|sh)$/.test(word) ? "es" : "s");
    if (guess === word || guess === plural || (word.endsWith("o") && guess === word + "es"))
      return "right";
    if (word.length >= 5 && near(word, guess)) close = true;
  }
  return close ? ("Very close!" as const) : ("Try again" as const);
}
export function sketchInput(
  c: Sketch,
  seat: number,
  a: { pick: number } | { guess: string },
  now: number,
) {
  const row = c.rows.find((r) => r.seat === seat);
  if (!row || now >= c.deadline || (c.offlineAt && now >= c.offlineAt)) return false;
  if ("pick" in a) {
    if (c.phase !== "pick" || seat !== drawer(c) || !c.deck[c.round - 1]?.[a.pick]) return false;
    c.choice = a.pick;
    c.phase = "draw";
    c.deadline = now + c.duration;
    return true;
  }
  if (
    c.phase !== "draw" ||
    seat === drawer(c) ||
    row.solved ||
    !a.guess.trim() ||
    a.guess.length > 40
  )
    return false;
  const result = matchWord(card(c).names, a.guess);
  if (result !== "right") return result;
  row.solved = true;
  row.gain = 500 + 10 * Math.round(50 * Math.min(1, (c.deadline - now) / c.duration));
  return true;
}
export function tickSketch(
  c: Sketch,
  online: number[],
  now: number,
  fast = false,
): number | undefined {
  const artist = drawer(c);
  if (c.phase === "reveal" && now >= c.deadline) {
    c.deadline = 0;
    if (c.round === c.deck.length) {
      c.phase = "result";
      const best = Math.max(...c.rows.map((r) => r.points));
      c.order = c.rows.filter((r) => r.points === best).map((r) => r.seat);
      c.winner = c.order.length === 1 ? c.order[0]! : null;
      return;
    }
    c.round++;
    c.phase = "waiting";
    c.hints = c.choice = 0;
    c.skipped = false;
    for (const r of c.rows) {
      r.gain = 0;
      r.solved = false;
    }
    return tickSketch(c, online, now, fast);
  }
  if (c.phase === "waiting" && online.length >= 2) {
    c.phase = "pick";
    c.duration = fast ? 12000 : 60000;
    c.deadline = now + (fast ? 4000 : 10000);
  }
  if (c.phase === "pick" || c.phase === "draw") {
    if (!c.offlineAt || c.offlineAt > now)
      c.offlineAt = online.includes(artist) ? 0 : c.offlineAt || now + 10000;
    const skip = !!c.offlineAt && now >= c.offlineAt;
    if (!skip && c.phase === "pick" && now >= c.deadline) {
      c.phase = "draw";
      c.deadline = now + c.duration;
    }
    const guessers = c.rows.filter((r) => r.seat !== artist && online.includes(r.seat));
    if (
      skip ||
      (c.phase === "draw" &&
        (now >= c.deadline || (guessers.length > 0 && guessers.every((r) => r.solved))))
    ) {
      c.phase = "reveal";
      c.skipped = skip;
      c.offlineAt = 0;
      c.deadline = now + (fast ? 1800 : 5000);
      const sum = c.rows.reduce((a, r) => a + r.gain, 0);
      for (const r of c.rows) {
        if (skip) r.gain = 0;
        else if (r.seat === artist) r.gain = Math.round(sum / (c.rows.length - 1) / 10) * 10;
        r.points += r.gain;
      }
    }
  }
  let at = c.deadline;
  if (c.phase === "draw" && card(c).hints.length) {
    const left = (c.deadline - now) / c.duration;
    c.hints = left <= 0.25 ? 2 : left <= 0.5 ? 1 : 0;
    if (c.hints < 2) at -= c.duration * (c.hints === 0 ? 0.5 : 0.25);
  }
  return Math.min(at, c.offlineAt || Infinity) || undefined;
}
export function sketchView(c: Sketch, seat?: number) {
  const { game, seats, turn, winner, attempt, order, phase, round, skipped } = c;
  const mine = seat === drawer(c),
    show = phase === "reveal" || phase === "result";
  const { names, hints } = card(c);
  const answer = names[0]!;
  return {
    game,
    seats,
    turn,
    winner,
    attempt,
    order,
    phase,
    round,
    skipped,
    drawer: drawer(c),
    remaining: Math.max(0, c.deadline - Date.now()),
    choices: mine && phase === "pick" ? c.deck[round - 1]!.map((x) => x.names[0]!) : [],
    word: show || (mine && phase === "draw") ? answer : null,
    mask:
      phase === "draw"
        ? Array.from(answer, (l, i) =>
            l === " " || hints.slice(0, c.hints).includes(i) ? l : "_",
          ).join("")
        : "",
    rows: c.rows.map(({ seat, points, solved, gain }) => ({
      seat,
      points,
      solved,
      gain: show ? gain : 0,
    })),
  };
}
export function validSketch(c: Sketch, terminal: boolean) {
  return (
    c.seats.length >= 3 &&
    c.deck.length === c.seats.length * 2 &&
    c.deck.every(
      (group) =>
        group.length === 3 && group.every((x) => x.names[0]?.length && x.hints.length <= 2),
    ) &&
    !!card(c) &&
    terminal === (c.phase === "result") &&
    (!terminal || c.round === c.deck.length) &&
    (c.deadline === 0) === (terminal || c.phase === "waiting") &&
    c.rows.every((r) => Number.isInteger(r.gain) && r.gain >= 0 && r.gain <= 1000)
  );
}
