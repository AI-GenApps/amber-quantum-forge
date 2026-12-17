import type { BuildingId, TrackId } from "@web-games/crowd-cannon-core";
import { plural } from "@web-games/kit";
import { ESCAPE_ENABLED } from "../portal/flag";

/** Player-facing words for the rules; the numbers live in the core (`economy.ts`, `loadout.ts`). */

export interface ChampionCopy {
  readonly frame: string;
  readonly ability: string;
  readonly blurb: string;
}

export const CHAMPION_COPY: readonly ChampionCopy[] = [
  {
    frame: "champion-kiln-golem",
    ability: "Quake",
    blurb:
      "Walks up the hill and stomps every 1.5 s, hurting all Murk nearby, then pounds the spire.",
  },
  {
    frame: "champion-lumen-weaver",
    ability: "Bloom",
    blurb: "Blooms 40 glims at once, then doubles your fire rate for six seconds.",
  },
  {
    frame: "champion-sunlance-knight",
    ability: "Lance",
    blurb: "Charges through the Murk and strikes the spire for a huge blow, ignoring shields.",
  },
  {
    frame: "champion-hush-bell",
    ability: "Hush",
    blurb: "Freezes every Murk in a wide ring for five seconds, then tolls to hurt them all.",
  },
  {
    frame: "champion-gale-heron",
    ability: "Chain zap",
    blurb: "Hovers and zaps the three Murk nearest your horn, six times a second.",
  },
];

export const TRACK_COPY: Readonly<Record<TrackId, { name: string; blurb: string }>> = {
  fire: { name: "Horn speed", blurb: "Glims leave the horn faster." },
  hp: { name: "Glim hardiness", blurb: "Each glim survives more Murk contacts." },
  crowd: { name: "Muster size", blurb: "More glims already on the field at the start." },
  charge: { name: "Charge rate", blurb: "The champion meter fills faster." },
};

export const BUILDING_COPY: Readonly<
  Record<BuildingId, { name: string; frame: string; perLevel: string }>
> = {
  forge: { name: "Lantern Forge", frame: "building-lantern-forge", perLevel: "+2% fire speed" },
  muster: { name: "Muster Hall", frame: "building-muster-hall", perLevel: "+1 starting glim" },
  spire: { name: "Charge Spire", frame: "building-charge-spire", perLevel: "+3% charge gain" },
  wall: { name: "Bulwark Wall", frame: "building-bulwark-wall", perLevel: "+1 cannon integrity" },
  mint: { name: "Coin Mint", frame: "building-coin-mint", perLevel: "+4% coins" },
  chrono: {
    name: "Chronometer",
    frame: "building-chronometer",
    perLevel: "+3% par time for 3 stars",
  },
  greenhouse: { name: "Greenhouse", frame: "building-greenhouse", perLevel: "+15% daily coins" },
  beacon: {
    name: "Beacon Tower",
    frame: "building-beacon-tower",
    perLevel: "+4% charge at the start",
  },
};

export const SKIN_NAMES = ["Brass", "Verdigris", "Moonsilver"] as const;
export const SKIN_FRAMES = ["cannon-brass", "cannon-verdigris", "cannon-moonsilver"] as const;

export interface Lesson {
  readonly title: string;
  readonly text: string;
}

