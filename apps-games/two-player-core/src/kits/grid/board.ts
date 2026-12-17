/** A cell position. `x` runs left to right, `y` runs top to bottom, both from 0. */
export interface Coord {
  readonly x: number;
  readonly y: number;
}

/** A rectangular grid. Immutable by convention: every change returns a new board. */
export interface Board<T> {
  readonly width: number;
  readonly height: number;
  /** Row-major: cell (x, y) lives at index `y * width + x`. */
  readonly cells: readonly T[];
}

export const DIRS_ORTHOGONAL: readonly Coord[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export const DIRS_DIAGONAL: readonly Coord[] = [
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];

export const DIRS_ALL: readonly Coord[] = [...DIRS_ORTHOGONAL, ...DIRS_DIAGONAL];

const assertSize = (width: number, height: number): void => {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new RangeError(`board: size must be positive whole numbers, got ${width}x${height}`);
  }
};

export const coordKey = (c: Coord): string => `${c.x},${c.y}`;
export const sameCoord = (a: Coord, b: Coord): boolean => a.x === b.x && a.y === b.y;
export const addCoord = (a: Coord, b: Coord): Coord => ({ x: a.x + b.x, y: a.y + b.y });

/** A board where every cell holds `fill`. */
export const createBoard = <T>(width: number, height: number, fill: T): Board<T> => {
  assertSize(width, height);
  return { width, height, cells: Array.from({ length: width * height }, () => fill) };
};

/** A board whose cells are made by `make`, called in row-major order. */
export const createBoardFrom = <T>(
  width: number,
  height: number,
  make: (c: Coord) => T,
): Board<T> => {
  assertSize(width, height);
  return {
    width,
    height,
    cells: Array.from({ length: width * height }, (_, i) =>
      make({ x: i % width, y: Math.floor(i / width) }),
    ),
  };
};

/** A board from equal-length rows, top row first. */
export const boardFromRows = <T>(rows: readonly (readonly T[])[]): Board<T> => {
  const width = rows[0]?.length ?? 0;
  assertSize(width, rows.length);
  if (rows.some((row) => row.length !== width)) {
    throw new RangeError("board: every row must have the same length");
  }
  return { width, height: rows.length, cells: rows.flat() };
};

/** The board as rows, top row first. */
export const rowsOf = <T>(board: Board<T>): T[][] =>
  Array.from({ length: board.height }, (_, y) =>
    board.cells.slice(y * board.width, (y + 1) * board.width),
  );

export const inBounds = (board: Board<unknown>, c: Coord): boolean =>
  Number.isInteger(c.x) &&
  Number.isInteger(c.y) &&
  c.x >= 0 &&
  c.y >= 0 &&
  c.x < board.width &&
  c.y < board.height;

export const indexOf = (board: Board<unknown>, c: Coord): number => c.y * board.width + c.x;

export const coordOf = (board: Board<unknown>, index: number): Coord => ({
  x: index % board.width,
  y: Math.floor(index / board.width),
});

/** The cell at `c`; throws when `c` is off the board so a rules bug fails loudly. */
export const cellAt = <T>(board: Board<T>, c: Coord): T => {
  if (!inBounds(board, c)) throw new RangeError(`board: (${c.x}, ${c.y}) is off the board`);
  return board.cells[indexOf(board, c)] as T;
};

/** The cell at `c`, or undefined when `c` is off the board. */
export const peekCell = <T>(board: Board<T>, c: Coord): T | undefined =>
  inBounds(board, c) ? board.cells[indexOf(board, c)] : undefined;

export const setCell = <T>(board: Board<T>, c: Coord, value: T): Board<T> => {
  if (!inBounds(board, c)) throw new RangeError(`board: (${c.x}, ${c.y}) is off the board`);
  const cells = board.cells.slice();
  cells[indexOf(board, c)] = value;
  return { ...board, cells };
};

export const setCells = <T>(board: Board<T>, updates: readonly (readonly [Coord, T])[]): Board<T> =>
  updates.reduce((next, [c, value]) => setCell(next, c, value), board);

