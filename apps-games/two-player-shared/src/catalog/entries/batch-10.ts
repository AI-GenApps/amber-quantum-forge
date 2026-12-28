import type { GameEntry } from "../types";

/**
 * Batch 10: three aim-and-shoot games and eight real-time physics games. `minTouchPoints` follows
 * each core's metadata: one finger on one seat's turn for Pool 8 and Carrom, two for Flick Soccer
 * (the shell reads two pointers on screen) and for the real-time games where both seats act at the
 * same moment, and four for Pinball Duel and Car Clash (two thumbs per seat, each with a
 * fewer-fingers fallback). Keep entries in plan order within the batch (the home sorts by number).
 */
export const BATCH_10: readonly GameEntry[] = [
  {
    id: 27,
    slug: "flick-soccer",
    name: "Flick Soccer",
    archetype: "AS",
    minTouchPoints: 2,
    hasBot: true,
    batch: 10,
    blurb: "Take turns flicking discs at the ball; first to 3 goals wins.",
    rules:
      "Each seat has five discs on a small pitch with one ball. On your turn, press one of your discs, pull back and lift to flick it at the ball. Put the ball in the rival's goal to score; an own goal counts for the rival. First to 3 goals wins; after 12 flicks each the leader wins, and a level game plays up to 4 more flicks each. Only one player flicks at a time, but the waiting player may already have a finger down, so the device needs 2 touch points.",
    steps: [
      "Flick your discs to knock the ball into the other goal.",
      "On your turn press a disc, pull back and lift to flick it.",
      "Be first to 3 goals, or lead after 12 flicks each.",
    ],
    load: () => import("../../games/27-flick-soccer"),
  },
  {
    id: 36,
    slug: "pool-8",
    name: "Pool 8",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 10,
    blurb: "Pot your seven balls, then the black, before they do.",
    rules:
      "Each seat owns seven balls in its colour; the black ball goes last. On your turn, press the white ball, pull back and lift to shoot; with the ball in hand, drag it to a free spot first. Pot a ball of your own to keep your turn. Hit a ball of your own first and end with a ball potted or a ball on a cushion, or it is a foul and the rival gets the white ball in hand. Potting the black early, or with the white, loses. Only one seat acts at a time, so one touch point is enough.",
    steps: [
      "Pot your seven balls, then the black.",
      "Press the white ball, pull back and lift to shoot.",
      "Pot the black last. Potting it early, or with the white, loses.",
    ],
    load: () => import("../../games/36-pool-8"),
  },
  {
    id: 86,
    slug: "carrom",
    name: "Carrom",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 10,
    blurb: "Slide the striker, pull back and pot all nine of your pucks.",
    rules:
      "Each seat has nine pucks in its colour, and one queen sits in the middle. On your turn, drag the striker along your baseline, then press it, pull back and lift to strike. Pot a puck of your own to keep your turn. Pot the queen only after one of your own pucks, and cover it with another of your pucks on that strike or the next. A foul returns one of your potted pucks. Clear all nine pucks and the queen to win; after 30 strikes each the seat with more pucks down wins. Only one seat acts at a time, so one touch point is enough.",
    steps: [
      "Pot your nine pucks, plus the queen and a puck to cover it.",
      "Slide the striker on your baseline, pull back and lift to strike.",
      "Clear your pucks with the queen covered, or lead after 30 strikes each.",
    ],
    load: () => import("../../games/86-carrom"),
  },
  {
    id: 106,
    slug: "pinball-duel",
    name: "Pinball Duel",
    archetype: "RP",
    minTouchPoints: 4,
    hasBot: true,
    batch: 10,
    blurb: "Flip the ball past the far flippers into that drain.",
    rules:
      "One silver ball on a table with two flippers per seat. Press the left or right half of your side to raise that flipper and lift to lower it; the centre strip raises both. Keep the ball away from your own drain and bat it into the rival's: every drain is a point for the other seat. First to 5 points wins. Two thumbs per seat need 4 touch points; with fewer, the centre strip is wider so one thumb flips both flippers.",
    steps: [
      "Send the ball into the other side's drain and guard your own.",
      "Press the left or right of your half to flip; the middle flips both.",
      "Be first to 5 points.",
    ],
    load: () => import("../../games/106-pinball-duel"),
  },
  {
    id: 108,
    slug: "mini-soccer",
    name: "Mini Soccer",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 10,
    blurb: "Run your player with a thumb stick and score in 90 seconds.",
    rules:
      "Each seat drives one field player with a thumb stick; a goalkeeper guards each goal by itself. Press anywhere in your half and drag to run; touch the ball while moving to push it. Score in the rival's goal. The seat with more goals after 90 seconds wins; a level game plays a golden-goal extra time of up to 20 seconds. Both players run at the same time, so the device needs 2 touch points.",
    steps: [
      "Score in the other goal; keepers move by themselves.",
      "Press in your half and drag to run; bump the ball to push it.",
      "Lead after 90 seconds. Level games go to golden goal.",
    ],
    load: () => import("../../games/108-mini-soccer"),
  },
  {
    id: 112,
    slug: "hoops-duel",
    name: "Hoops Duel",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 10,
    blurb: "Pick up the ball, carry it and lift your thumb to shoot.",
    rules:
      "One-on-one hoops seen from above. Press in your half and drag to run; pick up the loose ball in your half, carry it, and lift your thumb to shoot at the far hoop. A shot in the air cannot be touched until it lands, and a longer shot is less accurate. A basket gives the ball to the other seat. First to 5 baskets wins; after 150 seconds the leader wins. Both players run at the same time, so the device needs 2 touch points.",
    steps: [
      "Shoot the ball into the far hoop.",
      "Drag to run, pick up the loose ball in your half, lift your thumb to shoot.",
      "Be first to 5 baskets, or lead after 150 seconds.",
    ],
    load: () => import("../../games/112-hoops-duel"),
  },
  {
    id: 113,
    slug: "blade-toss",
    name: "Blade Toss",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 10,
    blurb: "Throw your blade at their targets and parry with the guard.",
    rules:
      "Each seat holds a blade at its own end and two targets sit in the rival's corners. Press and slide sideways to move the hand; its cross-guard moves with it and stops the rival's blade. Swipe quickly toward the rival's end and lift to throw: the outer ring scores 1 point and the bull 2. While your blade is away you have no guard. First to 5 points wins; after 120 seconds the leader wins. Both players act at the same time, so the device needs 2 touch points.",
    steps: [
      "Hit the two targets in the far corners: outer ring 1 point, bull 2.",
      "Slide to move your guard; swipe quickly toward the far end to throw.",
      "Be first to 5 points, or lead after 120 seconds.",
    ],
    load: () => import("../../games/113-blade-toss"),
  },
  {
    id: 62,
    slug: "rag-kick",
    name: "Rag Kick",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 10,
    blurb: "Hop into the ball and kick it over the wall at the far end.",
    rules:
      "A side-on pitch with a floppy player at each end and one ball. Tap the upper half of your side to hop forward and the lower half to hop back; a leg, knee or head can hit the ball. A goal is the ball crossing the rival's end line over the low wall. First to 3 goals wins, over at most 5 rounds; a round with no goal in 40 seconds is drawn. Both players hop at the same time, so the device needs 2 touch points.",
    steps: [
      "Get the ball over the wall at the far end.",
      "Tap the upper part of your side to hop forward, the lower part to hop back.",
      "Be first to 3 goals, or lead after 5 rounds.",
    ],
    load: () => import("../../games/62-rag-kick"),
  },
  {
    id: 66,
    slug: "flip-wrestle",
    name: "Flip Wrestle",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 10,
    blurb: "Tap to hop into the other wrestler and tip them over.",
    rules:
      "Two wrestlers hop on a short mat. Tap anywhere in your half to hop; a hop that lands on the rival leans it back. A wrestler that leans past 80 degrees or leaves the mat loses the round, wind pushes both, and the mat shrinks after 25 seconds. First to 3 rounds wins, over at most 5; a double fall is a drawn round. Both players tap at the same time, so the device needs 2 touch points.",
    steps: [
      "Tip the other wrestler over or off the mat.",
      "Tap anywhere in your half to hop into them, and watch the wind.",
      "Be first to 3 rounds, or lead after 5.",
    ],
    load: () => import("../../games/66-flip-wrestle"),
  },
  {
    id: 98,
    slug: "car-clash",
    name: "Car Clash",
    archetype: "RP",
    minTouchPoints: 4,
    hasBot: true,
    batch: 10,
    blurb: "Drive, jump and flip to hit the other car's head.",
    rules:
      "Each car has two wheels and a head on a stalk, on a floor with a see-saw plank. Hold DRIVE to go, tap JUMP to leap and tap again in the air to flip. A hit on the rival's head at speed scores for you, and your own head touching the floor or plank scores for the rival. First to 5 head hits wins; after 150 seconds the leader wins. Holding Drive and tapping Jump need 4 touch points; with fewer, DRIVE is a tap-to-toggle button.",
    steps: [
      "Hit the other car's head and keep your own off the floor.",
      "Use DRIVE to go and JUMP to leap; tap JUMP again in the air to flip.",
      "Be first to 5 head hits, or lead after 150 seconds.",
    ],
    load: () => import("../../games/98-car-clash"),
  },
  {
    id: 39,
    slug: "circuit-cars",
    name: "Circuit Cars",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 10,
    blurb: "Steer with a thumb stick and be first round seven laps.",
    rules:
      "Two toy cars race on one circuit with solid tyre barriers and four gates per lap. Press in your half and drag toward the way you want the car to head; lift to brake. Take every gate in order to count a lap. The first car to finish 7 laps wins; after 180 seconds the car further round wins. Both players steer at the same time, so the device needs 2 touch points.",
    steps: [
      "Race 7 laps of the circuit, taking every gate in order.",
      "Press in your half and drag where you want to head; lift to brake.",
      "Finish first, or be further round after 180 seconds.",
    ],
    load: () => import("../../games/39-circuit-cars"),
  },
];
