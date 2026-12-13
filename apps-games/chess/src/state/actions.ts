import {
  addFinishedGame,
  applyRated,
  buildHistoryRecord,
  type Color,
  type DailyOutcome,
  type DailySolve,
  formatDate,
  type Game,
  type GameResultToken,
  gamesTotal,
  type HistoryRecord,
  isRated,
  type LocalDate,
  OPPONENT_RATINGS,
  outcomeFor,
  type PersonaId,
  type PuzzleAttempt,
  recordGame,
  recordPuzzle,
  refreshFreeze,
  solveDaily,
  type TimeSetting,
  totalStars,
  type Unlock,
  unlocksReached,
  withTimeControlTag,
} from "@web-games/chess-core";
import { isAppDesign } from "../design/types";
import { type Crowns, compareTier, NO_CROWNS } from "../game/crowns";
import type { LastGameConfig, PlayerNames } from "../save/config-types";
import { readUnlocked } from "../save/sections";
import type { ChessSave, GameInProgress, SaveSettings } from "../save/types";
import { appThemeOf, isAppThemeId } from "../theme/appThemes";
import { withPlayerNames } from "./pgn-names";

export interface FinishedGameInput {
  readonly game: Game;
  readonly result: GameResultToken;
  readonly opponent: PersonaId | null;
  readonly playerColor: Color;
  readonly hintsUsed: number;
  readonly takebacks: number;
  /** The clock the game ran with: none, one control for both or one per side. */
  readonly timeControl?: TimeSetting;
  /** Pass and Play: names of White and Black for the PGN. */
  readonly names?: PlayerNames | null;
  readonly termination?: string | null;
  /** vs the computer: the evaluation bar was on at some point. The game is casual. */
  readonly assisted?: boolean;
  /** Crowns earned in this game (vs the computer only); the best per bot is kept. */
  readonly crowns?: Crowns | null;
  readonly today: LocalDate;
}

export interface GameFinish {
  readonly save: ChessSave;
  readonly rated: boolean;
  readonly ratingDelta: number | null;
  readonly record: HistoryRecord | null;
  /** The crowns of this game beat the best stored for the bot. */
  readonly newBest: boolean;
}

/** Keeps the better of the stored best crowns and the earned ones (never downgrades). */
export const upgradeCrowns = (
  save: ChessSave,
  opponent: PersonaId | null,
  earned: Crowns | null | undefined,
): { readonly crowns: ChessSave["crowns"]; readonly newBest: boolean } => {
  if (opponent === null || earned == null || earned.tier === "none") {
    return { crowns: save.crowns, newBest: false };
  }
  const previous = save.crowns[opponent] ?? NO_CROWNS;
  if (compareTier(earned, previous) <= 0) return { crowns: save.crowns, newBest: false };
  return { crowns: { ...save.crowns, [opponent]: earned }, newBest: true };
};

export const finishGame = (save: ChessSave, input: FinishedGameInput): GameFinish => {
  if (input.result === "*") {
    return { save, rated: false, ratingDelta: null, record: null, newBest: false };
  }
  const plies = input.game.history().length;
  const rated = isRated({
    vsAi: input.opponent !== null && input.assisted !== true,
    hintsUsed: input.hintsUsed,
    takebacks: input.takebacks,
  });
  const outcome = outcomeFor(input.result, input.playerColor);
  let rating = save.rating;
  let ratingDelta: number | null = null;
  if (rated && input.opponent !== null && outcome !== null) {
    const score = outcome === "win" ? 1 : outcome === "draw" ? 0.5 : 0;
    const next = applyRated(save.rating, OPPONENT_RATINGS[input.opponent], score);
    rating = { rating: next.rating, ratedGames: next.ratedGames, peak: next.peak };
    ratingDelta = next.delta;
  }
  const stats = recordGame(save.stats, {
    opponent: input.opponent,
    playerColor: input.playerColor,
    result: input.result,
    plies,
  });
  const built = buildHistoryRecord(input.game, {
    id: `${formatDate(input.today)}-${gamesTotal(stats)}`,
    date: input.today,
    opponent: input.opponent ?? "pass",
    playerColor: input.playerColor,
    result: input.result,
    rated,
    ratingChange: ratingDelta,
  });
  const record: HistoryRecord = {
    ...built,
    pgn: withPlayerNames(
      withTimeControlTag(built.pgn, input.timeControl ?? null, input.termination ?? undefined),
      input.names ?? null,
    ),
  };
  const best = upgradeCrowns(save, input.opponent, input.crowns);
  const next: ChessSave = {
    ...save,
    rating,
    stats,
    history: addFinishedGame(save.history, record),
    crowns: best.crowns,
    game: null,
  };
  return { save: next, rated, ratingDelta, record, newBest: best.newBest };
};

