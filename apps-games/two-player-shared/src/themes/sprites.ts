type Lookup = (game: string, seat: string) => string | undefined;
let current: Lookup | undefined;
export function installSprites(lookup: Lookup) {
  current = lookup;
}
export function sprite(game: string, seat: string) {
  return current?.(game, seat);
}
