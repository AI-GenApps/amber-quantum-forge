import type { GameEntry } from "./types";

/**
 * The games in the pack. Each batch appends its entries here in its register step and edits
 * nothing else in the shell. Keep each batch together, in plan order within the batch. The home
 * screen sorts by number; `id`, `slug`, `name`, `archetype`, `minTouchPoints` and `hasBot` must
 * match the `meta` that the game's core exports (a test compares them).
 */
const BATCH_1: readonly GameEntry[] = [
  {
    id: 33,
    slug: "tic-tac-toe",
    name: "Tic Tac Toe",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 1,
    blurb: "Three in a row wins.",
    rules:
      "Take turns marking a square. The first to line up three marks across, down or diagonally wins the round. First to 3 rounds wins.",
    load: () => import("../games/33-tic-tac-toe"),
  },
  {
    id: 103,
    slug: "four-in-a-row",
    name: "Four in a Row",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 1,
    blurb: "Drop discs and line up four.",
    rules:
      "Take turns dropping a disc into a column. Press, slide and lift to choose the column. Line up four in a row, column or diagonal to win the round. First to 2 rounds wins.",
    load: () => import("../games/103-four-in-a-row"),
  },
  {
    id: 67,
    slug: "snakes-ladders",
    name: "Snakes & Ladders",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: true,
    batch: 1,
    blurb: "Roll, climb and slide to the top.",
    rules:
      "Take turns rolling the die and moving your token. Ladders lift you up, snakes drop you down. The first to reach the last square wins.",
    load: () => import("../games/67-snakes-ladders"),
  },
  {
    id: 35,
    slug: "pair-flip",
    name: "Pair Flip",
    archetype: "CD",
    minTouchPoints: 1,
    hasBot: true,
    batch: 1,
    blurb: "Flip cards and find the pairs.",
    rules:
      "Flip two cards on your turn. A matching pair is yours and you go again. Otherwise the cards turn back and the turn passes. Most pairs wins the round.",
    load: () => import("../games/35-pair-flip"),
  },
  {
    id: 31,
    slug: "tug-of-war",
    name: "Tug of War",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 1,
    blurb: "Tap fast to haul the flag your way.",
    rules:
      "Both players tap their half as fast as they can. Every tap moves the flag one notch toward you. Get the flag 12 notches ahead to win the pull. First to 3 pulls wins.",
    load: () => import("../games/31-tug-of-war"),
  },
  {
    id: 37,
    slug: "rock-paper-scissors",
    name: "Rock Paper Scissors",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 1,
    blurb: "Lock in your throw before the count ends.",
    rules:
      "Pick rock, paper or scissors before the third beat. Rock beats scissors, scissors beat paper, paper beats rock. A tie throws again. First to 3 wins.",
    load: () => import("../games/37-rock-paper-scissors"),
  },
  {
    id: 4,
    slug: "shape-snap",
    name: "Shape Snap",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 1,
    blurb: "Spot the match on the tray, fast.",
    rules:
      "A card shows two shapes. Tap the tray item that matches one of them, or the odd one out when nothing matches. A wrong tap locks you out for a second. First to 5 cards wins the round.",
    load: () => import("../games/4-shape-snap"),
  },
  {
    id: 56,
    slug: "quick-math",
    name: "Quick Math",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 1,
    blurb: "Answer the sum before your rival.",
    rules:
      "Tap the right answer to the sum first to score. A wrong answer gives your rival the point. First to 10 points wins.",
    load: () => import("../games/56-quick-math"),
  },
  {
    id: 73,
    slug: "air-hockey",
    name: "Air Hockey",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 1,
    blurb: "Drag your paddle and blast the puck.",
    rules:
      "Drag your paddle inside your half to hit the puck into the rival goal. Lift your finger and the paddle stays put. First to 3 goals wins.",
    load: () => import("../games/73-air-hockey"),
  },
  {
    id: 25,
    slug: "cannon-duel",
    name: "Cannon Duel",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 1,
    blurb: "Time the bars, fire, beat the wind.",
    rules:
      "Take turns firing. Tap to stop the angle bar, then tap again to stop the power bar and fire. Watch the wind. Hit the rival cannon to win the round. First to 3 rounds wins.",
    load: () => import("../games/25-cannon-duel"),
  },
];

export const ENTRIES: readonly GameEntry[] = [...BATCH_1];
