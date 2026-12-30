import { defineGame, type LocalEntry as GameEntry } from "../../catalog";
import { PileSeat } from "./PileView";
import { pileCore } from "./pile";
import { TapSeat } from "./TapView";
import { tapCore } from "./tap";

/**
 * Built-in games for exercising the shell, the match runner, the split screen, multi-touch input,
 * the hand-over cover and the bots. They are listed on the home screen in development builds only
 * and are never part of the catalog.
 */
export const SANDBOX_ENTRIES: readonly GameEntry[] = [
  {
    id: 9001,
    slug: "sandbox-tap",
    name: "Sandbox: Tap Race",
    archetype: "RT",
    minTouchPoints: 2,
    hasBot: true,
    batch: 0,
    blurb: "Real-time test game: tap your half, first to 10.",
    rules:
      "Tap your half of the screen as fast as you can. The first to ten taps wins the round. Best of three rounds.",
    load: async () => ({ game: defineGame({ core: tapCore, Seat: TapSeat }) }),
  },
  {
    id: 9002,
    slug: "sandbox-pile",
    name: "Sandbox: Pile",
    archetype: "OT",
    minTouchPoints: 1,
    hasBot: true,
    batch: 0,
    blurb: "Turn-based test game with the hand-over cover.",
    rules:
      "Take one, two or three from the pile. Whoever takes the last one wins the round. The device is passed between turns.",
    load: async () => ({ game: defineGame({ core: pileCore, Seat: PileSeat }) }),
  },
];
