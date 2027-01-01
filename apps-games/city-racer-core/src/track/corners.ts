import type { Track } from "./track";

/** A corner sharper than this needs slowing down for. */
const TIGHT_RADIUS = 30;
/** It begins and ends where the road is straighter than this. */
const BEND_RADIUS = 45;

export interface Corner {
  /** Sample at the middle. */
  index: number;
  /** 1 right, -1 left. */
  turn: 1 | -1;
  /** Metres round the lap where the road starts to bend. */
  from: number;
  /** Metres from there to where it is straight again. */
  length: number;
}

/** The sharp corners of a circuit, in the order they are met. */
export function tightCorners(track: Track): Corner[] {
  const curve = Array.from({ length: track.count }, (_, i) => {
    const a = track.direction(i - 2);
    const c = track.direction(i + 2);
    const span = (track.alongAt(i + 2) - track.alongAt(i - 2) + track.length) % track.length;
    return (a.x * c.z - a.z * c.x) / (span || 1);
  });
  const at = (i: number) => curve[track.wrapIndex(i)] as number;
  const tight = (i: number) => Math.abs(at(i)) > 1 / TIGHT_RADIUS;
  const corners: Corner[] = [];
  for (let i = 0; i < track.count; i++) {
    if (!tight(i) || tight(i - 1)) continue;
    let end = i;
    while (tight(end + 1) && end < i + track.count) end++;
    const index = track.wrapIndex((i + end) >> 1);
    const turn = at(index) > 0 ? 1 : -1;
    const bends = (k: number) => at(k) * turn > 1 / BEND_RADIUS;
    let first = i;
    let last = end;
    while (bends(first - 1) && first > i - track.count) first--;
    while (bends(last + 1) && last < end + track.count) last++;
    const from = track.alongAt(first);
    corners.push({
      index,
      turn,
      from,
      length: (track.alongAt(last) - from + track.length) % track.length,
    });
  }
  return corners;
}
