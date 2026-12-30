export const rank = (c: number) => (c % 13) + 2;
export const suit = (c: number) => Math.floor(c / 13);
