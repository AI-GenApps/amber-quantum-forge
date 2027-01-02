import { createRng } from "@web-games/kit/rng";
import { describe, expect, test } from "vitest";
import {
  actCharades,
  type CharadesWord,
  charadesView,
  newCharades,
  tickCharades,
  validCharades,
} from "./charades";

const bank: CharadesWord[] = Array.from({ length: 7 }, (_, c) =>
  Array.from({ length: 20 }, (_, n) => {
    const id = "c-" + c + "-" + n;
    return { id, category: "k" + c, en: "en-" + id, es: "es-" + id, "pt-BR": "pt-" + id };
  }),
).flat();
const table = (players: number) => [1, 2, 4, 5, 3].slice(0, players);
const deal = (players: number, seed = 1, used: string[] = []) =>
  newCharades(table(players), createRng(seed), bank, used, "en");
type State = ReturnType<typeof deal>;
type Action = Parameters<typeof actCharades>[2];
const actorSeat = (c: State) => c.seats[(c.number - 1) % c.seats.length]!;
const others = (c: State) => c.seats.filter((s) => s !== actorSeat(c));
const tick = (c: State, now: number, online = c.seats) => {
  const changed = tickCharades(c, online, now, false);
  // A stored state is read only after the tick that follows an action.
  expect(validCharades(c, c.phase === "result")).toBe(true);
  return changed;
};
/** The actor does something, then the tick that the Worker runs follows. */
function act(c: State, action: { type: Action["type"] } & Record<string, unknown>, now: number) {
  const done = actCharades(c, actorSeat(c), { number: c.number, ...action } as Action, now);
  if (done) tick(c, now);
  return done;
}
const points = (c: State) => c.rows.map((r) => r.points);
/** Starts the first turn and returns with the actor acting. */
function acting(players = 3, now = 1000) {
  const c = deal(players);
  tick(c, now);
  expect(act(c, { type: "begin" }, now)).toBe(true);
  expect(c).toMatchObject({ phase: "act", deadline: now + 60000 });
  return c;
}

describe.each([
  [3, 9],
  [4, 8],
  [5, 10],
])("%i players", (players, total) => {
  test("a full match has its turns, rotates the actor and ends in a draw", () => {
    const c = deal(players);
    let at = 1;
    tick(c, at);
    const actors: number[] = [];
    for (let n = 1; n <= total; n++) {
      expect(c).toMatchObject({ phase: "ready", number: n, skips: 0, away: "no", guesser: null });
      actors.push(actorSeat(c));
      at = c.deadline!;
      tick(c, at);
      expect(c.phase).toBe("act");
      at = c.deadline!;
      tick(c, at);
      expect(c).toMatchObject({ phase: "reveal", outcome: "missed" });
      const view = charadesView(c, undefined, at);
      expect(view.next).toBe(n === total ? null : c.seats[n % players]);
      at = c.deadline!;
      tick(c, at);
    }
    expect(actors).toEqual(Array.from({ length: total }, (_, i) => c.seats[i % players]));
    expect(c).toMatchObject({ phase: "result", winner: null });
    expect(c.order).toEqual(c.seats);
    expect(c.deadline).toBeUndefined();
    expect(tick(c, 1e9)).toBe(false);
  });
  test("each turn has three categories, and the first changes from the turn before", () => {
    for (let seed = 0; seed < 200; seed++) {
      const c = deal(players, seed);
      expect(c.deck).toHaveLength(total);
      expect(new Set(c.deck.flat().map((w) => w.id)).size).toBe(3 * total);
      for (const [i, three] of c.deck.entries()) {
        expect(new Set(three.map((w) => w.category)).size).toBe(3);
        if (i) expect(three[0].category).not.toBe(c.deck[i - 1]![0].category);
      }
    }
  });
});

