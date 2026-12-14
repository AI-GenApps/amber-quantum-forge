import { createWorld, type World, type WorldOptions } from "../index";

const { createRng, createRngFromState } = await import("@web-games/kit");

/** createWorld with the seeded generator injected, the way a game wires it. */
export const makeWorld = (options: Omit<WorldOptions, "rng" | "restoreRng">): World =>
  createWorld({ ...options, rng: createRng(options.seed), restoreRng: createRngFromState });
