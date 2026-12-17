/**
 * Exact solver for the misere take-away game. A position is fully described by the multiset of
 * stretch lengths (each a run of unpressed bubbles in one row), so results are memoised on the
 * sorted lengths. `true` means the side to move can force the rival to press the last bubble.
 */
const memo = new Map<string, boolean>();

const keyOf = (lengths: readonly number[]): string => [...lengths].sort((a, b) => a - b).join(",");

/** Stretches left after pressing `take` bubbles of one stretch, starting `skip` bubbles in. */
const afterPress = (
  lengths: readonly number[],
  at: number,
  skip: number,
  take: number,
): number[] => {
  const length = lengths[at] as number;
  const next = lengths.filter((_, index) => index !== at);
  if (skip > 0) next.push(skip);
  if (length - skip - take > 0) next.push(length - skip - take);
  return next;
};

/** The empty sheet is a win for the side to move: the rival just pressed the last bubble. */
export const isWinning = (lengths: readonly number[]): boolean => {
  if (lengths.length === 0) return true;
  const key = keyOf(lengths);
  const known = memo.get(key);
  if (known !== undefined) return known;
  let win = false;
  const tried = new Set<number>();
  for (let at = 0; at < lengths.length && !win; at += 1) {
    const length = lengths[at] as number;
    if (tried.has(length)) continue;
    tried.add(length);
    for (let take = 1; take <= length && !win; take += 1) {
      for (let skip = 0; skip + take <= length && !win; skip += 1) {
        if (!isWinning(afterPress(lengths, at, skip, take))) win = true;
      }
    }
  }
  memo.set(key, win);
  return win;
};

/** Whether leaving `lengths` to the rival is a loss for the rival (a winning move for the mover). */
export const leavesLoss = (lengths: readonly number[]): boolean => !isWinning(lengths);

export const solvedPositions = (): number => memo.size;
