import { rank40, suit40 } from "../../kits/deck40";

/** Loose points: aces 1, 2 to 7 their number, J, Q and K 10. */
export const points = (card: number) => (rank40(card) < 7 ? rank40(card) + 1 : 10);
export const total = (cards: readonly number[]) =>
  cards.reduce((sum, card) => sum + points(card), 0);

export const isRun = (group: readonly number[]) => suit40(group[0]!) === suit40(group[1]!);

/** Every set of three or four of a rank and every run of three or more in a suit. */
export function groupsIn(cards: readonly number[]): number[][] {
  const sorted = [...cards].sort((a, b) => a - b);
  const found: number[][] = [];
  for (let rank = 0; rank < 10; rank++) {
    const set = sorted.filter((card) => rank40(card) === rank);
    if (set.length >= 3) found.push(set);
    if (set.length === 4) for (const out of set) found.push(set.filter((card) => card !== out));
  }
  // Card ids of one suit in order are next to each other, so a run counts up by one.
  for (let i = 0; i < sorted.length; i++) {
    const run = [sorted[i]!];
    for (let next = sorted[i]! + 1; suit40(next) === suit40(run[0]!); next++) {
      if (!sorted.includes(next)) break;
      run.push(next);
      if (run.length >= 3) found.push([...run]);
    }
  }
  return found;
}

const masks = (cards: readonly number[]) =>
  groupsIn(cards).map((group) => ({
    group,
    mask: group.reduce((mask, card) => mask | (1 << cards.indexOf(card)), 0),
    worth: total(group),
  }));

/** Calls `visit` for every choice of groups that share no card, the empty choice included. */
function choices(
  cards: readonly number[],
  visit: (groups: number[][], used: number, worth: number) => void,
) {
  const all = masks(cards);
  const chosen: number[][] = [];
  const walk = (from: number, used: number, worth: number) => {
    visit(chosen, used, worth);
    for (let i = from; i < all.length; i++) {
      const { group, mask, worth: more } = all[i]!;
      if (mask & used) continue;
      chosen.push(group);
      walk(i + 1, used | mask, worth + more);
      chosen.pop();
    }
  };
  walk(0, 0, 0);
}

export interface Grouping {
  groups: number[][];
  loose: number[];
  points: number;
}

const byRank = (a: number, b: number) => rank40(a) - rank40(b) || a - b;

/** Negative when `a` is the better way to lay out the same cards. The last rule fixes ties. */
function compare(a: Grouping, b: Grouping) {
  const longest = (g: Grouping) => Math.max(0, ...g.groups.map((group) => group.length));
  const order =
    a.points - b.points || a.loose.length - b.loose.length || longest(b) - longest(a) || 0;
  if (order) return order;
  const first = a.groups.flat(),
    second = b.groups.flat();
  for (let i = 0; i < first.length; i++)
    if (first[i] !== second[i]) return first[i]! - (second[i] ?? 0);
  return 0;
}

const grouping = (cards: readonly number[], groups: number[][]): Grouping => {
  const used = new Set(groups.flat());
  const loose = cards.filter((card) => !used.has(card)).sort(byRank);
  return {
    // Groups by their smallest card; each is already in order of rank or suit.
    groups: [...groups].sort((a, b) => a[0]! - b[0]!),
    loose,
    points: total(loose),
  };
};

/** The grouping that leaves the fewest points, the same on every phone. */
export function bestGroups(cards: readonly number[]): Grouping {
  let best: Grouping | null = null;
  choices(cards, (groups) => {
    const next = grouping(cards, groups);
    if (!best || compare(next, best) < 0) best = next;
  });
  return best!;
}

/** Loose points left in a hand. */
export function looseOf(cards: readonly number[]) {
  let most = 0;
  choices(cards, (_, __, worth) => {
    most = Math.max(most, worth);
  });
  return total(cards) - most;
}

/** The fewest loose points left after putting down any one card. */
export function looseAfterDrop(cards: readonly number[]) {
  const all = total(cards);
  const worth = cards.map(points);
  let best = all;
  choices(cards, (_, used, grouped) => {
    // Put down the dearest card outside the groups.
    let dearest = -1;
    for (let i = 0; i < worth.length; i++)
      if (!(used & (1 << i)) && worth[i]! > dearest) dearest = worth[i]!;
    // With every card grouped, a choice with a smaller group leaves one out and covers it.
    if (dearest < 0) return;
    best = Math.min(best, all - grouped - dearest);
  });
  return best;
}

/** Whether `card` extends this group: the fourth of a set, or either end of a run. */
function fits(group: readonly number[], card: number) {
  if (!isRun(group))
    return group.length < 4 && rank40(card) === rank40(group[0]!) && !group.includes(card);
  return (
    suit40(card) === suit40(group[0]!) &&
    (card === group[0]! - 1 || card === group[group.length - 1]! + 1)
  );
}

function place(closer: readonly number[][], loose: readonly number[], runsFirst: boolean) {
  const groups = closer.map((group) => [...group]);
  const order = [...groups].sort(
    (a, b) => Number(isRun(runsFirst ? b : a)) - Number(isRun(runsFirst ? a : b)),
  );
  const left = [...loose];
  const laid: number[] = [];
  for (let moved = true; moved; ) {
    moved = false;
    for (const card of [...left]) {
      const group = order.find((g) => fits(g, card));
      if (!group) continue;
      group.push(card);
      group.sort((a, b) => a - b);
      left.splice(left.indexOf(card), 1);
      laid.push(card);
      moved = true;
    }
  }
  return { loose: left, laid, points: total(left) };
}

/**
 * The other hand after closing: its own groups, plus loose cards laid off on the closer's groups,
 * chosen to leave the fewest points.
 */
export function layOff(closer: readonly number[][], cards: readonly number[]) {
  const own = bestGroups(cards);
  let best: Grouping & { laid: number[] } = { ...own, laid: [] };
  const tried = [own.groups];
  choices(cards, (groups) => {
    tried.push([...groups]);
  });
  for (const groups of tried) {
    const rest = grouping(cards, groups);
    for (const runsFirst of [true, false]) {
      const placed = place(closer, rest.loose, runsFirst);
      if (placed.points < best.points) best = { groups: rest.groups, ...placed };
    }
  }
  return best;
}
