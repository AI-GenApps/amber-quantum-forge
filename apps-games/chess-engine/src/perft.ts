import type { Board } from "./board";
import { generate } from "./movegen";

const lists: Int32Array[] = [];

export const perft = (b: Board, depth: number): number => {
  if (depth === 0) return 1;
  let list = lists[depth];
  if (!list) {
    list = new Int32Array(256);
    lists[depth] = list;
  }
  const count = generate(b, list, 0);
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (!b.make(list[i] as number)) continue;
    total += depth === 1 ? 1 : perft(b, depth - 1);
    b.unmake();
  }
  return total;
};