test("only the actor acts, in the right phase and turn, and not twice", () => {
  const c = deal(3);
  const actions: Action[] = [
    { type: "begin", number: 1 },
    { type: "skip", number: 1, skips: 0 },
    { type: "got", number: 1 },
    { type: "resume", number: 1 },
    { type: "credit", number: 1, seat: 2 },
  ];
  for (const a of actions) expect(actCharades(c, 1, a, 0)).toBe(false);
  tick(c, 1);
  for (const a of actions)
    for (const seat of [2, 4, 9]) expect(actCharades(c, seat, a, 2)).toBe(false);
  for (const a of actions.slice(2)) expect(actCharades(c, 1, a, 2)).toBe(false);
  expect(actCharades(c, 1, { type: "begin", number: 2 }, 2)).toBe(false);
  expect(actCharades(c, 1, { type: "begin", number: 1 }, c.deadline!)).toBe(false);
  expect(act(c, { type: "begin" }, 2)).toBe(true);
  expect(act(c, { type: "begin" }, 3)).toBe(false);
  expect(act(c, { type: "resume" }, 3)).toBe(false);
  expect(act(c, { type: "credit", seat: 2 }, 3)).toBe(false);
  expect(actCharades(c, 1, { type: "got", number: 1 }, c.deadline!)).toBe(false);
  expect(act(c, { type: "got" }, 10)).toBe(true);
  expect(act(c, { type: "got" }, 11)).toBe(false);
  expect(act(c, { type: "skip", skips: 0 }, 11)).toBe(false);
  expect(act(c, { type: "credit", seat: 1 }, 11)).toBe(false);
  expect(act(c, { type: "credit", seat: 9 }, 11)).toBe(false);
  expect(act(c, { type: "credit", seat: null }, 11)).toBe(false);
  expect(act(c, { type: "credit", seat: 2 }, 11)).toBe(true);
  expect(act(c, { type: "credit", seat: 2 }, 12)).toBe(false);
});

test("the word changes twice, never a third time, and a double tap changes it once", () => {
  const c = deal(3);
  tick(c, 1);
  const word = () => charadesView(c, actorSeat(c), 2).card!.word;
  const seen = [word()];
  const deadline = c.deadline;
  expect(act(c, { type: "skip", skips: 0 }, 2)).toBe(true);
  expect(act(c, { type: "skip", skips: 0 }, 2)).toBe(false);
  expect(c).toMatchObject({ phase: "ready", skips: 1, deadline });
  seen.push(word());
  act(c, { type: "begin" }, 3);
  const end = c.deadline;
  expect(act(c, { type: "skip", skips: 1 }, 4)).toBe(true);
  expect(act(c, { type: "skip", skips: 2 }, 5)).toBe(false);
  expect(c).toMatchObject({ phase: "act", skips: 2, deadline: end });
  seen.push(word());
  expect(new Set(seen).size).toBe(3);
  expect(seen).toEqual(c.deck[0]!.map((w) => w.word));
  expect(charadesView(c, undefined, 5).category).toBe(c.deck[0]![2].category);
});

test("stopping the clock keeps the time, and keep going gives it back", () => {
  const c = acting();
  act(c, { type: "got" }, 21000);
  expect(c).toMatchObject({ phase: "credit", left: 40000, deadline: 41000 });
  expect(charadesView(c, undefined, 26000).remaining).toBe(15000);
  expect(act(c, { type: "resume" }, 30000)).toBe(true);
  expect(c).toMatchObject({ phase: "act", left: 0, duration: 60000, deadline: 70000 });
  act(c, { type: "got" }, 69999);
  expect(c).toMatchObject({ phase: "credit", left: 1 });
  act(c, { type: "resume" }, 80000);
  expect(c.deadline).toBe(80001);
});

test("a credit pays 2 and 1 once, when the reveal ends, also to someone offline", () => {
  const c = acting();
  act(c, { type: "got" }, 2000);
  const [guesser] = others(c);
  act(c, { type: "credit", seat: guesser }, 3000);
  expect(c).toMatchObject({ phase: "reveal", outcome: "guessed", deadline: 11000 });
  expect(points(c)).toEqual([0, 0, 0]);
  expect(charadesView(c, undefined, 3000).rows.map((r) => r.gain)).toEqual([1, 2, 0]);
  tick(c, 11000, [c.seats[0]!, c.seats[2]!]);
  expect(points(c)).toEqual([1, 2, 0]);
  expect(c).toMatchObject({ phase: "ready", number: 2 });
  tick(c, 11000);
  expect(points(c)).toEqual([1, 2, 0]);
});

test("the actor can correct a pick or choose nobody during the reveal, without more time", () => {
  const c = acting();
  const actor = actorSeat(c);
  act(c, { type: "got" }, 2000);
  const [a, b] = others(c) as [number, number];
  act(c, { type: "credit", seat: a }, 3000);
  const deadline = c.deadline;
  expect(act(c, { type: "credit", seat: a }, 4000)).toBe(false);
  expect(act(c, { type: "credit", seat: actor }, 4000)).toBe(false);
  expect(act(c, { type: "credit", seat: b }, 4000)).toBe(true);
  expect(act(c, { type: "credit", seat: null }, 5000)).toBe(true);
  expect(c).toMatchObject({ phase: "reveal", outcome: "missed", guesser: null, deadline });
  expect(act(c, { type: "credit", seat: b }, 5000)).toBe(true);
  expect(c.deadline).toBe(deadline);
  tick(c, deadline!);
  expect(points(c)).toEqual([1, 0, 2]);
});

