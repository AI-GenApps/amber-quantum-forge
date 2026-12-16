import type { DeductionQuestion, DeductionRoster } from "../2-mystery-faces/deduction";

/**
 * The 24 animals and 18 questions of Animal Quiz. The question engine is game 2's shared deduction
 * engine (`2-mystery-faces/deduction.ts`); this file only supplies the roster. In the shared
 * actions an animal id travels in the `face` field.
 *
 * Differences from the sketch in rules/97.md (recorded in decisions.md): question 3 reads "swim
 * with fins or flippers" instead of "is a fish", so dolphins and penguins answer yes, and the
 * monkey answers no to "four legs". Every animal keeps its own answer vector (a test checks it).
 */

/** The 18 yes/no questions, in the order the sheet lists them. */
export const QUESTION_LABELS = [
  "Is it a mammal?",
  "Is it a bird?",
  "Is it a reptile or an amphibian?",
  "Does it swim with fins or flippers?",
  "Does it live in water?",
  "Can it fly?",
  "Does it have fur?",
  "Does it have feathers?",
  "Does it have scales?",
  "Does it have four legs?",
  "Does it have no legs?",
  "Does it have a long tail?",
  "Is it bigger than a person?",
  "Does it eat meat?",
  "Is it kept on farms?",
  "Does it have stripes or spots?",
  "Does it have horns, antlers or tusks?",
  "Does it live where it is cold?",
] as const;

export const QUESTION_COUNT = QUESTION_LABELS.length;

/** Question indices, named so the trait table below reads like a sentence. */
const Q = {
  mammal: 0,
  bird: 1,
  reptile: 2,
  fins: 3,
  water: 4,
  fly: 5,
  fur: 6,
  feathers: 7,
  scales: 8,
  fourLegs: 9,
  noLegs: 10,
  longTail: 11,
  big: 12,
  meat: 13,
  farm: 14,
  marked: 15,
  horns: 16,
  cold: 17,
} as const;

type Trait = keyof typeof Q;

interface Entry {
  readonly name: string;
  readonly traits: readonly Trait[];
}

/** Generic animal names; each carries the questions it answers "yes" to. */
const ENTRIES: readonly Entry[] = [
  { name: "fox", traits: ["mammal", "fur", "fourLegs", "longTail", "meat"] },
  { name: "wolf", traits: ["mammal", "fur", "fourLegs", "longTail", "meat", "cold"] },
  { name: "bear", traits: ["mammal", "fur", "fourLegs", "big", "meat", "cold"] },
  { name: "rabbit", traits: ["mammal", "fur", "fourLegs"] },
  { name: "mouse", traits: ["mammal", "fur", "fourLegs", "longTail"] },
  {
    name: "cow",
    traits: ["mammal", "fur", "fourLegs", "longTail", "big", "farm", "marked", "horns"],
  },
  { name: "horse", traits: ["mammal", "fur", "fourLegs", "longTail", "big", "farm"] },
  { name: "sheep", traits: ["mammal", "fur", "fourLegs", "farm", "horns"] },
  { name: "elephant", traits: ["mammal", "fourLegs", "big", "horns"] },
  { name: "giraffe", traits: ["mammal", "fur", "fourLegs", "longTail", "big", "marked", "horns"] },
  { name: "zebra", traits: ["mammal", "fur", "fourLegs", "longTail", "big", "marked"] },
  { name: "monkey", traits: ["mammal", "fur", "longTail"] },
  { name: "dolphin", traits: ["mammal", "fins", "water", "noLegs", "big", "meat"] },
  { name: "shark", traits: ["fins", "water", "noLegs", "big", "meat", "scales"] },
  { name: "goldfish", traits: ["fins", "water", "scales", "noLegs"] },
  { name: "frog", traits: ["reptile", "water", "fourLegs"] },
  { name: "snake", traits: ["reptile", "scales", "noLegs", "longTail", "meat", "marked"] },
  {
    name: "crocodile",
    traits: ["reptile", "water", "scales", "fourLegs", "longTail", "big", "meat"],
  },
  { name: "tortoise", traits: ["reptile", "scales", "fourLegs"] },
  { name: "owl", traits: ["bird", "feathers", "fly", "meat", "marked"] },
  { name: "penguin", traits: ["bird", "feathers", "fins", "water", "meat", "cold"] },
  { name: "duck", traits: ["bird", "feathers", "fly", "water", "farm"] },
  { name: "eagle", traits: ["bird", "feathers", "fly", "meat", "big"] },
  { name: "bat", traits: ["mammal", "fur", "fly", "meat"] },
];

export interface Animal {
  readonly id: number;
  readonly name: string;
  /** One true or false answer per question, indexed like `QUESTIONS`. */
  readonly answers: readonly boolean[];
}

export const ROSTER: readonly Animal[] = ENTRIES.map(({ name, traits }, id) => ({
  id,
  name,
  answers: QUESTION_LABELS.map((_, q) => traits.some((trait) => Q[trait] === q)),
}));

export const ANIMAL_COUNT = ROSTER.length;

/** The questions as the shared engine wants them: a label and an honest test per animal. */
export const QUESTIONS: readonly DeductionQuestion<Animal>[] = QUESTION_LABELS.map((label, q) => ({
  label,
  test: (animal: Animal) => animal.answers[q] === true,
}));

/** The roster handed to the shared deduction engine. */
export const roster: DeductionRoster<Animal> = { items: ROSTER, questions: QUESTIONS };
