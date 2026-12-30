import type { studio } from "./studio";
export function quiz(k: ReturnType<typeof studio>) {
  const { a, b, light, ink, place, material, cover, disc, path, byte, club, puff, rush, star } = k;
  const bubble = byte
    ? path("M-60 -60H60V-48H72V44H60V56H-20V68H-32V80H-46V56H-60V44H-72V-48H-60Z", b)
    : rush
      ? path("M-54 -64H86L50 54H-20L-60 84L-48 54H-86Z", a)
      : puff
        ? disc(-38, -8, 44, b) + disc(32, -12, 49, b) + disc(0, 22, 47, b) + disc(-42, 66, 11, b)
        : club
          ? path("M0 -72L76 -5L0 74L-76 -5Z", b)
          : path("M-70 0Q-70 -65 0 -65T70 0Q70 55 0 55L-47 80L-38 49Q-70 43 -70 0", a);
  const mark = byte
    ? path("M-30 -44H30V-32H40V-4H28V6H10V18H-10V-6H14V-26H-10V-16H-30ZM-10 26H10V44H-10Z", ink)
    : path("M-23 -20C-24 -56 32 -54 25 -22C22 -6 0 -10 0 12", ink, 18) + disc(0, 31, 10, ink);
  return cover(
    place(
      100,
      94,
      1,
      rush ? 0 : club ? 0 : puff ? 9 : -9,
      material(
        bubble + place(0, 1, 1.08, 0, mark) + place(0, -3, 1, 0, mark.replaceAll(ink, light)),
      ),
    ) +
      place(30, 34, 1.35, 0, star) +
      place(166, 158, 1.6, 0, star),
  );
}
