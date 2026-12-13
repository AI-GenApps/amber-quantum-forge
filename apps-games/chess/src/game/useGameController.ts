import { clockSetting, formatDate, parseFen, START_FEN, WHITE } from "@web-games/chess-core";
import { useEffect, useRef } from "preact/hooks";
import { type AppEnv, useApp } from "../app/AppContext";
import { useSignalValue } from "../app/hooks";
import type { GameRoute } from "../app/routes";
import { DEFAULT_NAMES, type GameInProgress } from "../save/types";
import { createAiRunner } from "./ai-runner";
import { createGameController, startingColor } from "./controller";
import type { GameController, GameSetup, GameView } from "./view-types";

const validStart = (fen: string | undefined): string =>
  fen !== undefined && parseFen(fen).ok ? fen : START_FEN;

/** flipAfterTurn wins; the legacy route flag only matters when the route has no seating choice. */
const faceToFaceOf = (route: GameRoute): boolean =>
  route.pass?.flipAfterTurn === undefined
    ? route.faceToFace === true
    : route.pass.flipAfterTurn === false;

/** A saved game's seating: flipAfterTurn when it has one, else the legacy flag. */
const savedFaceToFace = (game: GameInProgress): boolean =>
  game.flipAfterTurn === undefined ? game.faceToFace : !game.flipAfterTurn;

const buildController = (env: AppEnv, route: GameRoute): GameController => {
  const { state } = env.services;
  const saved = state.save.get().game;
  const resume = route.resume && saved !== null ? saved : null;
  const seed = resume?.seed ?? env.timing.nowMs() >>> 0;
  const setup: GameSetup =
    resume !== null
      ? {
          mode: resume.mode,
          opponent: resume.opponent,
          playerColor: resume.playerColor,
          seed,
          startedOn: resume.startedOn,
          time: resume.clock === null ? (resume.timeSetting ?? null) : clockSetting(resume.clock),
          faceToFace: resume.mode === "pass" && savedFaceToFace(resume),
          names: resume.mode === "pass" ? (resume.playerNames ?? DEFAULT_NAMES) : null,
          startFen: resume.initialFen,
          startMode: resume.startMode ?? "standard",
        }
      : {
          mode: route.mode,
          opponent: route.mode === "ai" ? route.opponent : null,
          playerColor: route.mode === "pass" ? WHITE : startingColor(route.side, seed),
          seed,
          startedOn: formatDate(env.services.today()),
          time: route.pass?.perSideClock ?? route.time ?? null,
          faceToFace: route.mode === "pass" && faceToFaceOf(route),
          names: route.mode === "pass" ? (route.pass?.names ?? DEFAULT_NAMES) : null,
          startFen: route.mode === "pass" ? validStart(route.pass?.startFen) : START_FEN,
          startMode: route.mode === "pass" ? (route.pass?.startMode ?? "standard") : "standard",
        };
  return createGameController(
    {
      state,
      runner: createAiRunner(env.timing),
      announce: (text) => env.announcer.say(text),
      emit: (event) => env.feedback.emit(event),
      now: env.timing.nowMs,
      every: env.timing.every,
    },
    setup,
    resume,
  );
};

export const useGameController = (
  route: GameRoute,
): { controller: GameController; view: GameView } => {
  const env = useApp();
  const ref = useRef<GameController | null>(null);
  if (ref.current === null) ref.current = buildController(env, route);
  const controller = ref.current;
  useEffect(() => {
    void controller.start();
    const offPause = env.lifecycle.onPause(() => {
      controller.pause();
      controller.checkpoint();
    });
    return () => {
      offPause();
      controller.checkpoint();
      controller.dispose();
      void env.services.store.flush();
    };
  }, [controller, env]);
  return { controller, view: useSignalValue(controller.view) };
};
