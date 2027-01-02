import type { studio } from "./studio";

/** Two open hands around an empty speech bubble, with three short motion lines. */
export function charades(k: ReturnType<typeof studio>) {
  const { a, b, light, ink, place, material, cover, disc, path, byte, club, puff, rush } = k;
  const bubble = byte
    ? path("M-32 -32H32V-24H40V16H32V24H0V32H-8V40H-24V24H-32V16H-40V-24H-32Z", light)
    : rush
      ? path("M-30 -34H46L30 22H-6L-34 42L-26 22H-46Z", light)
      : puff
        ? disc(-18, -6, 24, light) +
          disc(16, -10, 27, light) +
          disc(2, 10, 24, light) +
          disc(-24, 32, 6, light)
        : club
          ? path("M0 -36C54 -36 54 24 0 24L-24 40L-19 20C-52 6 -48 -36 0 -36Z", light) +
            path("M0 -29C43 -29 43 17 0 17C-43 17 -43 -29 0 -29Z", b, 2)
          : path("M-42 -3Q-42 -41 0 -41T42 -3Q42 31 0 31L-26 44L-21 27Q-42 20 -42 -3", ink) +
            path("M-36 -3Q-36 -35 0 -35T36 -3Q36 25 0 25Q-36 25 -36 -3", light);
  // One hand with the thumb towards the middle; the other is its mirror image.
  const hand = (fill: string) =>
    byte
      ? path("M-16 0H-8V-24H0V0H2V-30H10V0H12V-24H20V8H28V0H36V8H28V16H20V32H-8V24H-16Z", fill)
      : rush
        ? path(
            "M-16 30L-20 -18L-10 -20L-5 2L-3 -30L7 -30L8 2L15 -24L24 -21L18 8L34 -2L38 6L14 32Z",
            fill,
          )
        : path("M-11 4V-19", fill, puff ? 13 : 10) +
          path("M1 2V-27", fill, puff ? 13 : 10) +
          path("M13 4V-20", fill, puff ? 13 : 10) +
          path("M14 20Q22 12 31 4", fill, puff ? 13 : 10) +
          path("M-17 0Q2 -8 19 4V20Q14 34 0 34Q-17 32 -17 14Z", fill) +
          (club ? path("M-10 16Q2 8 12 18", light, 2) : "");
  const side = (x: number, fill: string, mirror: boolean) =>
    place(
      x,
      146,
      1.2,
      rush ? 0 : mirror ? 16 : -16,
      mirror ? `<g transform="scale(-1 1)">${material(hand(fill))}</g>` : material(hand(fill)),
    );
  const lines = ["M84 38L74 18", "M100 34V12", "M116 38L126 18"]
    .map((d) => path(d, club || rush || byte ? light : ink, byte ? 7 : 6))
    .join("");
  return cover(
    lines + place(100, 84, 1, 0, material(bubble)) + side(45, a, false) + side(155, b, true),
  );
}
