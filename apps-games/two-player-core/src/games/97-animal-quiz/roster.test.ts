import { describe, expect, it } from "vitest";
import { rosterError } from "../2-mystery-faces/deduction";
import { ANIMAL_COUNT, QUESTION_COUNT, QUESTION_LABELS, ROSTER, roster } from "./roster";

describe("97 animal quiz: roster", () => {
  it("has 24 animals and 18 questions", () => {
    expect(ANIMAL_COUNT).toBe(24);
    expect(QUESTION_COUNT).toBe(18);
    expect(ROSTER.map((a) => a.name)).toEqual([
      "fox",
      "wolf",
      "bear",
      "rabbit",
      "mouse",
      "cow",
      "horse",
      "sheep",
      "elephant",
      "giraffe",
      "zebra",
      "monkey",
      "dolphin",
      "shark",
      "goldfish",
      "frog",
      "snake",
      "crocodile",
      "tortoise",
      "owl",
      "penguin",
      "duck",
      "eagle",
      "bat",
    ]);
    expect(ROSTER.every((a, id) => a.id === id && a.answers.length === QUESTION_COUNT)).toBe(true);
    expect(new Set(QUESTION_LABELS).size).toBe(QUESTION_COUNT);
  });

  it("gives every animal its own answer pattern", () => {
    const patterns = new Set(ROSTER.map((a) => a.answers.map((b) => (b ? 1 : 0)).join("")));
    expect(patterns.size).toBe(ANIMAL_COUNT);
  });

  it("makes every question split the roster between 3 and 21 animals", () => {
    for (let q = 0; q < QUESTION_COUNT; q += 1) {
      const yes = ROSTER.filter((a) => a.answers[q]).length;
      expect(yes, QUESTION_LABELS[q]).toBeGreaterThanOrEqual(3);
      expect(yes, QUESTION_LABELS[q]).toBeLessThanOrEqual(21);
    }
  });

  it("answers the plain facts correctly", () => {
    const by = (name: string) => ROSTER.find((a) => a.name === name)?.answers ?? [];
    expect(by("owl")[1]).toBe(true);
    expect(by("owl")[5]).toBe(true);
    expect(by("penguin")[5]).toBe(false);
    expect(by("snake")[10]).toBe(true);
    expect(by("elephant")[12]).toBe(true);
    expect(by("cow")[14]).toBe(true);
    expect(by("zebra")[15]).toBe(true);
    expect(by("dolphin")[0]).toBe(true);
    expect(by("dolphin")[4]).toBe(true);
    expect(by("bat")[5]).toBe(true);
  });
});

describe("97 animal quiz: roster for the shared engine", () => {
  it("answers each question from the animal's own table", () => {
    expect(roster.items).toBe(ROSTER);
    expect(roster.questions).toHaveLength(QUESTION_COUNT);
    for (const [q, question] of roster.questions.entries()) {
      expect(question.label).toBe(QUESTION_LABELS[q]);
      for (const animal of ROSTER) expect(question.test(animal)).toBe(animal.answers[q]);
    }
  });

  it("keeps every question between 3 and 21 yes answers through the shared check", () => {
    expect(rosterError(roster, 3, 21)).toBeNull();
    expect(rosterError(roster, 20, 21)).toMatch(/says yes to/);
  });
});
