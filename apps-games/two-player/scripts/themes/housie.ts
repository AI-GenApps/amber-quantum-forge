import type { studio } from "./studio";
export function housie(k: ReturnType<typeof studio>) {
  const { a, b, light, ink, place, material, cover, disc, path, byte, club, puff, rush } = k;
  const card = material(
    '<rect x="-81" y="-55" width="162" height="110" rx="' +
      (byte ? 0 : puff ? 23 : 9) +
      '" fill="' +
      light +
      '" stroke="' +
      ink +
      '" stroke-width="6"/>' +
      Array.from({ length: 15 }, (_, i) =>
        place(
          (i % 5) * 29 - 58,
          Math.floor(i / 5) * 29 - 29,
          1,
          0,
          [1, 3, 7, 10, 14].includes(i)
            ? disc(0, 0, 13, b) + path("M-7 0L-2 6 8 -6", ink, 4)
            : path("M-10 -10H10V10H-10Z", ink, 3),
        ),
      ).join(""),
  );
  const ball = material(
    (byte
      ? path("M-22 -40H22V-32H32V-22H40V22H32V32H22V40H-22V32H-32V22H-40V-22H-32V-32H-22Z", a)
      : disc(0, 0, 44, ink) + disc(0, 0, 39, a)) +
      disc(0, 0, 28, light) +
      path("M-14 -14H11L-3 18M-9 0H10", ink, 8) +
      (byte ? "" : disc(-21, -25, 6, light)),
  );
  return cover(
    place(100, club ? 118 : 107, rush ? 0.95 : 1, club ? 0 : rush ? -17 : 9, card) +
      place(
        club ? 100 : puff ? 54 : 145,
        club ? 51 : puff ? 139 : 55,
        puff ? 1.12 : 1,
        club ? 0 : 12,
        ball,
      ),
  );
}
