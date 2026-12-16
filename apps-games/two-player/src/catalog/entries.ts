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

const BATCH_2: readonly GameEntry[] = [
  {
    id: 9,
    slug: "super-tic-tac-toe",
    name: "Super Tic Tac Toe",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Nine boards, one big line.",
    rules:
      "Every mark sends your rival to the matching small board. Press, slide and lift to place a mark. Win three small boards in a row to win the match.",
    load: () => import("../games/9-super-tic-tac-toe"),
  },
  {
    id: 45,
    slug: "checkers",
    name: "Checkers",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Jump, capture and crown.",
    rules:
      "Move pieces diagonally forward. Jumping is forced, and a piece that reaches the far row is crowned and can move both ways. Capture or block every rival piece to win.",
    load: () => import("../games/45-checkers"),
  },
  {
    id: 90,
    slug: "reversi",
    name: "Reversi",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Flank rival discs and flip them.",
    rules:
      "Place a disc so it brackets rival discs in a straight line and they flip to your colour. With no move you pass. The most discs when the board is full wins.",
    load: () => import("../games/90-reversi"),
  },
  {
    id: 58,
    slug: "mancala",
    name: "Mancala",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Sow the stones and bank the most.",
    rules:
      "Tap one of your pits and sow its stones counter-clockwise, one per pit, through your store. End in your store to go again. End in an empty pit of yours to capture across. The biggest store wins.",
    load: () => import("../games/58-mancala"),
  },
  {
    id: 84,
    slug: "dots-and-boxes",
    name: "Dots and Boxes",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Close the boxes, keep the turn.",
    rules:
      "Take turns drawing one line between two dots. Draw the fourth side of a box to own it and move again. The most boxes wins.",
    load: () => import("../games/84-dots-and-boxes"),
  },
  {
    id: 55,
    slug: "bubble-nim",
    name: "Bubble Nim",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Press a run of bubbles, avoid the last one.",
    rules:
      "Press and slide along a row to push down a run of neighbouring bubbles. Whoever has to press the last bubble loses the round. First to 2 rounds wins.",
    load: () => import("../games/55-bubble-nim"),
  },
  {
    id: 64,
    slug: "dot-bloom",
    name: "Dot Bloom",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Grow dots, burst and flood the board.",
    rules:
      "Tap one of your cells to add a dot. At 4 dots a cell bursts and floods its neighbours with your colour. Leave the rival with no cells to win the round. First to 2 rounds wins.",
    load: () => import("../games/64-dot-bloom"),
  },
  {
    id: 6,
    slug: "wall-dash",
    name: "Wall Dash",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Race to the far edge, drop walls to slow your rival.",
    rules:
      "On your turn step your pawn or place a wall. Walls may slow the rival but never close the last path. The first pawn to reach the far edge wins.",
    load: () => import("../games/6-wall-dash"),
  },
  {
    id: 74,
    slug: "chess",
    name: "Chess",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "The full classic game, with a bot.",
    rules:
      "Standard chess: tap a piece, then a dot to move. Castling, en passant and promotion all work. Checkmate wins; stalemate and the draw rules end it level.",
    load: () => import("../games/74-chess"),
  },
  {
    id: 96,
    slug: "fleet-hunt",
    name: "Fleet Hunt",
    archetype: "GT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 2,
    blurb: "Hide your fleet, hunt theirs.",
    rules:
      "Each player secretly places four ships. Then take turns aiming at the rival grid and pressing Fire. Sink the whole rival fleet first to win. Pass the device when asked.",
    load: () => import("../games/96-fleet-hunt"),
  },
];

export const ENTRIES: readonly GameEntry[] = [...BATCH_1, ...BATCH_2];
