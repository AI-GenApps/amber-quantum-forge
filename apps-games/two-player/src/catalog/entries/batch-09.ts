import type { GameEntry } from "../types";

/**
 * Batch 9: eleven more real-time physics games. `minTouchPoints` follows each core's metadata:
 * the two stack games take one finger on one seat's turn, Tank Duel has two sticks per seat (4,
 * with a one-stick fallback), and the rest have both seats acting at the same moment (2). Keep
 * entries in plan order within the batch (the home sorts by number).
 */
export const BATCH_9: readonly GameEntry[] = [
  {
    id: 19,
    slug: "critter-stack",
    name: "Critter Stack",
    archetype: "RP",
    minTouchPoints: 1,
    hasBot: true,
    batch: 9,
    blurb: "Take turns dropping critters; the first to topple one loses.",
    rules:
      "Both seats build one tower on a narrow platform, one critter at a time. On your turn, drag sideways to slide the critter, tap to turn it, then press DROP. The first seat whose drop sends any critter off the platform loses the round. Best of 3 rounds. Only one seat acts at a time, so one touch point is enough.",
    steps: [
      "Keep the shared tower standing; the first to topple a critter off loses the round.",
      "On your turn drag to slide the critter, tap to turn it, then press DROP.",
      "Win 2 rounds out of 3.",
    ],
    load: () => import("../../games/19-critter-stack"),
  },
  {
    id: 40,
    slug: "tank-duel",
    name: "Tank Duel",
    archetype: "RP",
    minTouchPoints: 4,
    hasBot: true,
    batch: 9,
    blurb: "Drive, aim and shoot; the last tank with hit points wins.",
    rules:
      "Each seat drives a tank in a small arena with rocks. Put a thumb down on the left of your half to drive; put a thumb on the right to aim, and the tank fires by itself while you push the aim stick far enough. A shell takes 1 of 3 hit points, rocks stop shells, and there is a short reload. The last tank with hit points wins the round. Best of 3 rounds. Two sticks per seat need 4 touch points; with fewer, one stick drives and the turret aims at the rival and fires by itself.",
    steps: [
      "Take all 3 hit points from the other tank.",
      "Left thumb drives, right thumb aims and fires. With one stick the turret aims itself.",
      "Be the last tank standing and win 2 rounds out of 3.",
    ],
    load: () => import("../../games/40-tank-duel"),
  },
  {
    id: 48,
    slug: "cop-and-robber",
    name: "Cop and Robber",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 9,
    blurb: "Grab coins in the dark, or catch the thief with your light.",
    rules:
      "A dark room, two legs of 25 seconds. In the first leg the first seat is the robber and grabs coins; the other is the cop and chases with a flashlight, which slows the robber. A catch ends the leg and the cop keeps the coins the robber had grabbed; if time runs out the robber keeps them. Then the roles swap. Press in your half and drag to steer. The seat with more coins after both legs wins. Both players steer at the same time, so the device needs 2 touch points.",
    steps: [
      "As the robber grab coins; as the cop catch the robber with your light.",
      "Press in your half and drag to steer. Roles swap after the first leg.",
      "Hold more coins after both 25 second legs.",
    ],
    load: () => import("../../games/48-cop-and-robber"),
  },
  {
    id: 51,
    slug: "frog-flies",
    name: "Frog Flies",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 9,
    blurb: "Slide your frog and shoot your tongue at the fly.",
    rules:
      "Two frogs sit on opposite edges of a meadow with one fly between them. Drag along your half to slide your frog, then tap to shoot the tongue straight ahead; a second finger can tap while the first slides. Catch the fly to score. An empty shot gives the rival a point, and a tongue that hits the rival frog scores and stuns it. First to 10 points wins. Both players act at the same time, so the device needs 2 touch points.",
    steps: [
      "Catch the fly with your tongue before the other frog does.",
      "Drag in your half to slide, tap to shoot. Misses give the other side a point.",
      "Be first to 10 points.",
    ],
    load: () => import("../../games/51-frog-flies"),
  },
  {
    id: 52,
    slug: "beetle-ball",
    name: "Beetle Ball",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 9,
    blurb: "Push the mud ball home and dodge the corner mites.",
    rules:
      "Each seat drives a beetle in one muddy arena with a single ball. Press in your half and drag to steer. Push the ball into your own base strip to score, and keep clear of the mites in the corners: a beetle that gets too close is stunned for a moment. First to 3 goals wins, over at most 5 rounds. Both players steer at the same time, so the device needs 2 touch points.",
    steps: [
      "Push the mud ball into your own base strip.",
      "Press in your half and drag to steer, and stay away from the corner mites.",
      "Be first to 3 goals, or lead after 5 rounds.",
    ],
    load: () => import("../../games/52-beetle-ball"),
  },
  {
    id: 85,
    slug: "flow-hoops",
    name: "Flow Hoops",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 9,
    blurb: "Tap two buttons to push a ball up through the hoop.",
    rules:
      "Each seat has its own water tank with a hoop in the middle and a ball that sinks. Tap the left button to push the ball up and right, the right button to push it up and left. Guide the ball up through the hoop to score; the current drifts it sideways. First to 15 balls wins. Both players tap at the same time, so the device needs 2 touch points.",
    steps: [
      "Guide your ball up through the hoop in your own tank.",
      "Tap the left button to push up and right, the right button to push up and left.",
      "Be first to 15 balls.",
    ],
    load: () => import("../../games/85-flow-hoops"),
  },
  {
    id: 99,
    slug: "wobble-stack",
    name: "Wobble Stack",
    archetype: "RP",
    minTouchPoints: 1,
    hasBot: true,
    batch: 9,
    blurb: "Stack soft blobs in turns; the first to spill one loses.",
    rules:
      "Both seats build one tower of soft blobs on a narrow platform. On your turn, drag sideways to slide the blob, tap to turn it, then press DROP. The first seat whose drop sends any blob off the platform loses the round. Best of 3 rounds. Only one seat acts at a time, so one touch point is enough.",
    steps: [
      "Keep the shared tower standing; the first to spill a blob off loses the round.",
      "On your turn drag to slide the blob, tap to turn it, then press DROP.",
      "Win 2 rounds out of 3.",
    ],
    load: () => import("../../games/99-wobble-stack"),
  },
  {
    id: 101,
    slug: "brick-rally",
    name: "Brick Rally",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 9,
    blurb: "Keep two balls alive and slip one past the other paddle.",
    rules:
      "Two balls bounce in a tall court with a cluster of bricks in the middle. Drag left and right in your half to slide your paddle. A ball that gets past the rival's paddle scores for you; the bricks break and block the way, and two of them take two hits. First to 5 points wins. Both players slide at the same time, so the device needs 2 touch points.",
    steps: [
      "Get a ball past the other paddle while you keep both balls in play.",
      "Drag left and right in your half to slide your paddle.",
      "Be first to 5 points.",
    ],
    load: () => import("../../games/101-brick-rally"),
  },
  {
    id: 102,
    slug: "table-tennis",
    name: "Table Tennis",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 9,
    blurb: "Move your racket, swing for spin and win the rally.",
    rules:
      "A top-down table with a net. Press in your half and drag: the racket follows your finger, and a quick swing through the ball adds speed and spin that curves it. A ball that crosses the rival's end line scores for you; a ball that leaves by a side line scores for the seat that did not hit it last. First to 7 points wins. Both players move at the same time, so the device needs 2 touch points.",
    steps: [
      "Send the ball past the other side's end line.",
      "Drag your racket; a quick swing through the ball adds speed and spin.",
      "Be first to 7 points.",
    ],
    load: () => import("../../games/102-table-tennis"),
  },
  {
    id: 104,
    slug: "bumper-arena",
    name: "Bumper Arena",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 9,
    blurb: "Shove the other cart off the deck into the water.",
    rules:
      "Each seat steers a bumper cart on a floating deck. Press in your half and drag to steer; let go and the cart glides. Crash into the rival to shove it, and the deck shrinks as the round goes on. A cart that leaves the deck loses the round. Best of 3 rounds. Both players steer at the same time, so the device needs 2 touch points.",
    steps: [
      "Shove the other cart off the shrinking deck.",
      "Press in your half and drag to steer; let go to glide.",
      "Win 2 rounds out of 3.",
    ],
    load: () => import("../../games/104-bumper-arena"),
  },
  {
    id: 111,
    slug: "beach-ball",
    name: "Otter Splash",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 9,
    blurb: "Bump the big ball past the other end of the pool.",
    rules:
      "Each seat steers a swimmer in its half of a pool with one big beach ball. Press and drag to swim, and tap with a second finger for a short splash dash. Bump the ball over the rival's end line to score. First to 3 goals wins, over at most 5 rounds. Both players swim at the same time, so the device needs 2 touch points.",
    steps: [
      "Bump the big ball over the other side's end line.",
      "Press and drag to swim, tap with a second finger to dash.",
      "Be first to 3 goals, or lead after 5 rounds.",
    ],
    load: () => import("../../games/111-beach-ball"),
  },
];