test("time running out on the clock or on the pick gives nothing, and can be corrected", () => {
  for (const stop of [false, true]) {
    const c = acting();
    if (stop) act(c, { type: "got" }, 2000);
    tick(c, c.deadline!);
    expect(c).toMatchObject({ phase: "reveal", outcome: "missed", guesser: null, left: 0 });
    // A correct guess at the last second is still credited here.
    expect(act(c, { type: "credit", seat: others(c)[0] }, c.deadline! - 1)).toBe(true);
    tick(c, c.deadline!);
    expect(points(c)).toEqual([1, 2, 0]);
  }
});

test("a single leader wins", () => {
  const c = deal(3);
  let at = 1;
  tick(c, at);
  while (c.phase !== "result") {
    // Each action changes the phase, which the type checker cannot see.
    const phase = () => c.phase;
    if (c.phase === "ready") act(c, { type: "begin" }, at);
    if (phase() === "act") {
      act(c, { type: "got" }, at);
      const guesser = actorSeat(c) === c.seats[1] ? c.seats[0] : c.seats[1];
      act(c, { type: "credit", seat: guesser }, at);
    }
    at = c.deadline!;
    tick(c, at);
  }
  expect(c.winner).toBe(c.seats[1]);
  expect(c.order).toEqual([c.seats[1]]);
});

test("waits for two connected players", () => {
  const c = deal(3);
  expect(tick(c, 1, [1])).toBe(false);
  expect(c.phase).toBe("waiting");
  expect(tick(c, 5, [1, 2])).toBe(true);
  expect(c).toMatchObject({ phase: "ready", deadline: 30005 });
  act(c, { type: "begin" }, 6);
  tick(c, c.deadline!);
  tick(c, c.deadline!, [2]);
  expect(c).toMatchObject({ phase: "waiting", number: 2, duration: 0 });
  expect(tick(c, 99999, [2, 4])).toBe(true);
  expect(c.phase).toBe("ready");
});

test("an actor offline at the start is waited for briefly, then the turn is skipped", () => {
  const c = deal(3);
  tick(c, 1000, [2, 4]);
  expect(c).toMatchObject({ phase: "ready", away: "waiting", deadline: 16000 });
  expect(tick(c, 2000, [2, 4])).toBe(false);
  expect(tick(c, 16000, [2, 4])).toBe(true);
  expect(c).toMatchObject({ phase: "reveal", outcome: "absent", duration: 4000 });
  const view = charadesView(c, 1, 16000);
  expect([view.word, view.card]).toEqual([null, null]);
  expect(view.rows.map((r) => r.gain)).toEqual([0, 0, 0]);
  expect(actCharades(c, 1, { type: "credit", number: 1, seat: 2 }, 16001)).toBe(false);
  tick(c, 20000);
  expect(points(c)).toEqual([0, 0, 0]);
  expect(c).toMatchObject({ phase: "ready", number: 2, outcome: null });
});

test("an actor who returns gets the full time back once a turn", () => {
  const c = deal(3);
  tick(c, 1000);
  expect(tick(c, 2000, [2, 4])).toBe(true);
  expect(c.deadline).toBe(17000);
  expect(tick(c, 5000)).toBe(true);
  expect(c).toMatchObject({ phase: "ready", away: "returned", deadline: 35000 });
  expect(tick(c, 6000, [2, 4])).toBe(false);
  expect(tick(c, 7000)).toBe(false);
  expect(c.deadline).toBe(35000);
  tick(c, 35000, [2, 4]);
  expect(c.outcome).toBe("absent");
});

test("a short wait never lengthens the turn, and an actor offline while acting keeps the clock", () => {
  const c = deal(3);
  tick(c, 1000);
  tick(c, 30000, [2, 4]);
  expect(c.deadline).toBe(31000);
  tick(c, 30500);
  act(c, { type: "begin" }, 30600);
  const end = c.deadline!;
  expect(tick(c, 31000, [2, 4])).toBe(false);
  expect(c.deadline).toBe(end);
});

test("one tick makes one phase change and uses the fast times", () => {
  const c = deal(3);
  const phases: [string, number][] = [];
  let at = 1;
  while (c.phase !== "result") {
    expect(tickCharades(c, c.seats, at, true)).toBe(true);
    if (c.number === 1) phases.push([c.phase, c.duration]);
    if (c.phase === "act" && c.number === 2)
      actCharades(c, actorSeat(c), { type: "got", number: 2 }, at);
    at = c.deadline ?? at;
  }
  expect(Object.fromEntries(phases)).toEqual({ ready: 3000, act: 5000, reveal: 1500 });
  const away = deal(3);
  tickCharades(away, [2, 4], 1, true);
  expect(away.deadline).toBe(1001);
  tickCharades(away, [2, 4], 1001, true);
  expect(away.duration).toBe(1000);
});

