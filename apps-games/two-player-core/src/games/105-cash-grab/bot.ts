import type { Rng } from "@web-games/kit";
import type { Bot, BotLevel } from "../../bot/types";
import {
  CASH_LEVELS,
  choosePiece,
  GOAL,
  NOTE_SPREAD,
  rollNotes,
  START_JITTER,
  stepLength,
} from "./bot-plan";
import { HEIGHT, WIDTH } from "./constants";
import type { CashAction, CashView, Finger, LootView } from "./types";

type Phase = "idle" | "grab" | "carry" | "release";

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

const find = (view: CashView, id: number | null): LootView | null =>
  view.loot.find((l) => l.id === id) ?? null;

/** Where finger `index` of `count` stands relative to the piece: a note takes two, spread apart. */
const offsetOf = (index: number, count: number): number =>
  count < 2 ? 0 : index === 0 ? -NOTE_SPREAD : NOTE_SPREAD;

/**
 * Bot class E: a scripted driver. It waits a retarget delay, picks a piece in its own half, puts
 * one finger on a coin (two on a note, one after the other), drags the piece to its safe at a
 * fixed finger speed (well under the 700 pt/s cap), lifts its fingers and waits again. It
 * submits the same down, move and up inputs a player does, one input per step, and reads only its
 * own view. Keeps its plan in a closure, so each seat needs its own instance; the runner calls
 * `reset` at the start of every round.
 */
export const createCashBot = (): Bot<CashView, CashAction | null> => {
  let phase: Phase = "idle";
  let readyAt: number | null = null;
  let allowNotes = true;
  let target: number | null = null;
  let turn = 0;

  const toIdle = (view: CashView, level: BotLevel, rng: Rng): void => {
    phase = "idle";
    target = null;
    readyAt = view.tick + CASH_LEVELS[level].retarget;
    allowNotes = rollNotes(CASH_LEVELS[level], rng);
  };

  const release = (view: CashView, level: BotLevel, rng: Rng): CashAction | null => {
    const finger = view.fingers[0];
    if (finger) return { type: "up", id: finger.id };
    toIdle(view, level, rng);
    return null;
  };

  const carry = (view: CashView, level: BotLevel, rng: Rng): CashAction | null => {
    const piece = find(view, target);
    if (piece === null || piece.holder !== "you" || !piece.lifted || view.fingers.length === 0) {
      phase = "release";
      return release(view, level, rng);
    }
    const count = view.fingers.length;
    const index = turn % count;
    const finger = view.fingers[index] as Finger;
    turn += 1;
    const goal = {
      x: clamp(GOAL.x + offsetOf(index, count), 0, WIDTH),
      y: clamp(GOAL.y, 0, HEIGHT),
    };
    const dx = goal.x - finger.x;
    const dy = goal.y - finger.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) return null;
    const len = Math.min(dist, stepLength(CASH_LEVELS[level].speed, count));
    return {
      type: "move",
      id: finger.id,
      x: finger.x + (dx / dist) * len,
      y: finger.y + (dy / dist) * len,
    };
  };

  const grab = (view: CashView, level: BotLevel, rng: Rng): CashAction | null => {
    const first = view.fingers[0];
    const piece = first?.loot == null ? null : find(view, first.loot);
    if (!first || !piece) {
      phase = "release";
      return release(view, level, rng);
    }
    target = piece.id;
    if (piece.kind === "coin" || piece.lifted) {
      phase = "carry";
      return carry(view, level, rng);
    }
    if (view.fingers.length === 1) {
      return { type: "down", id: first.id + 1, x: piece.x + NOTE_SPREAD, y: piece.y };
    }
    phase = "release";
    return release(view, level, rng);
  };

  const idle = (view: CashView, level: BotLevel, rng: Rng): CashAction | null => {
    const setting = CASH_LEVELS[level];
    if (readyAt === null) {
      readyAt = view.tick + setting.retarget + rng.range(0, START_JITTER);
      allowNotes = rollNotes(setting, rng);
    }
    if (view.tick < readyAt) return null;
    if (view.fingers.length > 0) {
      phase = "release";
      return release(view, level, rng);
    }
    const piece = choosePiece(view, level, allowNotes);
    if (piece === null) return null;
    target = piece.id;
    phase = "grab";
    const shift = piece.kind === "note" ? -NOTE_SPREAD : 0;
    return { type: "down", id: 0, x: clamp(piece.x + shift, 0, WIDTH), y: piece.y };
  };

  return {
    reset() {
      phase = "idle";
      readyAt = null;
      target = null;
      turn = 0;
    },
    pick(view, rng, level) {
      if (view.over) return null;
      if (phase === "grab") return grab(view, level, rng);
      if (phase === "carry") return carry(view, level, rng);
      if (phase === "release") return release(view, level, rng);
      return idle(view, level, rng);
    },
  };
};
