import type { studio } from "./studio";
export function sketch(k: ReturnType<typeof studio>) {
  const { a, b, light, ink, place, material, cover, disc, path, byte, club, puff, rush, star } = k;
  const paper = byte
    ? path("M-70 -58H-58V-70H70V58H58V70H-70Z", light)
    : puff
      ? disc(0, 0, 81, light)
      : rush
        ? path("M-38 -70H84L45 68H-85Z", light)
        : club
          ? path("M-66 -74H66V74H-66Z", light)
          : path("M-66 -66H42L68 -40V66H-66Z", light);
  const trail = byte ? "M-55 0H-24V18H-45V38H6" : "M-54 9C-14 -39 -16 37 -42 30S-14 3 6 36";
  const pencil =
    path("M-18 -70H18V40L0 72L-18 40Z", a) +
    path("M-18 40H18L0 72Z", light) +
    path("M-7 60H7L0 72Z", ink) +
    path("M-18 -68H18V-48H-18Z", b) +
    path("M-7 -40V31", light, 5);
  return cover(
    place(
      100,
      100,
      1,
      club || byte ? 0 : rush ? 5 : -9,
      material(paper + path(trail, ink, 9) + place(36, -13, 1, byte ? 45 : club ? 24 : 38, pencil)),
    ) +
      place(43, 38, 1.4, 0, star) +
      place(164, 159, 1.2, 0, star),
  );
}
