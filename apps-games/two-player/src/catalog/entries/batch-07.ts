import type { GameEntry } from "../types";

/**
 * Batch 7: aim-and-shoot games. `minTouchPoints` follows each core's metadata: every game is one
 * finger on a seat's own turn, except 49 Rocket Barrage where both seats fire at the same moment.
 * Keep entries in plan order within the batch.
 */
export const BATCH_7: readonly GameEntry[] = [
  {
    id: 8,
    slug: "putt-shot",
    name: "Putt Shot",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Pull back and lob the ball into the cup.",
    rules:
      "Take turns on a side-on course. Press on your ball, pull back and lift to lob it at the flag: the farther the pull, the harder the shot. You get 3 tries a hole; a miss counts as 4 strokes. Five holes, and the fewest strokes in total wins.",
    steps: [
      "Take the fewest strokes over five holes.",
      "Press your ball, pull back and lift to lob it.",
      "You get 3 tries a hole; a miss counts 4.",
    ],
    load: () => import("../../games/8-putt-shot"),
  },
  {
    id: 11,
    slug: "cup-toss",
    name: "Cup Toss",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Swipe balls into the cups to clear your table.",
    rules:
      "Each seat has its own pyramid of 6 cups. Swipe up from the bottom to toss a ball: a longer, quicker swipe lands farther. A ball in a cup removes it, a ball on the rim may bounce out. You throw 2 balls a turn. First to clear all their cups wins; if both clear in the same pair of turns, one cup each decides it.",
    steps: [
      "Clear all 6 of your cups first.",
      "Swipe up to toss; longer, quicker swipes go farther.",
      "Two balls a turn; a ball in a cup removes it.",
    ],
    load: () => import("../../games/11-cup-toss"),
  },
  {
    id: 23,
    slug: "dart-board",
    name: "Dart Board",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Count down from 301 and finish exactly.",
    rules:
      "Take turns throwing 3 darts at the board, counting down from 301. Press and drag to move the swaying sight, then lift to throw. Rings multiply: treble 3, double 2, bull 50. You must land on exactly zero; going past voids the turn. First to zero wins, or the lower score after 12 rounds.",
    steps: [
      "Count down from 301 to exactly zero.",
      "Drag the swaying sight, lift to throw 3 darts.",
      "Going past zero voids the turn; after 12 rounds, lowest wins.",
    ],
    load: () => import("../../games/23-dart-board"),
  },
  {
    id: 44,
    slug: "bamboo-slice",
    name: "Bamboo Slice",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Curve a spinning star through the rival's canes.",
    rules:
      "Take turns throwing a star at the rival's row of 7 bamboo canes. Press on the star and swipe up: the swipe sets the heading, and a bow in the swipe makes it curve. Every cane the star crosses is cut. Cut all 7 to win; if both rows fall in the same pair of throws, a cane is restored and you go again.",
    steps: [
      "Cut all 7 of the other side's canes first.",
      "Swipe up from the star to throw it.",
      "Bow your swipe to curve the star.",
    ],
    load: () => import("../../games/44-bamboo-slice"),
  },
  {
    id: 68,
    slug: "sling-puck",
    name: "Glacier Flick",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Sling every puck through the gap to the far side.",
    rules:
      "Each seat has 4 pucks on its own half of the ice, split by a barrier with a gap in the middle. Take turns: press a puck, pull back and lift to flick it through the gap. A puck counts when it rests on the rival's side. First to get all 4 pucks across wins.",
    steps: [
      "Get all 4 of your pucks across first.",
      "Press a puck, pull back and lift to flick it.",
      "Aim through the gap; a puck counts once it rests across.",
    ],
    load: () => import("../../games/68-sling-puck"),
  },
  {
    id: 75,
    slug: "mini-golf",
    name: "Mini Golf",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Putt past walls, bumpers and sand to win holes.",
    rules:
      "Take turns putting from above. Press on your ball, pull back and lift: the ball rolls opposite to the pull. Bounce off walls and bumpers, slow down in sand, and time the sliding gate. Fewer strokes wins a hole for 1 point. Nine holes; lead by 2 points or hold the lead after hole 9 to win.",
    steps: [
      "Win holes; lead by 2 points, or lead after hole 9.",
      "Press your ball, pull back and lift to putt.",
      "Fewer strokes wins the hole.",
    ],
    load: () => import("../../games/75-mini-golf"),
  },
  {
    id: 79,
    slug: "ten-pin-bowling",
    name: "Ten Pin Bowling",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Swipe the ball down the lane at ten pins.",
    rules:
      "Four frames each, with 2 rolls a frame. Press where the ball should start and swipe up: the direction aims it, a bow in the swipe adds hook and a faster swipe rolls harder. A strike or a spare adds bonus pins from the next rolls. The higher total wins; a tie goes to a roll-off.",
    steps: [
      "Score the most over four frames.",
      "Press to place the ball, swipe up to roll; curve for hook.",
      "Strikes and spares add bonus pins.",
    ],
    load: () => import("../../games/79-ten-pin-bowling"),
  },
  {
    id: 100,
    slug: "power-kick-golf",
    name: "Power Kick Golf",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Pick the angle, hold for power, release to kick.",
    rules:
      "Take turns kicking on a side-on pitch. Press and hold: where your finger sits around the ball sets the angle, and a power meter swings up and down. Lift at the right moment to kick. Holing out in 1 kick scores 3, in 2 scores 2, in 3 scores 1. Five holes; the most points wins.",
    steps: [
      "Score the most points over five holes.",
      "Press around the ball to set the angle, lift to kick at the right power.",
      "Hole in 1 kick scores 3, in 2 scores 2, in 3 scores 1.",
    ],
    load: () => import("../../games/100-power-kick-golf"),
  },
  {
    id: 60,
    slug: "bag-toss",
    name: "Bag Toss",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 7,
    blurb: "Toss bags at the hole on the shared board.",
    rules:
      "Both seats throw at one board with a hole in the middle, from opposite ends. Swipe up: a longer, quicker swipe slides the bag farther. Each round has 4 bags each. A bag in the hole scores 3, a bag left on the board scores 1, and bags can knock rival bags off. Only the lead in a round counts; first to 11 wins.",
    steps: [
      "Be first to 11 points.",
      "Swipe up to throw; longer, quicker swipes slide farther.",
      "Hole 3, board 1; only the round's lead counts.",
    ],
    load: () => import("../../games/60-bag-toss"),
  },
  {
    id: 49,
    slug: "rocket-barrage",
    name: "Rocket Barrage",
    archetype: "AS",
    minTouchPoints: 2,
    hasBot: true,
    batch: 7,
    blurb: "Time your tap and fire at the rival's launcher.",
    rules:
      "Each seat has a launcher that slides along a rail while its aim sweeps left and right. Tap your half to fire a rocket along the current aim; it needs 0.8 s to reload. Rockets bounce once off a side wall, and rockets from opposite seats cancel each other. A hit on the rival's launcher scores 1, and the coin in the middle scores a bonus hit. First to 10 hits wins. Both players fire at the same time, so the device needs 2 touch points.",
    steps: [
      "Be first to 10 hits.",
      "Tap your half to fire along the sweeping aim.",
      "Rockets bounce off a side wall; the coin is a bonus hit.",
    ],
    load: () => import("../../games/49-rocket-barrage"),
  },
];
