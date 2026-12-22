import type { GameEntry } from "../types";

/**
 * Batch 6: reaction, physics and aim games. `minTouchPoints` follows each core's metadata (109 Beat
 * Match needs two thumbs per seat). Keep entries in plan order within the batch.
 */
export const BATCH_6: readonly GameEntry[] = [
  {
    id: 17,
    slug: "track-racers",
    name: "Track Racers",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 6,
    blurb: "Hold to race, lift before the bends.",
    rules:
      "Hold your half to speed up your car round the loop and lift to slow down. Flames warn you that you are too fast for a bend; stay too fast inside it and your car spins out and sits still for a moment. First car over 3 laps wins the race. First to 2 races wins.",
    steps: [
      "Win 2 races of 3 laps each.",
      "Hold your half to speed up, lift to slow down.",
      "Ease off before bends: flames mean you will spin out.",
    ],
    load: () => import("../../games/17-track-racers"),
  },
  {
    id: 30,
    slug: "knife-toss",
    name: "Knife Toss",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 6,
    blurb: "Throw blades into the spinning log.",
    rules:
      "Tap your half to throw a blade into the log. Each seat gets 7 blades per log. A blade that lands clear of the others sticks and scores 1; one that hits another blade falls and costs you 1. The log splits when 8 blades are stuck or both seats are out of blades. First to 20 points wins.",
    steps: [
      "Be first to 20 points.",
      "Tap your half to throw a blade into the spinning log.",
      "A clean stick scores 1; hitting a blade costs 1.",
    ],
    load: () => import("../../games/30-knife-toss"),
  },
  {
    id: 50,
    slug: "bow-rush",
    name: "Bow Rush",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 6,
    blurb: "Draw, aim and pop the targets first.",
    rules:
      "Press and slide to move your bow, hold until the ring fills to load it, then lift to fire. Lift too early and the arrow fizzles. Hit the drifting discs to pop them: gold ones count 2. First to 70 targets wins.",
    steps: [
      "Pop 70 targets before the other side does.",
      "Slide to aim, hold until the ring fills, lift to fire.",
      "Gold targets count 2.",
    ],
    load: () => import("../../games/50-bow-rush"),
  },
  {
    id: 78,
    slug: "castle-smash",
    name: "Castle Smash",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 6,
    blurb: "Charge the cannon and smash the army.",
    rules:
      "An army marches at your wall. Hold your half to charge the cannon and lift to fire: the longer you hold, the farther the ball lands. A ball smashes soldiers in its splash and scores for you. A soldier that reaches your wall scores for the sender. First to 15 points wins.",
    steps: [
      "Be first to 15 points.",
      "Hold to charge the cannon, lift to fire farther.",
      "Smash soldiers to score; any that reach your wall score for the sender.",
    ],
    load: () => import("../../games/78-castle-smash"),
  },
  {
    id: 109,
    slug: "beat-match",
    name: "Beat Match",
    archetype: "RT",
    minTouchPoints: 4,
    hasBot: true,
    batch: 6,
    blurb: "Tap the pads as the notes arrive.",
    rules:
      "Two pads sit in your half. Tap each pad as a note reaches it: a close tap is Perfect (+2) or Good (+1), a miss or a wrong tap costs 1 point. Both seats get the same song. The most points at the end wins. A double note needs both thumbs, so this game needs a device with 4 touch points.",
    steps: [
      "Have the most points when the song ends.",
      "Tap each pad as its note arrives.",
      "Perfect +2, Good +1; a miss or wrong tap costs 1.",
    ],
    load: () => import("../../games/109-beat-match"),
  },
  {
    id: 21,
    slug: "flip-runner",
    name: "Flip Runner",
    archetype: "RP",
    minTouchPoints: 2,
    hasBot: true,
    batch: 6,
    blurb: "Tap to flip walls and dodge the gaps.",
    rules:
      "Your runner clings to one wall of its corridor. Tap your half to flip to the other wall before a gap or spike strip arrives. A hit puts you out, and the last runner left wins the round; a round where both are out together is a draw with no point. First to 3 rounds wins, at most 5 rounds.",
    steps: [
      "Outlast the other runner; win 3 rounds.",
      "Tap your half to flip to the other wall.",
      "Dodge gaps and spikes: one hit and you are out.",
    ],
    load: () => import("../../games/21-flip-runner"),
  },
  {
    id: 20,
    slug: "quick-shot",
    name: "Quick Shot",
    archetype: "AS",
    minTouchPoints: 2,
    hasBot: true,
    batch: 6,
    blurb: "Two taps: lock the line, lock the height.",
    rules:
      "Tap once to lock the sweeping sideways line and tap again to lock the height and fire. Hit a board to score: big boards give 1, small ones give 2. A miss costs a moment of recovery. First to 10 points wins.",
    steps: [
      "Be first to 10 points.",
      "Tap once to lock sideways, again to lock height and fire.",
      "Big boards score 1, small boards score 2.",
    ],
    load: () => import("../../games/20-quick-shot"),
  },
  {
    id: 38,
    slug: "spot-kicks",
    name: "Spot Kicks",
    archetype: "AS",
    minTouchPoints: 2,
    hasBot: true,
    batch: 6,
    blurb: "Pick a corner: kick or dive, both blind.",
    rules:
      "A penalty shoot-out with a blind choice. The kicker swipes Left, Centre or Right and the keeper dives at the same time; neither sees the other until both lock. The same side is a save, anything else is a goal. Roles swap every kick. First to 5 goals, checked after each pair of kicks, wins.",
    steps: [
      "Be first to 5 goals, checked after each pair of kicks.",
      "Swipe left, up or right to kick or to dive.",
      "Matching sides is a save; roles swap every kick.",
    ],
    load: () => import("../../games/38-spot-kicks"),
  },
  {
    id: 3,
    slug: "snow-fight",
    name: "Snow Fight",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 6,
    blurb: "Pull back and lob a snowball over the mound.",
    rules:
      "Take turns. Drag back from your thrower to aim and lift to throw: the longer the pull, the harder the throw, and a snow mound sits in the way. A direct hit costs the rival 34 health, a splash close to them costs 12. Empty the rival's health to win the round. First to 2 rounds wins.",
    steps: [
      "Empty the other side's health to take a round; win 2.",
      "Drag back from your thrower, lift to throw.",
      "Lob over the mound: a direct hit does the most damage.",
    ],
    load: () => import("../../games/3-snow-fight"),
  },
  {
    id: 18,
    slug: "bullseye-bow",
    name: "Bullseye Bow",
    archetype: "AS",
    minTouchPoints: 1,
    hasBot: true,
    batch: 6,
    blurb: "Steady the sight, mind the wind, hit the gold.",
    rules:
      "Take turns shooting arrows at the target in three ends of 2 arrows each. Drag to move the sight, which sways and tires, allow for the wind, and lift to fire. Inner rings score more, up to 10. The higher total after 12 arrows wins.",
    steps: [
      "Score the most with 6 arrows each, over three ends.",
      "Drag to move the swaying sight, lift to shoot.",
      "Allow for the wind; the gold centre scores 10.",
    ],
    load: () => import("../../games/18-bullseye-bow"),
  },
];
