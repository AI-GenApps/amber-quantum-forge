import { DECK40, number40, rank40, suit40 } from "../../kits/deck40";

/** Argentine strength by rank; the four top cards and the other 1s and 7s are set apart. */
const PLAIN = [8, 9, 10, 1, 2, 3, 4, 5, 6, 7];

/** 14 for the 1 of swords down to 1 for the 4s. */
export function argentine(card: number) {
  const suit = suit40(card),
    rank = rank40(card);
  if (rank === 0) return suit === 0 ? 14 : suit === 1 ? 13 : 8;
  if (rank === 6) return suit === 0 ? 12 : suit === 2 ? 11 : 4;
  return PLAIN[rank] as number;
}

/** Brazilian strength by rank, without the top cards: 3, 2, A, K, J, Q, 7, 6, 5, 4. */
const PAULISTA = [8, 9, 10, 1, 2, 3, 4, 6, 5, 7];
/** The order in which the turned card names the next rank: 4 5 6 7 Q J K A 2 3, then 4 again. */
const NEXT = [3, 4, 5, 6, 8, 7, 9, 0, 1, 2];
/** Clubs, hearts, spades, diamonds: 14 down to 11, by suit. */
const TOP = [12, 14, 11, 13];

/** The rank (0 to 9) of the four top cards that a turned card makes. */
export const manilha = (vira: number) =>
  NEXT[(NEXT.indexOf(rank40(vira)) + 1) % NEXT.length] as number;

/** 14 for the top card of clubs down to 1 for the plain 4s. */
export function brazilian(card: number, vira: number | null) {
  const rank = rank40(card);
  if (vira !== null && rank === manilha(vira)) return TOP[suit40(card)] as number;
  return PAULISTA[rank] as number;
}

const points = (card: number) => (rank40(card) < 7 ? number40(card) : 0);

/** The envido count of three cards, and the cards that make it. */
export function envidoOf(cards: readonly number[]): { count: number; cards: number[] } {
  const high = [...cards].sort((a, b) => points(b) - points(a) || a - b);
  let best = { count: points(high[0] as number), cards: high.slice(0, 1) };
  for (let suit = 0; suit < 4; suit++) {
    const [a, b] = high.filter((card) => suit40(card) === suit);
    if (a === undefined || b === undefined) continue;
    const count = 20 + points(a) + points(b);
    if (count > best.count) best = { count, cards: [a, b] };
  }
  return best;
}

let table: number[] | undefined;

/** How many of the 9,880 hands hold each count, worked out from the deck once. */
function counts() {
  if (table) return table;
  table = new Array<number>(34).fill(0);
  for (let a = 0; a < DECK40; a++)
    for (let b = a + 1; b < DECK40; b++)
      for (let c = b + 1; c < DECK40; c++) {
        const { count } = envidoOf([a, b, c]);
        table[count] = (table[count] as number) + 1;
      }
  return table;
}

/** The chance that a random hand does not beat `mine`; a tie goes to the first player. */
export function envidoChance(mine: number, first: boolean) {
  const all = counts();
  let below = 0;
  for (let i = 0; i < mine; i++) below += all[i] as number;
  return (below + (first ? (all[mine] as number) : 0)) / 9880;
}
