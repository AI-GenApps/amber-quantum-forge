import { z } from "zod";
import { isPilot, type PairGame } from "./games";

const scalar = z.union([
  z.string().max(32),
  z.number().finite().min(-10000).max(10000),
  z.boolean(),
  z.null(),
]);
const typedAction = z.looseObject({ type: z.string().min(1).max(24) }).refine(
  (obj) => {
    const keys = Object.keys(obj);
    return keys.length <= 8 && keys.every((k) => scalar.safeParse(obj[k]).success);
  },
  { message: "Invalid realtime action payload" },
);
export const realtimeAction = z.union([
  typedAction,
  z.strictObject({ answer: z.int().min(-1000).max(1000) }),
  z.strictObject({ pick: z.enum(["rock", "paper", "scissors"]) }),
  z.strictObject({ tap: z.int().min(0).max(15) }),
]);
export type RealtimeAction = z.infer<typeof realtimeAction>;

const motionTypes = new Set(["move", "steer", "slide", "aim", "draw", "stick"]);
export function isMotionAction(input: unknown): boolean {
  if (!input || typeof input !== "object" || !("type" in input)) return false;
  const type = (input as Record<string, unknown>).type;
  return typeof type === "string" && motionTypes.has(type) && ("x" in input || "dx" in input);
}

const seat = z.enum(["p1", "p2"]);
export const seatView = z.looseObject({ you: seat });

export function acceptsAction(slug: PairGame, input: Record<string, unknown>): boolean {
  if (!isPilot(slug)) return realtimeAction.safeParse(input).success;
  if ("board" in input) return slug === "super-tic-tac-toe";
  if ("pit" in input) return slug === "mancala";
  if ("line" in input) return slug === "dots-and-boxes";
  if ("cell" in input)
    return (
      slug === "reversi" ||
      (slug === "tic-tac-toe" && typeof input.cell === "number" && input.cell <= 8)
    );
  if ("column" in input) return slug === "four-in-a-row";
  if ("row" in input) return slug === "bubble-nim";
  if ("type" in input) {
    if (input.type === "tap") return slug === "palm-slap" && Object.keys(input).length === 1;
    if (input.type === "release") return slug === "air-hockey" && Object.keys(input).length === 1;
    if (input.type === "move")
      return (
        slug === "air-hockey" &&
        typeof input.x === "number" &&
        typeof input.y === "number" &&
        input.x >= -500 &&
        input.x <= 500 &&
        input.y >= -500 &&
        input.y <= 500 &&
        Object.keys(input).length === 3
      );
  }
  return false;
}

export function validateView(
  slug: PairGame,
  raw: unknown,
  pilotViews: Record<string, z.ZodType<{ you: "p1" | "p2" }>>,
) {
  if (isPilot(slug)) {
    const schema = pilotViews[slug];
    if (schema) return schema.safeParse(raw);
  }
  return seatView.safeParse(raw);
}
