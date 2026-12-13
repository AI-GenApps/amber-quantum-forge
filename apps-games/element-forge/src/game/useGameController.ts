import {
  bookTiers,
  CATALYST,
  ELEMENTS,
  type ForgeEvent,
  movesUntilCatalyst,
} from "@web-games/element-forge-core";
import { useBackInterceptor } from "@web-games/kit";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { describeMove } from "../a11y/labels";
import type { AppEnv } from "../app/AppContext";
import { useApp } from "../app/AppContext";
import type { Burst } from "../board/Board";
import { advanceModel, type BoardModel, modelFromBoard } from "../board/tiles";
import { reportGameEnd } from "../online/report";
import {
  commitMove,
  commitUndo,
  dailyOf,
  freshTiers,
  giveUp,
  startClassic,
  startDaily,
  utcToday,
} from "../state/progress";
import {
  type Mode,
  newSession,
  restoreSession,
  type Session,
  sessionCanUndo,
  sessionOver,
  tryMove,
  tryUndo,
} from "../state/session";
import { t } from "../strings";
import { shareText } from "./shareText";
import type { GameResult, SheetName } from "./types";

interface Start {
  readonly session: Session;
  /** A daily board that was already used up: shown read-only. */
  readonly locked: boolean;
}

/** Reads the game to play from the store, creating it when it is missing. */
const begin = (env: AppEnv, mode: Mode): Start => {
  if (mode === "daily") {
    const today = utcToday(env.now());
    if (!dailyOf(env.store.get(), today)) env.store.update((save) => startDaily(save, today));
    const record = dailyOf(env.store.get(), today) ?? env.store.get().daily;
    if (!record) return { session: newSession("daily", 0, today), locked: true };
    return {
      session: restoreSession("daily", record.date, record.run),
      locked: record.status !== "playing",
    };
  }
  if (!env.store.get().classic) {
    env.store.update((save) => startClassic(save, env.randomSeed()));
  }
  const saved = env.store.get().classic;
  const session = saved ? restoreSession("classic", null, saved) : newSession("classic", 0);
  return { session, locked: false };
};

const resultOf = (
  session: Session,
  kind: GameResult["kind"],
  bestBefore: number,
  gamesBefore: number,
): GameResult => {
  const { state } = session.run;
  return {
    kind,
    score: state.score,
    tier: state.top,
    moves: session.run.moves.length,
    found: bookTiers(state.discovered).length,
    newBest: gamesBefore > 0 && state.score > bestBefore,
  };
};

const burstsOf = (events: readonly ForgeEvent[], moveNumber: number): Burst[] =>
  events.flatMap((event) =>
    event.type === "merge"
      ? [
          {
            key: `${moveNumber}-${event.at}`,
            cell: event.at,
            tier: event.tier,
            catalyst: event.catalyst,
          },
        ]
      : [],
  );

export interface GameController {
  readonly session: Session;
  readonly model: BoardModel;
  readonly bursts: readonly Burst[];
  readonly sheet: SheetName;
  readonly result: GameResult | null;
  readonly toast: string | null;
  /** True when no move can be played: game over, ended, or a used-up daily board. */
  readonly frozen: boolean;
  readonly locked: boolean;
  readonly over: boolean;
  readonly best: number;
  readonly undoLeft: number;
  readonly canUndo: boolean;
  readonly movesToCatalyst: number;
  readonly catalystOnBoard: boolean;
  move(direction: number): void;
  undo(): void;
  openSheet(sheet: SheetName): void;
  closeSheet(): void;
  endGame(): void;
  playAgain(): void;
  share(): Promise<void>;
  dismissToast(): void;
}

