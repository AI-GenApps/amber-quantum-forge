import type { DeductionQuestion } from "./deduction";
import type { Face } from "./faces";

/** The 18 yes or no questions, each asked at most once per seat per round. */
export const QUESTIONS: readonly DeductionQuestion<Face>[] = [
  { label: "Wears a hat?", test: (f) => f.hat },
  { label: "Wears glasses?", test: (f) => f.glasses },
  { label: "Has a beard?", test: (f) => f.facialHair === "beard" },
  { label: "Has a moustache?", test: (f) => f.facialHair === "moustache" },
  { label: "Is bald?", test: (f) => f.hairShape === "bald" },
  { label: "Has long hair?", test: (f) => f.hairShape === "long" },
  { label: "Has curly hair?", test: (f) => f.hairShape === "curly" },
  { label: "Has black hair?", test: (f) => f.hairColor === "black" },
  { label: "Has brown hair?", test: (f) => f.hairColor === "brown" },
  { label: "Has red hair?", test: (f) => f.hairColor === "red" },
  { label: "Has blond hair?", test: (f) => f.hairColor === "blond" },
  { label: "Has grey hair?", test: (f) => f.hairColor === "grey" },
  { label: "Has blue eyes?", test: (f) => f.eyes === "blue" },
  { label: "Has green eyes?", test: (f) => f.eyes === "green" },
  { label: "Has brown eyes?", test: (f) => f.eyes === "brown" },
  { label: "Has dark skin?", test: (f) => f.skin >= 2 },
  { label: "Wears earrings?", test: (f) => f.earrings },
  { label: "Has any facial hair?", test: (f) => f.facialHair !== "none" },
];
