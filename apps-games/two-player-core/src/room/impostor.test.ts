import { createRng } from "@web-games/kit/rng";
import { describe, expect, test } from "vitest";
import {
  actImpostor,
  type ImpostorWord,
  impostorView,
  newImpostor,
  tickImpostor,
  validImpostor,
} from "./impostor";

const bank: ImpostorWord[] = Array.from({ length: 10 }, (_, c) =>
  Array.from({ length: 12 }, (_, n) => {
    const id = "i-" + c + "-" + n;
    return { id, category: "c" + c, en: "en-" + id, es: "es-" + id, "pt-BR": "pt-" + id };
  }),
).flat();
const table = (players: number) => [1, 2, 4, 5, 3].slice(0, players);
const deal = (players: number, seed = 1, used: string[] = []) =>
  newImpostor(table(players), createRng(seed), bank, used, "en");
type State = ReturnType<typeof deal>;
const online = (c: State) => c.seats;
const secret = (c: State) => c.deck[c.round - 1]!;
const impostorSeat = (c: State) => c.seats[secret(c).impostor]!;

/** Advances to a phase by letting each deadline pass. */
function until(c: State, phase: State["phase"], now = 0) {
  let at = now;
  for (let i = 0; c.phase !== phase; i++) {
    if (i > 40) throw Error("Never reached " + phase);
    at = c.deadline ?? at;
    tickImpostor(c, online(c), at, false);
  }
  return at;
}
/** Votes by row position, then lets the count happen. */
function ballot(c: State, votes: (number | null)[], at: number, present = online(c)) {
  for (const [voter, target] of votes.entries())
    if (target !== null)
      expect(
        actImpostor(
          c,
          c.seats[voter]!,
          { type: "vote", round: c.round, seat: c.seats[target]! },
          at,
        ),
      ).toBe(true);
  tickImpostor(c, present, votes.includes(null) ? c.deadline! : at, false);
}

