import { makeCard } from "./cards";
import { fnv1a, mulberry32, shuffleInPlace } from "./rng";
import {
  type DealSpec,
  EMPTY_CELL,
  FREE_CELLS,
  type GameOptions,
  type GameState,
  isValidSeed,
  type SpiderOptions,
} from "./types";

export const DEAL_GENERATOR = "sol-deal-1";
export const KLONDIKE_PILES = 7;
export const SPIDER_PILES = 10;
export const FREECELL_PILES = 8;
export const SPIDER_START_SCORE = 500;
export const SPIDER_SUIT_ORDER: readonly number[] = [3, 2, 1, 0];

export const pileCount = (options: GameOptions): number => {
  if (options.variant === "klondike") return KLONDIKE_PILES;
  return options.variant === "spider" ? SPIDER_PILES : FREECELL_PILES;
};

const standardDeck = (): number[] => {
  const deck: number[] = [];
  for (let suit = 0; suit < 4; suit++)
    for (let rank = 1; rank <= 13; rank++) deck.push(makeCard(suit, rank));
  return deck;
};

export const spiderSuitOfRun = (options: SpiderOptions, run: number): number =>
  SPIDER_SUIT_ORDER[run % options.suits] as number;

const spiderDeck = (options: SpiderOptions): number[] => {
  const deck: number[] = [];
  for (let run = 0; run < 8; run++) {
    for (let rank = 1; rank <= 13; rank++)
      deck.push(makeCard(spiderSuitOfRun(options, run), rank, run));
  }
  return deck;
};

const shuffledDeck = (deck: number[], options: GameOptions, seed: number): number[] =>
  shuffleInPlace(deck, mulberry32(fnv1a(`${DEAL_GENERATOR}|${options.variant}|${seed}`)));

const blank = (options: GameOptions): GameState => ({
  options,
  tableau: [],
  down: [],
  stock: [],
  waste: [],
  foundation: [],
  cells: [],
  moves: 0,
  score: 0,
  passes: 0,
});

const dealKlondike = (options: GameOptions, seed: number): GameState => {
  const deck = shuffledDeck(standardDeck(), options, seed);
  const tableau: number[][] = [];
  const down: number[] = [];
  let at = 0;
  for (let pile = 0; pile < KLONDIKE_PILES; pile++) {
    tableau.push(deck.slice(at, at + pile + 1));
    down.push(pile);
    at += pile + 1;
  }
  return { ...blank(options), tableau, down, stock: deck.slice(at), foundation: [0, 0, 0, 0] };
};

const dealFreecell = (options: GameOptions, seed: number): GameState => {
  const deck = shuffledDeck(standardDeck(), options, seed);
  const tableau: number[][] = Array.from({ length: FREECELL_PILES }, () => []);
  deck.forEach((card, index) => {
    (tableau[index % FREECELL_PILES] as number[]).push(card);
  });
  return {
    ...blank(options),
    tableau,
    down: tableau.map(() => 0),
    foundation: [0, 0, 0, 0],
    cells: Array.from({ length: FREE_CELLS }, () => EMPTY_CELL),
  };
};

const dealSpider = (options: SpiderOptions, seed: number): GameState => {
  const deck = shuffledDeck(spiderDeck(options), options, seed);
  const tableau: number[][] = [];
  const down: number[] = [];
  let at = 0;
  for (let pile = 0; pile < SPIDER_PILES; pile++) {
    const size = pile < 4 ? 6 : 5;
    tableau.push(deck.slice(at, at + size));
    down.push(size - 1);
    at += size;
  }
  return { ...blank(options), tableau, down, stock: deck.slice(at), score: SPIDER_START_SCORE };
};

export const newGame = (deal: DealSpec): GameState => {
  if (!isValidSeed(deal.seed)) throw new RangeError(`invalid seed ${String(deal.seed)}`);
  const { options, seed } = deal;
  if (options.variant === "klondike") return dealKlondike(options, seed);
  if (options.variant === "spider") return dealSpider(options, seed);
  return dealFreecell(options, seed);
};