export const LESSONS: readonly Lesson[] = [
  {
    title: "Slide the horn",
    text: "Drag anywhere on the field (or press the left and right arrow keys) to slide the horn. It fires a stream of glims on its own.",
  },
  {
    title: "Light the gates",
    text: "Steer the stream through gates. A times gate multiplies glims, a plus gate adds a limited pool, a minus gate taxes the pool, and a divide gate halves the stream. The prism spreads the stream without changing its size.",
  },
  {
    title: "Glims cancel Murk",
    text: "Every glim cancels one Murkling. Hulks absorb several glims and Wardens many more. Murk that reaches the horn breaks its integrity; lose it all and the level is lost.",
  },
  {
    title: "Topple the spire",
    text: "Glims that reach the top hit the spire. Bring its health to zero before the Murk breaks through and before three minutes pass.",
  },
  {
    title: "Call a champion",
    text: "The ring fills with charge from kills and gates. When it is full, tap the champion button (or press Space) to send your champion.",
  },
  {
    title: "Lantern Swap",
    text: "From level 10 the horn can switch between warm (round glims) and cool (diamond glims). A tinted gate only changes glims of its own colour. Press the swap button or S.",
  },
  {
    title: "Grow your hill",
    text: "Coins buy horn upgrades, champions and buildings on the Lantern Isle. Stars show how well you played: one for a win, two for a healthy horn, three for a fast, clean win.",
  },
  {
    title: "Daily challenge",
    text: "Once a day everyone gets the same board. You have one scored try and unlimited practice. Clear level 5 to open it.",
  },
];

/**
 * The controls list. A touch-only device has no keyboard, so its list leaves out the key rows and the
 * key names: the player drags and taps the two buttons.
 */
export const controlRows = (touchOnly: boolean): readonly (readonly [string, string])[] =>
  touchOnly
    ? [
        ["Drag", "Slide the horn"],
        ["The champion button", "Call your champion"],
        ["The swap button", "Swap the lantern light"],
      ]
    : [
        ["Drag, or move the mouse", "Slide the horn"],
        ["Left and right arrows, A and D", "Slide the horn"],
        ["Space, Enter or the champion button", "Call your champion"],
        ["S, Q or the swap button", "Swap the lantern light"],
        [ESCAPE_ENABLED ? "Escape or P" : "P", "Pause"],
      ];

export const CREDITS: readonly string[] = [
  "Design, code and sound: built for this game with the shared web games kit.",
  "Art: generated for this game, drawn in a dusk lantern style. No stock images.",
  "Sounds are made in code with the Web Audio API.",
  "Made with Preact and PixiJS.",
];

/** What the screen reader hears when a battle ends: "1 star", never "1 stars". */
export const resultLine = (won: boolean, stars: number): string =>
  won
    ? `Victory with ${stars} ${plural(stars, "star", "stars")}.`
    : "Defeat. The Murk broke through.";

/**
 * The line under "Account" in Settings. It says what the cloud save does for this account and, for a
 * guest, how to reach it from another device (or that this build cannot sign in), so it never
 * promises a sign-in the Account sheet cannot offer. After sign out or deletion (`paused`) it says
 * the cloud save is off, because nothing is uploaded until the player turns it on again.
 */
export const accountNote = (
  kind: "guest" | "apple" | "google" | null,
  canSignIn: boolean,
  paused = false,
): string => {
  if (paused) {
    return "Cloud save is off on this device. Your progress stays here and nothing is uploaded until you turn it on in Account.";
  }
  if (kind === "apple" || kind === "google") {
    return "Your progress and daily score are saved to your account and follow you to any device you sign in on.";
  }
  return canSignIn
    ? "You are playing as a guest. Your progress is saved to the cloud, but only this device can reach it until you sign in with Apple or Google."
    : "You are playing as a guest. Your progress is saved to the cloud for this device only. Signing in is not available in this build.";
};

/** What "Reset progress" does to the cloud save, for the confirmation: never a promise it cannot keep. */
export type ResetCloud = "off" | "connected" | "unknown";

export const resetNote = (cloud: ResetCloud, eraseCloud: boolean): string => {
  if (cloud === "off") {
    return "Cloud save is off on this device, so only this device is affected.";
  }
  if (cloud === "unknown") return "A cloud save, if there is one, is not changed.";
  return eraseCloud
    ? "Your cloud save is erased too. It cannot be restored."
    : "Your cloud save is not changed, so this device gets your stars and coins back from it the next time it syncs. Tick the box to erase the cloud save as well.";
};