describe.each([3, 4, 5])("%i players", (players) => {
  const total = players === 5 ? 5 : 4;
  test("a full match has its rounds, rotates the opener and ends in a draw", () => {
    const c = deal(players);
    expect(validImpostor(c, false)).toBe(true);
    let at = 0;
    const openers: number[] = [];
    for (let round = 1; round <= total; round++) {
      at = until(c, "clues", at);
      expect(c.round).toBe(round);
      openers.push(impostorView(c, undefined, at).speaker!);
      const speakers: number[] = [];
      for (let step = 0; step < 2 * players; step++) {
        const view = impostorView(c, undefined, at);
        expect(view.lap).toBe(Math.floor(step / players) + 1);
        speakers.push(view.speaker!);
        expect(actImpostor(c, view.speaker!, { type: "said", round, step }, at)).toBe(true);
        expect(actImpostor(c, view.speaker!, { type: "said", round, step }, at)).toBe(false);
        expect(tickImpostor(c, online(c), at, false)).toBe(true);
        expect(validImpostor(c, false)).toBe(true);
      }
      expect(new Set(speakers).size).toBe(players);
      expect(c.phase).toBe("vote");
      ballot(
        c,
        c.seats.map(() => null),
        at,
      );
      expect(c).toMatchObject({ phase: "reveal", outcome: "void" });
      at = until(c, round === total ? "result" : "look", at);
    }
    expect(openers).toEqual(Array.from({ length: total }, (_, i) => c.seats[i % players]));
    expect(c.order).toEqual(c.seats);
    expect(c.winner).toBeNull();
    expect(c.deadline).toBeUndefined();
    expect(validImpostor(c, true)).toBe(true);
    expect(tickImpostor(c, online(c), 1e9, false)).toBe(false);
    expect(new Set(c.deck.map((s) => s.id)).size).toBe(total);
    expect(new Set(c.deck.map((s) => s.category)).size).toBe(total);
  });
  test("a single leader wins", () => {
    const c = deal(players);
    let at = 0;
    for (let round = 1; round <= total; round++) {
      at = until(c, "vote", at);
      // The first seat is always the impostor and gets away.
      secret(c).impostor = 0;
      ballot(
        c,
        c.rows.map((_, i) => (i === 1 ? 2 : 1)),
        at,
      );
      at = until(c, round === total ? "result" : "look", at);
    }
    expect(c.order).toEqual([c.seats[0]]);
    expect(c.winner).toBe(c.seats[0]);
    expect(validImpostor(c, true)).toBe(true);
  });
  test("refuses the wrong phase, round, person and repeats", () => {
    const c = deal(players);
    const [a, b] = c.seats as [number, number];
    const seen = { type: "seen", round: 1 } as const;
    expect(actImpostor(c, a, seen, 0)).toBe(false);
    tickImpostor(c, online(c), 0, false);
    expect(actImpostor(c, 9, seen, 1)).toBe(false);
    expect(actImpostor(c, a, { type: "seen", round: 2 }, 1)).toBe(false);
    expect(actImpostor(c, a, { type: "vote", round: 1, seat: b }, 1)).toBe(false);
    expect(actImpostor(c, a, { type: "said", round: 1, step: 0 }, 1)).toBe(false);
    expect(actImpostor(c, a, { type: "name", round: 1, option: 0 }, 1)).toBe(false);
    expect(actImpostor(c, a, seen, c.deadline!)).toBe(false);
    expect(actImpostor(c, a, seen, 1)).toBe(true);
    expect(actImpostor(c, a, seen, 1)).toBe(false);
    const at = until(c, "clues", 1);
    const speaking = impostorView(c, undefined, at).speaker!;
    const other = c.seats.find((s) => s !== speaking)!;
    expect(actImpostor(c, other, { type: "said", round: 1, step: 0 }, at)).toBe(false);
    expect(actImpostor(c, speaking, { type: "said", round: 1, step: 1 }, at)).toBe(false);
    const voting = until(c, "vote", at);
    expect(actImpostor(c, a, { type: "vote", round: 1, seat: a }, voting)).toBe(false);
    expect(actImpostor(c, a, { type: "vote", round: 1, seat: 9 }, voting)).toBe(false);
    expect(actImpostor(c, a, { type: "vote", round: 1, seat: b }, voting)).toBe(true);
    expect(actImpostor(c, a, { type: "vote", round: 1, seat: b }, voting)).toBe(false);
  });
  test("waits for three connected players, and an offline speaker keeps the full time", () => {
    const c = deal(players);
    expect(tickImpostor(c, c.seats.slice(0, 2), 0, false)).toBe(false);
    expect(c.phase).toBe("waiting");
    expect(tickImpostor(c, c.seats.slice(0, 3), 5, false)).toBe(true);
    expect(c).toMatchObject({ phase: "look", deadline: 30005 });
    const at = until(c, "clues", 5);
    const offline = c.seats.filter((s) => s !== impostorView(c).speaker);
    expect(tickImpostor(c, offline, at + 1, false)).toBe(false);
    expect(c.deadline).toBe(at + 20000);
  });
  test.each(["look", "vote"] as const)("%s hurries once for the people still away", (phase) => {
    const c = deal(players);
    tickImpostor(c, online(c), 0, false);
    const at = until(c, phase);
    const present = c.seats.slice(0, -1);
    for (const [i, seat] of present.entries())
      actImpostor(
        c,
        seat,
        phase === "look"
          ? { type: "seen", round: 1 }
          : { type: "vote", round: 1, seat: c.seats[(i + 1) % players]! },
        at,
      );
    expect(tickImpostor(c, [], at, false)).toBe(false);
    expect(tickImpostor(c, present, at, false)).toBe(true);
    expect(c).toMatchObject({ phase, hurried: true, deadline: at + 10000 });
    expect(tickImpostor(c, present, at + 5000, false)).toBe(false);
    expect(c.deadline).toBe(at + 10000);
    expect(tickImpostor(c, present, at + 10000, false)).toBe(true);
    expect(c.phase).not.toBe(phase);
    expect(c.hurried).toBe(false);
  });
});

// Impostor is row 0 unless the case says otherwise; votes are row positions.
test.each([
  ["3: caught two to one", [2, 2, 0], 2, null],
  ["3: three-way tie", [1, 2, 0], 2, "escaped"],
  ["3: two votes, one each", [2, null, 0], 2, "escaped"],
  ["3: one vote", [2, null, null], 2, "void"],
  ["4: two to two", [1, 0, 0, 1], 0, "escaped"],
  ["5: two, two, one", [1, 0, 0, 1, 2], 0, "escaped"],
  ["5: two against one each", [1, 2, 0, 0, 3], 0, null],
  ["most votes for someone else", [2, 2, 1], 0, "escaped"],
  ["no votes", [null, null, null], 0, "void"],
] as const)("%s", (_, votes, impostor, outcome) => {
  const c = deal(votes.length);
  tickImpostor(c, online(c), 0, false);
  secret(c).impostor = impostor;
  ballot(c, [...votes], until(c, "vote"));
  if (outcome) expect(c).toMatchObject({ phase: "reveal", outcome });
  else expect(c).toMatchObject({ phase: "guess", outcome: null });
  expect(validImpostor(c, false)).toBe(true);
});