export interface PuzzleFinish {
  readonly save: ChessSave;
  readonly stars: number;
  readonly improved: boolean;
  readonly newUnlocks: readonly Unlock[];
}

export const finishPuzzle = (save: ChessSave, id: string, attempt: PuzzleAttempt): PuzzleFinish => {
  const before = save.puzzles[id]?.stars ?? 0;
  const puzzles = recordPuzzle(save.puzzles, id, attempt);
  const totalBefore = totalStars(save.puzzles);
  const totalAfter = totalStars(puzzles);
  const reachedBefore = new Set(unlocksReached(totalBefore).map((u) => `${u.kind}:${u.id}`));
  const newUnlocks = unlocksReached(totalAfter).filter(
    (unlock) => !reachedBefore.has(`${unlock.kind}:${unlock.id}`),
  );
  const next: ChessSave = {
    ...save,
    puzzles,
    unlocked: readUnlocked(save.unlocked, totalAfter),
  };
  const stars = puzzles[id]?.stars ?? 0;
  return { save: next, stars, improved: stars > before, newUnlocks };
};

export interface DailyFinish {
  readonly save: ChessSave;
  readonly outcome: DailyOutcome;
}

export const finishDaily = (
  save: ChessSave,
  today: LocalDate,
  date: LocalDate,
  solve: DailySolve,
): DailyFinish => {
  const outcome = solveDaily(save.daily, today, date, solve);
  return { save: { ...save, daily: outcome.progress }, outcome };
};

export const refreshOnOpen = (save: ChessSave, today: LocalDate): ChessSave => {
  const streak = refreshFreeze(save.daily.streak, today);
  return streak === save.daily.streak ? save : { ...save, daily: { ...save.daily, streak } };
};

export const patchSettings = (save: ChessSave, patch: Partial<SaveSettings>): ChessSave => {
  const merged = { ...save.settings, ...patch };
  const unlocked = readUnlocked(save.unlocked, totalStars(save.puzzles));
  const appOk = isAppThemeId(merged.appTheme);
  const { appDesign, matchAppTheme, ...rest } = merged;
  const designOk = isAppDesign(appDesign);
  const boardOk = unlocked.boards.includes(merged.boardTheme);
  const piecesOk = unlocked.pieces.includes(merged.pieceSet);
  return {
    ...save,
    settings: {
      ...rest,
      ...(designOk
        ? { appDesign }
        : save.settings.appDesign === undefined
          ? {}
          : { appDesign: save.settings.appDesign }),
      matchAppTheme:
        typeof matchAppTheme === "boolean" ? matchAppTheme : save.settings.matchAppTheme,
      appTheme: appOk ? merged.appTheme : save.settings.appTheme,
      boardTheme: boardOk ? merged.boardTheme : save.settings.boardTheme,
      pieceSet: piecesOk ? merged.pieceSet : save.settings.pieceSet,
    },
  };
};

export const selectAppDesign = (save: ChessSave, id: string): ChessSave => {
  if (!isAppDesign(id)) return save;
  const firstStudioChoice = save.settings.appDesign === undefined && id === "studio";
  if (!firstStudioChoice || save.settings.appTheme !== "shatranj") {
    return patchSettings(save, { appDesign: id });
  }
  const shatranj = appThemeOf("shatranj");
  const midnight = appThemeOf("midnight");
  return patchSettings(save, {
    appDesign: id,
    appTheme: "midnight",
    matchAppTheme: false,
    boardTheme:
      save.settings.boardTheme === shatranj.board ? midnight.board : save.settings.boardTheme,
    pieceSet: save.settings.pieceSet === shatranj.pieces ? midnight.pieces : save.settings.pieceSet,
  });
};

/** Picking an app theme also switches to its matching board and pieces (both are free). */
export const selectAppTheme = (save: ChessSave, id: string): ChessSave => {
  if (!isAppThemeId(id)) return save;
  const theme = appThemeOf(id);
  return patchSettings(save, {
    appTheme: id,
    boardTheme: theme.board,
    pieceSet: theme.pieces,
    matchAppTheme: false,
  });
};

export const setGameInProgress = (save: ChessSave, game: GameInProgress | null): ChessSave => ({
  ...save,
  game,
});

/** What Quick start repeats: set when a game is started from the setup screen, never by online games. */
export const setLastGameConfig = (save: ChessSave, config: LastGameConfig | null): ChessSave => ({
  ...save,
  lastGameConfig: config,
});

export const completeOnboarding = (save: ChessSave): ChessSave =>
  save.onboardingDone ? save : { ...save, onboardingDone: true };
