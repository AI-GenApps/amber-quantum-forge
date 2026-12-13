import { isWon } from "../game";
import { searchKey } from "../hash";
import type { GameState, Move } from "../types";
import { successors } from "./expand";
import type { SolveResult, Successor } from "./types";

interface Node {
  readonly state: GameState;
  readonly parent: number;
  readonly via: readonly Move[];
  readonly depth: number;
}

export interface BestConfig {
  readonly heuristic: (state: GameState) => number;
  readonly depthWeight: number;
}

class Heap {
  private readonly ids: number[] = [];
  private readonly prio: number[] = [];

  get size(): number {
    return this.ids.length;
  }

  push(id: number, priority: number): void {
    let i = this.ids.length;
    this.ids.push(id);
    this.prio.push(priority);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if ((this.prio[parent] as number) <= priority) break;
      this.ids[i] = this.ids[parent] as number;
      this.prio[i] = this.prio[parent] as number;
      i = parent;
    }
    this.ids[i] = id;
    this.prio[i] = priority;
  }

  pop(): number {
    const top = this.ids[0] as number;
    const lastId = this.ids.pop() as number;
    const lastPrio = this.prio.pop() as number;
    const n = this.ids.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= n) break;
        if (child + 1 < n && (this.prio[child + 1] as number) < (this.prio[child] as number))
          child++;
        if ((this.prio[child] as number) >= lastPrio) break;
        this.ids[i] = this.ids[child] as number;
        this.prio[i] = this.prio[child] as number;
        i = child;
      }
      this.ids[i] = lastId;
      this.prio[i] = lastPrio;
    }
    return top;
  }
}

const pathTo = (nodes: readonly Node[], id: number, tail: readonly Move[]): Move[] => {
  const chunks: (readonly Move[])[] = [tail];
  let at = id;
  while (at >= 0) {
    const node = nodes[at] as Node;
    chunks.push(node.via);
    at = node.parent;
  }
  return chunks.reverse().flatMap((chunk) => [...chunk]);
};

export const bestFirstSolve = (
  start: Successor,
  budget: number,
  config: BestConfig,
): SolveResult => {
  if (isWon(start.state)) return { status: "winnable", moves: start.moves, nodes: 0 };
  const nodes: Node[] = [{ state: start.state, parent: -1, via: start.moves, depth: 0 }];
  const seen = new Set<number>([searchKey(start.state)]);
  const heap = new Heap();
  heap.push(0, config.heuristic(start.state));
  let expanded = 0;
  while (heap.size > 0) {
    const id = heap.pop();
    const node = nodes[id] as Node;
    expanded++;
    for (const next of successors(node.state)) {
      const key = searchKey(next.state);
      if (seen.has(key)) continue;
      seen.add(key);
      if (isWon(next.state)) {
        return { status: "winnable", moves: pathTo(nodes, id, next.moves), nodes: expanded };
      }
      const depth = node.depth + 1;
      nodes.push({ state: next.state, parent: id, via: next.moves, depth });
      heap.push(nodes.length - 1, config.heuristic(next.state) * 10 + depth * config.depthWeight);
    }
    if (expanded >= budget) return { status: "unknown", moves: [], nodes: expanded };
  }
  return { status: "unwinnable", moves: [], nodes: expanded };
};