const gains = (c: State) => c.rows.map((r) => [r.gain, r.points]);
function caught() {
  const c = deal(4);
  tickImpostor(c, online(c), 0, false);
  secret(c).impostor = 0;
  const at = until(c, "vote");
  // Rows 1 and 2 are right, row 3 is wrong.
  ballot(c, [1, 0, 0, 1], at);
  expect(c.outcome).toBe("escaped");
  const again = deal(4);
  tickImpostor(again, online(again), 0, false);
  secret(again).impostor = 0;
  const voting = until(again, "vote");
  ballot(again, [1, 0, 0, 0], voting);
  expect(again.phase).toBe("guess");
  return { escaped: c, c: again, at: voting };
}
test("an escaped impostor scores three, and right votes still score", () => {
  expect(gains(caught().escaped)).toEqual([
    [3, 3],
    [1, 1],
    [1, 1],
    [0, 0],
  ]);
});
test("naming the word scores two for the impostor", () => {
  const { c, at } = caught();
  const option = secret(c).options.indexOf(secret(c).word);
  const name = { type: "name", round: 1, option } as const;
  expect(actImpostor(c, c.seats[1]!, name, at)).toBe(false);
  expect(actImpostor(c, c.seats[0]!, { ...name, option: 6 }, at)).toBe(false);
  expect(actImpostor(c, c.seats[0]!, name, at)).toBe(true);
  expect(actImpostor(c, c.seats[0]!, name, at)).toBe(false);
  expect(tickImpostor(c, online(c), at, false)).toBe(true);
  expect(c).toMatchObject({ phase: "reveal", outcome: "named" });
  expect(gains(c)).toEqual([
    [2, 2],
    [1, 1],
    [1, 1],
    [1, 1],
  ]);
});
test.each([
  ["a wrong word", true],
  ["no answer, even from an offline impostor", false],
])("%s scores one more for every other player", (_, answers) => {
  const { c, at } = caught();
  if (answers) {
    const option = secret(c).options.findIndex((word) => word !== secret(c).word);
    expect(actImpostor(c, c.seats[0]!, { type: "name", round: 1, option }, at)).toBe(true);
    tickImpostor(c, online(c), at, false);
  } else tickImpostor(c, c.seats.slice(1), c.deadline!, false);
  expect(c).toMatchObject({ phase: "reveal", outcome: "missed" });
  expect(gains(c)).toEqual([
    [0, 0],
    [2, 2],
    [2, 2],
    [2, 2],
  ]);
});

test("one tick makes one phase change and uses the fast times", () => {
  const c = deal(3);
  const phases: [string, number][] = [];
  let at = 0;
  while (c.phase !== "result") {
    expect(tickImpostor(c, online(c), at, true)).toBe(true);
    if (c.round === 1) phases.push([c.phase, c.duration]);
    at = c.deadline ?? at;
  }
  expect(Object.fromEntries(phases)).toEqual({
    look: 3000,
    clues: 1000,
    vote: 4000,
    reveal: 1500,
  });
});

test("each screen gets only its own fields", () => {
  const c = deal(4);
  tickImpostor(c, online(c), 0, false);
  const impostor = impostorSeat(c);
  const other = c.seats.find((s) => s !== impostor)!;
  for (const phase of ["look", "clues", "vote"] as const) {
    const at = until(c, phase);
    expect(impostorView(c, undefined, at)).toMatchObject({
      card: null,
      mine: null,
      options: [],
      impostor: null,
      word: null,
      outcome: null,
    });
    expect(impostorView(c, impostor, at).card).toEqual({ word: null });
    expect(impostorView(c, other, at).card).toEqual({ word: secret(c).word });
    expect(impostorView(c, other, at + 400).remaining).toBe(c.duration - 400);
  }
  const voting = until(c, "vote");
  ballot(
    c,
    c.seats.map((seat) => (seat === impostor ? c.seats.indexOf(other) : c.seats.indexOf(impostor))),
    voting,
  );
  expect(c.phase).toBe("guess");
  expect(impostorView(c, impostor)).toMatchObject({
    card: null,
    impostor,
    mine: other,
    word: null,
    options: secret(c).options,
  });
  expect(impostorView(c, other)).toMatchObject({ card: null, options: [], mine: impostor });
  expect(impostorView(c).rows.find((r) => r.seat === other)?.vote).toBe(impostor);
  until(c, "reveal", voting);
  expect(impostorView(c)).toMatchObject({ word: secret(c).word, outcome: "missed", options: [] });
});

