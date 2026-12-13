import {
  type DailyOutcome,
  type DealSpec,
  dealId,
  decodeMoves,
  encodeMoves,
  newlyReached,
  optionsKey,
  parseDate,
  parseOptionsKey,
  playMove,
  recordGame,
  recordWinStars,
  type SavedGame,
  type Session,
  type SolitaireSave,
  starsForWin,
  startSession,
  totalStars,
  type Unlock,
  type VariantId,
  winDaily,
} from "@web-games/solitaire-core";

export const sessionFromSaved = (saved: SavedGame): Session | null => {
  const options = parseOptionsKey(saved.key);
  if (options === null) return null;
  const decoded = decodeMoves(saved.moves);
  if (!decoded.ok) return null;
  let session = startSession({ options, seed: saved.seed });
  for (const m of decoded.moves) {
    const next = playMove(session, m);
    if (next === null) return null;
    session = next;
  }
  return { ...session, hints: saved.hints, undos: saved.undos };
};

export const toSavedGame = (
  session: Session,
  seconds: number,
  dailyDate: string | null,
): SavedGame => ({
  key: optionsKey(session.deal.options),
  seed: session.deal.seed,
  moves: encodeMoves(session.log),
  seconds: Math.max(0, Math.floor(seconds)),
  hints: session.hints,
  undos: session.undos,
  dailyDate,
});

export const setSavedGame = (
  save: SolitaireSave,
  variant: VariantId,
  game: SavedGame | null,
): SolitaireSave => ({ ...save, games: { ...save.games, [variant]: game } });

/** An unfinished game that already had moves counts as played and breaks the win streak. */
export const abandonGame = (save: SolitaireSave, variant: VariantId): SolitaireSave => {
  const saved = save.games[variant];
  if (saved === null) return save;
  const options = parseOptionsKey(saved.key);
  const cleared = setSavedGame(save, variant, null);
  if (options === null || saved.moves.length === 0) return cleared;
  return {
    ...cleared,
    stats: recordGame(cleared.stats, {
      options,
      won: false,
      seconds: saved.seconds,
      moves: 0,
      score: 0,
    }),
  };
};

export interface WinSummary {
  readonly variant: VariantId;
  readonly moves: number;
  readonly seconds: number;
  readonly score: number;
  readonly hints: number;
  /** Stars this win is worth under the hint rule (shown even on a replay). */
  readonly stars: 1 | 2 | 3;
  /** Stars actually added to the total (0 when the deal was already won). */
  readonly starsAdded: number;
  readonly totalStars: number;
  readonly firstWin: boolean;
  readonly unlocks: readonly Unlock[];
  readonly daily: DailyOutcome | null;
  readonly streak: number;
  readonly dailyDate: string | null;
}

export interface WinInput {
  readonly session: Session;
  readonly seconds: number;
  readonly dailyDate: string | null;
  readonly today: { readonly year: number; readonly month: number; readonly day: number };
}

export const applyWin = (
  save: SolitaireSave,
  input: WinInput,
): { readonly save: SolitaireSave; readonly summary: WinSummary } => {
  const { session } = input;
  const state = session.state;
  const variant = state.options.variant;
  const id = dealId(session.deal);
  const before = totalStars(save.stars);
  const firstWin = !(id in save.stars);
  const stars = recordWinStars(save.stars, id, session.hints);
  const after = totalStars(stars);
  let next: SolitaireSave = {
    ...setSavedGame(save, variant, null),
    stats: recordGame(save.stats, {
      options: state.options,
      won: true,
      seconds: input.seconds,
      moves: state.moves,
      score: state.score,
    }),
    stars,
  };
  let daily: DailyOutcome | null = null;
  const date = input.dailyDate === null ? null : parseDate(input.dailyDate);
  if (date !== null) {
    daily = winDaily(next.daily, input.today, date, variant, {
      hints: session.hints,
      seconds: input.seconds,
      moves: state.moves,
    });
    next = { ...next, daily: daily.progress };
  }
  const unlocks = newlyReached(next.celebratedStars, after);
  next = { ...next, celebratedStars: Math.max(next.celebratedStars, after) };
  return {
    save: next,
    summary: {
      variant,
      moves: state.moves,
      seconds: input.seconds,
      score: state.score,
      hints: session.hints,
      stars: starsForWin(session.hints),
      starsAdded: after - before,
      totalStars: after,
      firstWin,
      unlocks,
      daily,
      streak: next.daily.streak.current,
      dailyDate: input.dailyDate,
    },
  };
};

export const formatTime = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number): string => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};

export const shareText = (
  title: string,
  deal: DealSpec,
  summary: WinSummary,
  variantName: string,
): string => {
  const stars = "★".repeat(summary.stars) + "☆".repeat(3 - summary.stars);
  const lines = [
    `${title} - ${variantName}${summary.dailyDate ? ` daily ${summary.dailyDate}` : ""}`,
    `${stars}  ${summary.moves} moves  ${formatTime(summary.seconds)}`,
    `Deal ${deal.seed}`,
  ];
  if (summary.daily?.progress.streak.current) {
    lines.push(`Daily streak: ${summary.daily.progress.streak.current}`);
  }
  return lines.join("\n");
};
