import type { GameEntry } from "../types";

/**
 * Batch 8: real-time physics games on shared or per-seat arenas. `minTouchPoints` follows each
 * core's metadata: every game is 2, because both seats act at the same moment. Keep entries in
 * plan order within the batch (the home sorts by number).
 */
export const BATCH_8: readonly GameEntry[] = [
  {
    id: 24,
    slug: "court-hop",
    name: "Court Hop",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Tap to hop and smash the ball over the net.",
    rules:
      "Each seat stands at one end of a side-view court and can only jump. Tap your half to hop: the racket rises and falls with the hop, and a hit with the middle of the racket sends the ball back fast. Drop the ball on the rival's side to score. First to 5 points wins. Both players hop at the same time, so the device needs 2 touch points.",
    steps: [
      "Be first to 5 points.",
      "Tap your half to hop; the racket swings with you.",
      "Hit with the middle of the racket for a fast return.",
    ],
    load: () => import("../../games/24-court-hop"),
  },
  {
    id: 29,
    slug: "spinner-bowl",
    name: "Spinner Bowl",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Steer your top and bump the rival over the rim.",
    rules:
      "Each seat steers a spinning top in a round bowl: press in your half and drag to set the direction and speed. Bump the rival's top so that it slides over the rim and out. Win a round by being the last top in the bowl. First to 4 rounds wins. Both players steer at the same time, so the device needs 2 touch points.",
    steps: [
      "Win 4 rounds.",
      "Press and drag in your half to steer your top.",
      "Bump the other top over the rim.",
    ],
    load: () => import("../../games/29-spinner-bowl"),
  },
  {
    id: 41,
    slug: "shield-fleet",
    name: "Shield Fleet",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Slide your shield to block the cannonballs.",
    rules:
      "Each boat fires cannonballs by itself, after a short warning. Drag a finger left and right in your half to slide your shield in front of the boat. A ball that gets past the shield hits your boat and scores for the rival. First to 10 hits wins. Both players slide at the same time, so the device needs 2 touch points.",
    steps: [
      "Be first to 10 hits.",
      "Drag left and right to slide your shield.",
      "Boats fire by themselves; a ball past the shield is a hit.",
    ],
    load: () => import("../../games/41-shield-fleet"),
  },
  {
    id: 46,
    slug: "crab-volley",
    name: "Crab Volley",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Run your crab and drop the ball on the rival's sand.",
    rules:
      "Beach volley from above, with a ball that has a height. Press in your half and your crab runs to your finger; it hits the ball when the ball arrives, there is no hit button. Land the ball inside the rival's half to score, and do not let it drop in yours. First to 5 points wins. Both players run at the same time, so the device needs 2 touch points.",
    steps: [
      "Be first to 5 points.",
      "Press and drag; your crab runs there and hits by itself.",
      "Land the ball on the other side of the net.",
    ],
    load: () => import("../../games/46-crab-volley"),
  },
  {
    id: 53,
    slug: "crown-chase",
    name: "Crown Chase",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Wear the crown for 15 seconds without being touched.",
    rules:
      "A small yard from above with one crown. Press in your half and drag to set the direction and speed of your runner. Grab the crown and bank time while you wear it; a touch from the rival steals it. Bank 15 seconds to win the round; first to 2 rounds wins. Both players run at the same time, so the device needs 2 touch points.",
    steps: [
      "Bank 15 seconds with the crown; win 2 rounds.",
      "Press and drag to run.",
      "Touch the holder to steal the crown.",
    ],
    load: () => import("../../games/53-crown-chase"),
  },
  {
    id: 54,
    slug: "fish-dash",
    name: "Fish Dash",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Swim up your lane and stay ahead of the chasers.",
    rules:
      "Each seat's fish swims up its own lane with a wall of chasers closing in from behind. Press and drag left and right in your half to steer around the coral blocks, because a hit slows you down. When the wall catches your fish you are out; the last fish left wins the round. First to 2 rounds wins. Both players steer at the same time, so the device needs 2 touch points.",
    steps: [
      "Outlast the other fish; win 2 rounds.",
      "Drag left and right in your half to steer.",
      "Coral slows you; the chasers put you out.",
    ],
    load: () => import("../../games/54-fish-dash"),
  },
  {
    id: 63,
    slug: "cracking-ice",
    name: "Cracking Ice",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Keep moving: every tile you touch cracks and breaks.",
    rules:
      "Both seats run on one floor of ice tiles. Press in your half and drag to set the direction and speed of your runner. Every tile you step on cracks and breaks soon after, so the floor shrinks. A runner standing over a broken tile falls and loses the round. First to 3 rounds wins; if both fall together, nobody scores and that still counts as one of the 5 rounds. Both players run at the same time, so the device needs 2 touch points.",
    steps: [
      "Be the last one on the ice; win 3 rounds.",
      "Press and drag to run.",
      "Tiles you step on break, so keep moving.",
    ],
    load: () => import("../../games/63-cracking-ice"),
  },
  {
    id: 65,
    slug: "cab-dash",
    name: "Cab Dash",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Swipe between lanes and over the traffic to the finish.",
    rules:
      "Each seat drives a cab down its own road with three lanes of slow traffic. Swipe left or right in your half to change lane, and swipe up to jump a car. A crash costs speed and time. The first cab over the finish line wins the race; first to 2 races wins. Both players swipe at the same time, so the device needs 2 touch points.",
    steps: [
      "Reach the finish first; win 2 races.",
      "Swipe left or right to change lane, up to jump.",
      "A crash costs speed and time.",
    ],
    load: () => import("../../games/65-cab-dash"),
  },
  {
    id: 88,
    slug: "spike-grid",
    name: "Spike Grid",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Hop between tiles and hide behind the stones.",
    rules:
      "Both seats stand on one small tiled floor. Swipe up, down, left or right in your half to hop to the next tile. Spike bars warn first, then thrust across whole rows and columns; stones shield the tiles behind them. The seat that is hit loses the round. First to 3 rounds wins. Both players swipe at the same time, so the device needs 2 touch points.",
    steps: [
      "Avoid the spikes; win 3 rounds.",
      "Swipe to hop one tile.",
      "Watch for warnings and hide behind stones.",
    ],
    load: () => import("../../games/88-spike-grid"),
  },
  {
    id: 107,
    slug: "star-catcher",
    name: "Comet Swoop",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Steer your comet to the star before the rival does.",
    rules:
      "Both seats fly a comet in open space. Press in your half and drag to steer; let go and the comet coasts to a stop. One star shows at a time and the first comet to touch it scores. A black hole costs a star and a short stun. First to 7 stars wins. Both players steer at the same time, so the device needs 2 touch points.",
    steps: [
      "Be first to 7 stars.",
      "Press and drag to steer your comet.",
      "Black holes cost a star and stun you.",
    ],
    load: () => import("../../games/107-star-catcher"),
  },
  {
    id: 115,
    slug: "ice-waddle",
    name: "Ice Waddle",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 8,
    blurb: "Walk, slide and grab the fish, but keep out of the hole.",
    rules:
      "Each seat steers a small bird on a slippery rink. Press in your half and drag to walk; lift your finger and the bird slides. Every fish on the ice is a point. A big hole swallows a bird that slides into it. First to 30 fish wins. Both players steer at the same time, so the device needs 2 touch points.",
    steps: [
      "Be first to 30 fish.",
      "Press and drag to walk, lift to slide.",
      "Keep out of the hole.",
    ],
    load: () => import("../../games/115-ice-waddle"),
  },
];
