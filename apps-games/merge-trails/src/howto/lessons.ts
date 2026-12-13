/** Level-map rows for the still boards of the how-to pages (see `parseRows`). */
export interface Lesson {
  readonly title: string;
  readonly text: string;
  readonly before: readonly string[];
  readonly after: readonly string[];
  readonly action: string;
}

export const LESSONS: readonly Lesson[] = [
  {
    title: "Swipe to slide",
    text: "Every tile slides as far as it can. Two equal tiles that meet become one tile of the next tier. A tile merges only once per swipe.",
    before: ["11..", "....", "....", "...."],
    after: ["2...", "....", "....", "...."],
    action: "Swipe left",
  },
  {
    title: "Ice melts beside a merge",
    text: "Ice blocks like a wall. When tiles merge in a cell next to it, the ice melts at the end of that swipe.",
    before: ["*...", "11..", "....", "...."],
    after: ["....", "2...", "....", "...."],
    action: "Swipe left",
  },
  {
    title: "Stones never move",
    text: "Stones stay put for ever. Tiles stop in front of them and cannot merge across them, so plan your lanes.",
    before: ["1.#1", "....", "....", "...."],
    after: ["1.#1", "....", "....", "...."],
    action: "Swipe left or right: nothing crosses",
  },
  {
    title: "Keys open locks",
    text: "A key tile never merges. Push it straight into a lock and both disappear, opening the way.",
    before: ["K.L.", "....", "....", "...."],
    after: ["....", "....", "....", "...."],
    action: "Swipe right",
  },
];
