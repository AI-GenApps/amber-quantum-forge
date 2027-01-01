/** The double-six set. Ids run 0-0, 0-1 … 0-6, 1-1 … 6-6; the smaller number comes first. */
export const TILES: readonly (readonly [number, number])[] = Array.from({ length: 7 }, (_, a) =>
  Array.from({ length: 7 - a }, (_, i): [number, number] => [a, a + i]),
).flat();

export const ends = (tile: number) => TILES[tile] as readonly [number, number];
export const pips = (tile: number) => ends(tile)[0] + ends(tile)[1];
export const isDouble = (tile: number) => ends(tile)[0] === ends(tile)[1];
export const has = (tile: number, value: number) => ends(tile).includes(value);
export const other = (tile: number, value: number) =>
  ends(tile)[0] === value ? ends(tile)[1] : ends(tile)[0];
