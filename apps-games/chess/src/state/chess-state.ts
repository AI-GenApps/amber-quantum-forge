import type { DailySolve, LocalDate, PuzzleAttempt } from "@web-games/chess-core";
import type { AppDesign } from "../design/types";
import type { LastGameConfig } from "../save/config-types";
import type { ChessStore } from "../save/store";
import type { ChessSave, GameInProgress, SaveSettings } from "../save/types";
import {
  completeOnboarding,
  type DailyFinish,
  type FinishedGameInput,
  finishDaily,
  finishGame,
  finishPuzzle,
  type GameFinish,
  type PuzzleFinish,
  patchSettings,
  refreshOnOpen,
  selectAppDesign,
  selectAppTheme,
  setGameInProgress,
  setLastGameConfig,
} from "./actions";
import {
  type ArchiveEntry,
  type ChapterView,
  type DailyView,
  type StatisticsView,
  selectArchive,
  selectChapters,
  selectDaily,
  selectStatistics,
} from "./selectors";
import { createSignal, type Signal } from "./signal";

export type TodayFn = () => LocalDate;

export interface ChessState {
  readonly save: Signal<ChessSave>;
  readonly today: TodayFn;
  daily(): DailyView;
  archive(): ArchiveEntry[];
  chapters(): ChapterView[];
  statistics(): StatisticsView;
  finishGame(input: Omit<FinishedGameInput, "today">): GameFinish;
  finishPuzzle(id: string, attempt: PuzzleAttempt): PuzzleFinish;
  finishDaily(date: LocalDate, solve: DailySolve): DailyFinish;
  refreshOnOpen(): void;
  patchSettings(patch: Partial<SaveSettings>): void;
  /** Switches the interface theme together with its matching board and pieces. */
  setAppTheme(id: string): void;
  setAppDesign(id: AppDesign): void;
  setGame(game: GameInProgress | null): void;
  /** Remembers the setup a game was started with (vs the computer or Pass and Play). */
  setLastGameConfig(config: LastGameConfig | null): void;
  completeOnboarding(): void;
}

export const createChessState = (store: ChessStore, today: TodayFn): ChessState => {
  const save = createSignal(store.get());
  store.subscribe((next) => save.set(next));

  const apply = <R>(run: (current: ChessSave) => { save: ChessSave; result: R }): R => {
    let captured: R | undefined;
    store.update((current) => {
      const out = run(current);
      captured = out.result;
      return out.save;
    });
    return captured as R;
  };

  const simple = (change: (current: ChessSave) => ChessSave): void => {
    store.update(change);
  };

  return {
    save,
    today,
    daily: () => selectDaily(save.get(), today()),
    archive: () => selectArchive(save.get(), today()),
    chapters: () => selectChapters(save.get()),
    statistics: () => selectStatistics(save.get(), today()),
    finishGame: (input) =>
      apply((current) => {
        const result = finishGame(current, { ...input, today: today() });
        return { save: result.save, result };
      }),
    finishPuzzle: (id, attempt) =>
      apply((current) => {
        const result = finishPuzzle(current, id, attempt);
        return { save: result.save, result };
      }),
    finishDaily: (date, solve) =>
      apply((current) => {
        const result = finishDaily(current, today(), date, solve);
        return { save: result.save, result };
      }),
    refreshOnOpen: () => simple((current) => refreshOnOpen(current, today())),
    patchSettings: (patch) => simple((current) => patchSettings(current, patch)),
    setAppTheme: (id) => simple((current) => selectAppTheme(current, id)),
    setAppDesign: (id) => simple((current) => selectAppDesign(current, id)),
    setGame: (game) => simple((current) => setGameInProgress(current, game)),
    setLastGameConfig: (config) => simple((current) => setLastGameConfig(current, config)),
    completeOnboarding: () => simple(completeOnboarding),
  };
};
