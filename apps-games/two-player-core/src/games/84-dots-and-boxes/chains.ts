import { LINE_BOXES } from "./geometry";
import { openLines, type Sim } from "./sim";

export interface Components {
  /** Lengths of chains of boxes with two sides drawn. */
  readonly chains: readonly number[];
  /** Lengths of closed loops of such boxes. */
  readonly loops: readonly number[];
}

/**
 * Groups the boxes that have exactly two sides drawn into chains and loops: two such boxes are
 * linked when they share an undrawn line. Junction boxes (fewer sides) are not counted.
 */
export const componentsOf = (sim: Sim): Components => {
  const twos = new Set<number>();
  for (let box = 0; box < sim.sides.length; box += 1) if (sim.sides[box] === 2) twos.add(box);
  const linked = (box: number): number[] =>
    openLines(sim, box).flatMap((line) =>
      (LINE_BOXES[line] ?? []).filter((other) => other !== box && twos.has(other)),
    );
  const seen = new Set<number>();
  const chains: number[] = [];
  const loops: number[] = [];
  for (const start of twos) {
    if (seen.has(start)) continue;
    const members: number[] = [];
    const queue = [start];
    seen.add(start);
    while (queue.length > 0) {
      const box = queue.pop() as number;
      members.push(box);
      for (const other of linked(box)) {
        if (!seen.has(other)) {
          seen.add(other);
          queue.push(other);
        }
      }
    }
    // A loop has every box linked to two others inside the group; a chain has loose ends.
    const closed = members.every((box) => linked(box).length === 2);
    (closed && members.length >= 4 ? loops : chains).push(members.length);
  }
  return { chains: chains.sort((a, b) => a - b), loops: loops.sort((a, b) => a - b) };
};

const memo = new Map<string, number>();

/**
 * Net boxes for the seat that must open a component when only chains and loops are left (the
 * other seat then takes what it likes and may keep control by leaving a double-deal):
 * negative means the opener is losing.
 */
export const openerValue = (chains: readonly number[], loops: readonly number[]): number => {
  if (chains.length + loops.length === 0) return 0;
  const key = `${chains.join(",")}|${loops.join(",")}`;
  const known = memo.get(key);
  if (known !== undefined) return known;
  let best = Number.NEGATIVE_INFINITY;
  const without = (list: readonly number[], index: number): number[] =>
    list.filter((_, at) => at !== index);
  chains.forEach((length, index) => {
    const rest = openerValue(without(chains, index), loops);
    const responder = length >= 3 ? Math.max(length + rest, length - 4 - rest) : length + rest;
    best = Math.max(best, -responder);
  });
  loops.forEach((length, index) => {
    const rest = openerValue(chains, without(loops, index));
    best = Math.max(best, -Math.max(length + rest, length - 8 - rest));
  });
  memo.set(key, best);
  return best;
};

/** Value for the seat to move in a position with no safe lines; 0 when junctions remain. */
export const controlValue = (sim: Sim): number => {
  const { chains, loops } = componentsOf(sim);
  return chains.length + loops.length > 9 ? 0 : openerValue(chains, loops);
};