export const mapBoard = <T, U>(board: Board<T>, fn: (value: T, c: Coord) => U): Board<U> => ({
  width: board.width,
  height: board.height,
  cells: board.cells.map((value, i) => fn(value, coordOf(board, i))),
});

/** Every coordinate of the board in row-major order. */
export const allCoords = (board: Board<unknown>): Coord[] =>
  board.cells.map((_, i) => coordOf(board, i));

export const findCells = <T>(board: Board<T>, test: (value: T, c: Coord) => boolean): Coord[] =>
  allCoords(board).filter((c) => test(cellAt(board, c), c));

export const countCells = <T>(board: Board<T>, test: (value: T) => boolean): number =>
  board.cells.reduce((n, value) => n + (test(value) ? 1 : 0), 0);

/** In-bounds neighbours of `c` in the given directions (orthogonal by default). */
export const neighbors = (
  board: Board<unknown>,
  c: Coord,
  dirs: readonly Coord[] = DIRS_ORTHOGONAL,
): Coord[] => dirs.map((d) => addCoord(c, d)).filter((n) => inBounds(board, n));

/**
 * Cells reachable from `starts` by stepping through cells where `passable` holds. The start cells
 * count when they are passable. Order is breadth-first.
 */
export const floodFill = <T>(
  board: Board<T>,
  starts: readonly Coord[],
  passable: (value: T, c: Coord) => boolean,
  dirs: readonly Coord[] = DIRS_ORTHOGONAL,
): Coord[] => {
  const seen = new Set<string>();
  const queue: Coord[] = [];
  for (const start of starts) {
    if (
      inBounds(board, start) &&
      passable(cellAt(board, start), start) &&
      !seen.has(coordKey(start))
    ) {
      seen.add(coordKey(start));
      queue.push(start);
    }
  }
  for (let head = 0; head < queue.length; head += 1) {
    for (const next of neighbors(board, queue[head] as Coord, dirs)) {
      if (seen.has(coordKey(next)) || !passable(cellAt(board, next), next)) continue;
      seen.add(coordKey(next));
      queue.push(next);
    }
  }
  return queue;
};

/** True when some passable path joins a start cell to a cell where `goal` holds. */
export const hasPath = <T>(
  board: Board<T>,
  starts: readonly Coord[],
  goal: (c: Coord) => boolean,
  passable: (value: T, c: Coord) => boolean,
  dirs: readonly Coord[] = DIRS_ORTHOGONAL,
): boolean => floodFill(board, starts, passable, dirs).some(goal);

/**
 * The cells of a straight run of at least `length` matching cells that passes through `c`, or null.
 * Checks the horizontal, vertical and both diagonal lines.
 */
export const lineThrough = <T>(
  board: Board<T>,
  c: Coord,
  length: number,
  matches: (value: T) => boolean,
): Coord[] | null => {
  if (!inBounds(board, c) || !matches(cellAt(board, c))) return null;
  for (const dir of [DIRS_ORTHOGONAL[1], DIRS_ORTHOGONAL[2], DIRS_DIAGONAL[0], DIRS_DIAGONAL[1]]) {
    const step = dir as Coord;
    const run: Coord[] = [c];
    for (const sign of [1, -1]) {
      let next = addCoord(c, { x: step.x * sign, y: step.y * sign });
      while (inBounds(board, next) && matches(cellAt(board, next))) {
        run.push(next);
        next = addCoord(next, { x: step.x * sign, y: step.y * sign });
      }
    }
    if (run.length >= length) return run;
  }
  return null;
};

/** The first run of at least `length` matching cells anywhere on the board, or null. */
export const findLine = <T>(
  board: Board<T>,
  length: number,
  matches: (value: T) => boolean,
): Coord[] | null => {
  for (const c of allCoords(board)) {
    const run = lineThrough(board, c, length, matches);
    if (run) return run;
  }
  return null;
};