export function useGameController(mode: Mode): GameController {
  const env = useApp();
  const [start] = useState(() => begin(env, mode));
  const [session, setSession] = useState(start.session);
  const [model, setModel] = useState(() => modelFromBoard(start.session.run.state.board));
  const [bursts, setBursts] = useState<readonly Burst[]>([]);
  const [sheet, setSheet] = useState<SheetName>("none");
  const [result, setResult] = useState<GameResult | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [ended, setEnded] = useState(false);
  const live = useRef({ session: start.session, model, ended: false, sheet: "none" as SheetName });
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const id of pending) window.clearTimeout(id);
    };
  }, []);

  const locked = start.locked;
  const over = sessionOver(session);
  const frozen = locked || ended || over;

  const open = useCallback((next: SheetName) => {
    live.current.sheet = next;
    setSheet(next);
  }, []);
  const closeSheet = useCallback(() => open("none"), [open]);
  const interceptBack = useCallback(() => {
    if (live.current.sheet === "none") return false;
    open("none");
    return true;
  }, [open]);
  useBackInterceptor(env.router, sheet !== "none", interceptBack);

  const showResultLater = (): void => {
    const delay = env.settings.effectiveReducedMotion() ? 0 : 650;
    timers.current.push(window.setTimeout(() => open("result"), delay));
  };

  const move = (direction: number): void => {
    const current = live.current;
    if (locked || current.ended || current.sheet !== "none") return;
    const outcome = tryMove(current.session, direction);
    if (!outcome) {
      if (!sessionOver(current.session)) env.feedback.emit({ type: "illegal" });
      return;
    }
    const before = env.store.get();
    const fresh = freshTiers(before, outcome.session);
    const nextModel = advanceModel(current.model, outcome.events);
    current.session = outcome.session;
    current.model = nextModel;
    setSession(outcome.session);
    setModel(nextModel);
    setBursts(burstsOf(outcome.events, outcome.session.run.moves.length));
    env.store.update((save) => commitMove(save, outcome.session, outcome.events));
    sound(outcome.events, fresh);
    const { state } = outcome.session.run;
    const discovery = fresh.filter((tier) => tier > 0).map((tier) => ELEMENTS[tier]?.name ?? "");
    if (discovery.length > 0) setToast(t("game.discovered", { name: discovery.join(", ") }));
    env.announcer.say(
      [
        describeMove(direction, outcome.events, state.score),
        discovery.length > 0 ? t("game.discovered", { name: discovery.join(", ") }) : "",
      ]
        .filter((part) => part !== "")
        .join(" "),
    );
    if (outcome.events.some((event) => event.type === "over")) {
      reportGameEnd(env.online, env.store.get(), mode);
      setResult(resultOf(outcome.session, "over", before.profile.best, before.profile.games));
      showResultLater();
    } else if (outcome.events.some((event) => event.type === "win")) {
      open("win");
    }
  };

  const sound = (events: readonly ForgeEvent[], fresh: readonly number[]): void => {
    const merges = events.flatMap((event) => (event.type === "merge" ? [event] : []));
    const top = merges.reduce<(typeof merges)[number] | null>(
      (best, event) => (best === null || event.tier > best.tier ? event : best),
      null,
    );
    if (top) env.feedback.emit({ type: "merge", tier: top.tier, catalyst: top.catalyst });
    else env.feedback.emit({ type: "slide" });
    if (events.some((event) => event.type === "catalyst")) env.feedback.emit({ type: "catalyst" });
    if (fresh.some((tier) => tier > 0)) env.feedback.emit({ type: "discover" });
    if (events.some((event) => event.type === "win")) env.feedback.emit({ type: "win" });
    if (events.some((event) => event.type === "over")) env.feedback.emit({ type: "over" });
  };

  const undo = (): void => {
    const current = live.current;
    if (locked || current.ended || current.sheet !== "none") return;
    const previous = tryUndo(current.session);
    if (!previous) return;
    const nextModel = modelFromBoard(previous.run.state.board, current.model.nextId, "restore");
    current.session = previous;
    current.model = nextModel;
    setSession(previous);
    setModel(nextModel);
    setBursts([]);
    env.store.update((save) => commitUndo(save, previous));
    env.feedback.emit({ type: "tap" });
    env.announcer.say(t("a11y.undone", { score: previous.run.state.score }));
  };

  const endGame = (): void => {
    const current = live.current;
    if (locked || current.ended) return;
    const before = env.store.get();
    const ending = current.session;
    env.store.update((save) => giveUp(save, ending));
    reportGameEnd(env.online, env.store.get(), mode);
    current.ended = true;
    setEnded(true);
    setResult(resultOf(ending, "ended", before.profile.best, before.profile.games));
    open("result");
  };

  const playAgain = (): void => {
    if (mode !== "classic") return;
    env.store.update((save) => startClassic(save, env.randomSeed()));
    const saved = env.store.get().classic;
    if (!saved) return;
    const fresh = restoreSession("classic", null, saved);
    const nextModel = modelFromBoard(fresh.run.state.board, live.current.model.nextId);
    live.current = { session: fresh, model: nextModel, ended: false, sheet: "none" };
    setSession(fresh);
    setModel(nextModel);
    setBursts([]);
    setResult(null);
    setEnded(false);
    setSheet("none");
  };

  const share = async (): Promise<void> => {
    if (!result) return;
    const text = shareText({
      tier: result.tier,
      score: result.score,
      moves: result.moves,
      date: session.date,
    });
    const outcome = await env.share({ title: t("app.title"), text });
    if (outcome.cancelled) return;
    if (outcome.path === "clipboard") setToast(t("game.copied"));
    else if (outcome.ok) setToast(t("game.shared"));
    else setToast(t("game.shareUnavailable"));
  };

  const { state } = session.run;
  const profileBest = env.store.get().profile.best;
  return {
    session,
    model,
    bursts,
    sheet,
    result,
    toast,
    frozen,
    locked,
    over,
    best: Math.max(profileBest, state.score),
    undoLeft: session.run.undosLeft,
    canUndo: !frozen && sessionCanUndo(session),
    movesToCatalyst: movesUntilCatalyst(state),
    catalystOnBoard: state.board.includes(CATALYST),
    move,
    undo,
    openSheet: open,
    closeSheet,
    endGame,
    playAgain,
    share,
    dismissToast: () => setToast(null),
  };
}
