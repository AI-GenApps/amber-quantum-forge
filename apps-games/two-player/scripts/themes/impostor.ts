import type { studio } from "./studio";

/** Five speech bubbles in a ring: four hold the same star, one a question mark. */
export function impostor(k: ReturnType<typeof studio>) {
  const { a, b, light, ink, place, material, cover, disc, path, byte, club, puff, rush, star } = k;
  const shape = (fill: string) =>
    byte
      ? path("M-24 -24H24V-16H32V16H24V24H-8V32H-24V24H-32V-16H-24Z", fill)
      : rush
        ? path("M-24 -28H38L24 22H-8L-28 36L-22 22H-38Z", fill)
        : puff
          ? disc(-14, -2, 21, fill) +
            disc(13, -4, 23, fill) +
            disc(0, 11, 21, fill) +
            disc(-19, 31, 5, fill)
          : club
            ? path("M0 -28C48 -28 48 24 0 24L-22 34L-18 20C-48 4 -36 -28 0 -28Z", fill) +
              path("M0 -22C38 -22 38 18 0 18C-38 18 -38 -22 0 -22Z", light, 2)
            : path("M-32 0Q-32 -30 0 -30T32 0Q32 26 0 26L-20 36L-17 23Q-32 18 -32 0", ink) +
              path("M-27 0Q-27 -25 0 -25T27 0Q27 21 0 21Q-27 21 -27 0", fill);
  const question = byte
    ? path("M-10 -16H10V-10H16V2H8V6H3V12H-4V1H6V-8H-3V-3H-10ZM-4 15H3V21H-4Z", ink)
    : path("M-9 -8C-9 -22 13 -21 10 -8C9 -2 0 -3 0 7", ink, 7) + disc(0, 16, 4, ink);
  const bubble = (i: number) => {
    const angle = ((i * 72 - 90) * Math.PI) / 180;
    const odd = i === 0;
    return place(
      Math.round(100 + 62 * Math.cos(angle)),
      Math.round(103 + 62 * Math.sin(angle)),
      odd ? 1.08 : 0.92,
      rush ? 0 : [0, 7, -5, 5, -7][i]!,
      material(shape(odd ? light : i % 2 ? a : b)) + (odd ? question : place(0, -2, 1.2, 0, star)),
    );
  };
  return cover([0, 1, 2, 3, 4].map(bubble).join(""));
}
