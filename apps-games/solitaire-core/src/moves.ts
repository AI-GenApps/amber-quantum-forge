import type { Move, MoveKind } from "./types";

export const move = (kind: MoveKind, from = 0, to = 0, count = 1): Move => ({
  kind,
  from,
  to,
  count,
});

export const drawMove = (): Move => move("draw", 0, 0, 0);
export const recycleMove = (): Move => move("recycle", 0, 0, 0);

export const sameMove = (a: Move, b: Move): boolean =>
  a.kind === b.kind && a.from === b.from && a.to === b.to && a.count === b.count;

export const replaceAt = <T>(items: readonly T[], index: number, value: T): T[] => {
  const next = items.slice();
  next[index] = value;
  return next;
};

export const describeMove = (m: Move): string => {
  switch (m.kind) {
    case "draw":
      return "draw";
    case "recycle":
      return "recycle";
    case "tt":
      return `tableau ${m.from + 1} to ${m.to + 1} x${m.count}`;
    case "wt":
      return `waste to tableau ${m.to + 1}`;
    case "wf":
      return "waste to foundation";
    case "tf":
      return `tableau ${m.from + 1} to foundation`;
    case "ft":
      return `foundation ${m.from + 1} to tableau ${m.to + 1}`;
    case "tc":
      return `tableau ${m.from + 1} to cell ${m.to + 1}`;
    case "ct":
      return `cell ${m.from + 1} to tableau ${m.to + 1}`;
    default:
      return `cell ${m.from + 1} to foundation`;
  }
};