test("the public view is identical when only the impostor and the word differ", () => {
  const a = deal(4);
  const b = structuredClone(a);
  b.deck[0] = {
    ...b.deck[0]!,
    word: b.deck[0]!.options.find((w) => w !== a.deck[0]!.word)!,
    impostor: (a.deck[0]!.impostor + 1) % 4,
  };
  const c = structuredClone(a);
  c.deck[0]!.impostor = (a.deck[0]!.impostor + 1) % 4;
  const neither = a.seats.find((_, i) => i !== a.deck[0]!.impostor && i !== c.deck[0]!.impostor)!;
  for (const phase of ["waiting", "look", "clues", "vote"] as const) {
    for (const state of [a, b, c]) until(state, phase);
    const at = a.deadline ?? 0;
    expect(JSON.stringify(impostorView(b, undefined, at))).toBe(
      JSON.stringify(impostorView(a, undefined, at)),
    );
    expect(impostorView(c, neither, at)).toEqual(impostorView(a, neither, at));
  }
});

test.each(["en", "es", "pt-BR"] as const)("words and options are in %s", (content) => {
  const c = newImpostor(table(3), createRng(1), bank, [], content);
  for (const s of c.deck) {
    const row = bank.find((r) => r.id === s.id)!;
    expect(s.word).toBe(row[content]);
    expect(s.options).toContain(s.word);
    expect(new Set(s.options).size).toBe(6);
    for (const option of s.options)
      expect(bank.find((r) => r[content] === option)?.category).toBe(s.category);
  }
});

test("no word repeats until they run out, and never in two matches in a row", () => {
  const used: string[] = [];
  let previous: string[] = [];
  const seen = new Set<string>();
  let resets = 0;
  for (let match = 0; match < 60; match++) {
    const before = new Set(used);
    const c = deal(5, match, used);
    const ids = c.deck.map((s) => s.id);
    const reset = used.length < before.size + 5;
    resets += Number(reset);
    for (const id of ids) {
      expect(previous).not.toContain(id);
      if (!reset) expect(before.has(id)).toBe(false);
    }
    // Wrong options are words the room has not played.
    for (const s of c.deck)
      for (const option of s.options) {
        const id = option.slice(3);
        if (id !== s.id) {
          expect(ids).not.toContain(id);
          if (!reset) expect(before.has(id)).toBe(false);
        }
      }
    expect(used.slice(-5)).toEqual(ids);
    for (const id of ids) seen.add(id);
    previous = ids;
  }
  expect(resets).toBeGreaterThan(1);
  expect(seen.size).toBeGreaterThan(60);
});

test("only categories with six unused words are dealt", () => {
  const used = bank.filter((r) => Number(r.category.slice(1)) >= 5 && +r.id.split("-")[2]! < 7);
  const c = deal(
    5,
    3,
    used.map((r) => r.id),
  );
  expect(c.deck.map((s) => s.category).sort()).toEqual(["c0", "c1", "c2", "c3", "c4"]);
});

test("any player can be the impostor, about equally often and twice in a row", () => {
  const times = [0, 0, 0, 0];
  let repeats = 0;
  for (let seed = 0; seed < 1000; seed++) {
    const c = deal(4, seed);
    for (const [i, s] of c.deck.entries()) {
      times[s.impostor]!++;
      repeats += Number(i > 0 && c.deck[i - 1]!.impostor === s.impostor);
    }
  }
  for (const n of times) {
    expect(n).toBeGreaterThan(850);
    expect(n).toBeLessThan(1150);
  }
  expect(repeats).toBeGreaterThan(600);
});

test("refuses two players and a damaged state", () => {
  expect(() => deal(2)).toThrow("3–5");
  const c = deal(3);
  for (const damage of [
    (s: State) => s.deck.pop(),
    (s: State) => {
      s.deck[1]!.id = s.deck[0]!.id;
    },
    (s: State) => {
      s.deck[0]!.options = [];
    },
    (s: State) => {
      s.rows[0]!.vote = 0;
    },
    (s: State) => {
      s.rows[0]!.points = 16;
    },
    (s: State) => {
      s.step = 6;
    },
    (s: State) => {
      s.deadline = 5;
    },
    (s: State) => {
      s.winner = s.seats[0]!;
    },
  ]) {
    const copy = structuredClone(c);
    damage(copy);
    expect(validImpostor(copy, false)).toBe(false);
  }
});
