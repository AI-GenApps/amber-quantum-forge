const SIZE = 15;
const STEPS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [-1, 1],
] as const;

/** The ends of each winning line among the winning cells: one stone can complete two at once. */
export function segments(line: readonly number[]): (readonly [number, number])[] {
  const won = new Set(line);
  const has = (x: number, y: number) => x >= 0 && x < SIZE && won.has(y * SIZE + x);
  return line.flatMap((cell) =>
    STEPS.flatMap(([dx, dy]) => {
      const x = cell % SIZE;
      const y = Math.floor(cell / SIZE);
      if (has(x - dx, y - dy)) return [];
      let length = 1;
      while (has(x + dx * length, y + dy * length)) length++;
      if (length < 5) return [];
      return [[cell, (y + dy * (length - 1)) * SIZE + x + dx * (length - 1)] as const];
    }),
  );
}
