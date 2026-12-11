import {
  type Color,
  chooseMove,
  getPersona,
  outcomeFor,
  type PersonaId,
  toSan,
} from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { expect } from "vitest";
import { createAiRunner } from "../../src/game/ai-runner";
import { createGameController } from "../../src/game/controller";
import type { GameController, GameSetup, GameView } from "../../src/game/view-types";
import type { GameInProgress } from "../../src/save/types";
import { createServices, type Services } from "../../src/services";
import { settle } from "./solve";

export const NOW = new Date(2026, 11, 10, 12, 0, 0);
export const MAX_PLIES = 160;

export const open = async (): Promise<Services> => {
  const services = createServices({ adapter: createMemoryAdapter(), clock: () => NOW, delayMs: 0 });
  await services.start();
  return services;
};

export const controllerFor = (
  services: Services,
  mode: GameSetup["mode"],
  opponent: PersonaId | null,
  playerColor: Color,
  seed: number,
  resume: GameInProgress | null = null,
): GameController =>
  createGameController(
    {
      state: services.state,
      runner: createAiRunner({ aiDelayMs: () => 0, wait: async () => undefined }),
      announce: () => undefined,
      emit: () => undefined,
      now: () => 0,
      every: () => () => undefined,
    },
    { mode, opponent, playerColor, seed, startedOn: "2026-12-10", time: null, faceToFace: false },
    resume,
  );

export const playSan = async (controller: GameController, san: string): Promise<void> => {
  const view = controller.view.get();
  const move = view.legal.find((candidate) => toSan(view.position, candidate) === san);
  if (move === undefined) throw new Error(`${san} is not legal`);
  expect(controller.play(move)).toBe(true);
  await settle();
};

export const playOut = async (controller: GameController): Promise<GameView> => {
  await controller.start();
  await settle();
  for (let guard = 0; guard < MAX_PLIES * 4; guard += 1) {
    const view = controller.view.get();
    if (view.finished !== null) return view;
    if (!view.interactive) {
      await settle();
      continue;
    }
    if (view.sans.length >= MAX_PLIES) {
      controller.resign();
      continue;
    }
    const move = chooseMove(view.position, getPersona("odette"), view.sans.length * 31 + 7);
    if (move === null) throw new Error("no move");
    controller.play(move);
    await settle();
  }
  throw new Error("the game did not finish");
};

export const expectedRating = (
  rating: number,
  games: number,
  opponent: number,
  score: number,
): number => {
  const k = games < 20 ? 32 : 20;
  const expected = 1 / (1 + 10 ** ((opponent - rating) / 400));
  const change = k * (score - expected);
  const rounded = Math.round(Math.abs(change)) * Math.sign(change);
  return Math.max(100, rating + rounded);
};

export const scoreOf = (token: string, human: Color): number => {
  const outcome = outcomeFor(token as "1-0" | "0-1" | "1/2-1/2", human);
  return outcome === "win" ? 1 : outcome === "draw" ? 0.5 : 0;
};