test("each screen gets only its own fields", () => {
  const c = deal(4);
  const actor = c.seats[0]!;
  const words = c.deck[0]!.map((w) => w.word);
  const public_ = () => {
    for (const seat of [undefined, ...c.seats.slice(1), 9]) {
      const view = charadesView(c, seat, 100);
      expect(view).toMatchObject({ card: null, word: null, guesser: null, outcome: null });
      expect(view.next).toBeNull();
      for (const word of words) expect(JSON.stringify(view)).not.toContain(word);
      expect(JSON.stringify(view)).not.toContain(c.deck[0]![0].id);
    }
  };
  public_();
  expect(charadesView(c, actor).card).toBeNull();
  tick(c, 100);
  public_();
  expect(charadesView(c, actor, 500)).toMatchObject({
    card: { word: words[0] },
    remaining: 29600,
    actor,
    turns: 8,
  });
  act(c, { type: "begin" }, 100);
  public_();
  act(c, { type: "got" }, 100);
  public_();
  expect(charadesView(c, actor).card).toEqual({ word: words[0] });
  act(c, { type: "credit", seat: c.seats[2] }, 100);
  for (const seat of [undefined, ...c.seats]) {
    const view = charadesView(c, seat, 100);
    expect(view).toMatchObject({
      card: null,
      word: words[0],
      guesser: c.seats[2],
      outcome: "guessed",
      next: c.seats[1],
    });
    for (const word of words.slice(1)) expect(JSON.stringify(view)).not.toContain(word);
  }
});

test("the result view carries no word, guesser or outcome", () => {
  const c = deal(3);
  let at = 1;
  while (c.phase !== "result") {
    tick(c, at);
    at = c.deadline ?? at;
  }
  expect(charadesView(c, actorSeat(c))).toMatchObject({
    card: null,
    word: null,
    guesser: null,
    outcome: null,
    next: null,
    remaining: 0,
  });
});

test.each(["en", "es", "pt-BR"] as const)("words are in %s", (content) => {
  const c = newCharades(table(3), createRng(1), bank, [], content);
  for (const card of c.deck.flat())
    expect(card.word).toBe(bank.find((r) => r.id === card.id)![content]);
});

test("no word repeats until they run out, and never in two matches in a row", () => {
  const used: string[] = [];
  let previous: string[] = [];
  let resets = 0;
  const seen = new Set<string>();
  for (let match = 0; match < 40; match++) {
    const before = new Set(used);
    const players = 3 + (match % 3);
    const c = deal(players, match, used);
    const ids = c.deck.flat().map((w) => w.id);
    const reset = used.length < before.size + ids.length;
    resets += Number(reset);
    for (const id of ids) {
      expect(previous).not.toContain(id);
      if (!reset) expect(before.has(id)).toBe(false);
      seen.add(id);
    }
    expect(used.slice(-ids.length)).toEqual(ids);
    previous = ids;
  }
  expect(resets).toBeGreaterThan(1);
  expect(seen.size).toBeGreaterThan(130);
});

test("words left in too few categories count as run out", () => {
  const used = bank.filter((r) => r.category > "k1").map((r) => r.id);
  const c = deal(5, 3, used);
  expect(c.deck).toHaveLength(10);
  expect(used.length).toBeLessThanOrEqual(60);
});

test("refuses two players and a damaged state", () => {
  expect(() => deal(2)).toThrow("3–5");
  const c = acting();
  for (const damage of [
    (s: State) => s.deck.pop(),
    (s: State) => {
      s.deck[1]![0].id = s.deck[0]![0].id;
    },
    (s: State) => {
      s.deck[0]![1].category = s.deck[0]![0].category;
    },
    (s: State) => {
      s.guesser = 0;
      s.outcome = "guessed";
    },
    (s: State) => {
      s.left = 5;
    },
    (s: State) => {
      s.rows[0]!.points = 21;
    },
    (s: State) => {
      s.number = 10;
    },
    (s: State) => {
      s.deadline = undefined;
    },
    (s: State) => {
      s.winner = 1;
    },
  ]) {
    const copy = structuredClone(c);
    damage(copy);
    expect(validCharades(copy, false)).toBe(false);
  }
});
