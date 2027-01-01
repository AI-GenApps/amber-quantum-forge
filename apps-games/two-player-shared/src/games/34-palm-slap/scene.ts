import type { MatchMode } from "@web-games/two-player-core";
import type { PalmView, Verdict } from "@web-games/two-player-core/games/34-palm-slap";
import {
  DODGE_HOLD,
  LIVE_STEPS,
  TARGET_POINTS,
} from "@web-games/two-player-core/games/34-palm-slap";
import { fill } from "../../i18n";
import { resultText } from "../../kits/messages/result";
import { seatText } from "../../shell/messages/seats";
import { opponentName, sideText, winText } from "../../shell/seats";
import { text as gameText } from "./messages";

/** The scene is drawn on a 390 by 380 board that scales to the seat, so hands keep their shape. */
export const SCENE = { width: 390, height: 380 } as const;
export const CENTRE_X = SCENE.width / 2;
/** Palm centre of the hand at rest: the rival's is turned half a turn near the top. */
export const REST_Y = { mine: 272, rival: 90 } as const;
/** How far a slap travels from rest to meet the other hand's fingertips. */
export const SLAP_REACH = 76;
/** How far a dodging hand slides sideways. */
const DODGE_SHIFT = 104;
/** The timer ring sits at the left edge of the scene. */
export const RING = { x: 50, y: 181, r: 31 } as const;

export const RING_LENGTH = 2 * Math.PI * RING.r;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

/** Hands in a seat's frame: "mine" is the one at the bottom, "rival" the one turned toward it. */
export type Owner = "mine" | "rival";

export interface HandPose {
  readonly x: number;
  readonly y: number;
  readonly dodged: boolean;
  /** 0 to 1 how far this hand's slap has travelled; 0 for a hand that is not slapping. */
  readonly slap: number;
}

/** Whether the defender's hand is held away: while the dodge span runs, and shown after a safe dodge. */
const isDodged = (view: PalmView): boolean => {
  if (view.dodgeActive) return true;
  if (view.phase !== "result") return false;
  return view.verdict === "miss" || view.verdict === "flinch";
};

/** Where one hand is drawn. The attacker's moves toward the rival's fingertips, the defender's slides aside. */
export const handPose = (view: PalmView, owner: Owner): HandPose => {
  const mine = owner === "mine";
  const attacking = mine === (view.role === "attacker");
  const rest = REST_Y[owner];
  if (attacking) {
    const slap = view.flight === null ? 0 : clamp01(view.flight);
    const direction = mine ? -1 : 1;
    return { x: CENTRE_X, y: rest + direction * SLAP_REACH * slap, dodged: false, slap };
  }
  const dodged = isDodged(view);
  // The defender slides to their own right, which is the opposite way round on the other side.
  const shift = dodged ? (mine ? DODGE_SHIFT : -DODGE_SHIFT) : 0;
  return { x: CENTRE_X + shift, y: rest, dodged, slap: 0 };
};

export const secondsLeft = (view: PalmView): number =>
  view.phase === "live" ? Math.max(0, Math.ceil((view.ringLeft * LIVE_STEPS) / 60)) : 0;

/** Steps left of the dodge hold, for the small dodge meter; 0 when no dodge is held. */
const _dodgeLeft = (view: PalmView): number =>
  view.dodgeAt === null || !view.dodgeActive
    ? 0
    : Math.max(0, DODGE_HOLD - (view.t - view.dodgeAt)) / DODGE_HOLD;

type LabelTone = "slap" | "dodge" | "result" | "plain" | "won";

export interface Label {
  readonly text: string;
  readonly tone: LabelTone;
}

const verdictLabel = (verdict: Verdict, view: PalmView, rival: string): Label => {
  const attacker = view.role === "attacker";
  const scoredByMe = view.scorer === view.you;
  switch (verdict) {
    case "hit":
      return {
        text: scoredByMe ? gameText.smack : fill(gameText.slappedBy, { name: rival }),
        tone: "result",
      };
    case "miss":
      return { text: attacker ? gameText.dodgedNoPoint : gameText.safe, tone: "result" };
    case "flinch":
      return {
        text: scoredByMe ? gameText.theyFlinched : fill(gameText.flinched, { name: rival }),
        tone: "result",
      };
    default:
      return {
        text: scoredByMe ? gameText.theyFroze : fill(gameText.froze, { name: rival }),
        tone: "result",
      };
  }
};

/** The banner under the hands: the seat's role while live, then what happened. */
export const labelFor = (
  view: PalmView,
  phase: string,
  isBot: boolean,
  mode: MatchMode = "friend",
): Label => {
  const rival = opponentName(mode, view.you);
  if (phase === "countdown") return { text: gameText.getReady, tone: "plain" };
  if (view.winner !== null) {
    if (view.winner === "draw") return { text: seatText.aDraw, tone: "plain" };
    const won = view.winner === view.you;
    const line = won
      ? sideText(mode, view.winner, resultText.youWin, resultText.wins)
      : winText(mode, view.winner);
    return { text: line, tone: won ? "won" : "plain" };
  }
  if (view.phase === "ready") return { text: gameText.getReady, tone: "plain" };
  if (view.phase === "result" && view.verdict !== null)
    return verdictLabel(view.verdict, view, rival);
  const attacker = view.role === "attacker";
  if (isBot) return { text: attacker ? gameText.botSlaps : gameText.botDodges, tone: "plain" };
  if (attacker) {
    return view.slapAt === null
      ? { text: gameText.slap, tone: "slap" }
      : { text: gameText.slapped, tone: "plain" };
  }
  return view.dodgeAt === null
    ? { text: gameText.dodge, tone: "dodge" }
    : { text: gameText.dodged, tone: "plain" };
};

export const GOAL = TARGET_POINTS;
