/**
 * The 40 cards of the Spanish deck: no 8, 9 or joker. Suits are swords, clubs, coins and cups
 * (spades, clubs, diamonds and hearts on French faces). Card ids are 0 to 39.
 */
export const DECK40 = 40;
export const suit40 = (id: number) => Math.floor(id / 10);
export const rank40 = (id: number) => id % 10;
/** The number printed on a Spanish card: 1 to 7, then 10 page, 11 horse and 12 king. */
export const number40 = (id: number) => (rank40(id) < 7 ? rank40(id) + 1 : rank40(id) + 3);
