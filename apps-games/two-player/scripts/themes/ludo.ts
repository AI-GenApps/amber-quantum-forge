import type { studio } from "./studio";

export function ludo(k: ReturnType<typeof studio>) {
  const { a, b, light, ink, place, material, cover, disc, path, byte, club, puff, rush } = k;
  const corners = [a, "#56cf95", "#ffcf3d", b];
  const board = corners
    .map((color, i) => {
      const x = i === 0 || i === 3 ? -77 : 17,
        y = i < 2 ? -77 : 17;
      return place(
        x,
        y,
        1,
        0,
        `<rect width="60" height="60" rx="${byte ? 0 : puff ? 23 : 9}" fill="${color}"/>` +
          [15, 45].flatMap((cx) => [15, 45].map((cy) => disc(cx, cy, 8, ink))).join(""),
      );
    })
    .join("");
  const die = material(
    `<rect x="-32" y="-32" width="64" height="64" rx="${byte ? 0 : puff ? 20 : 11}" stroke="${ink}" stroke-width="5" fill="${light}"/>` +
      [-15, 15].flatMap((x) => [-18, 0, 18].map((y) => disc(x, y, 6, ink))).join(""),
  );
  function pawn(color: string) {
    const d = byte
      ? "M-14 -34H14V-8H8V8H16V18H24V32H-24V18H-16V8H-8V-8H-14Z"
      : rush
        ? "M-14 -30H20L10 0 25 25H-28L-7 0Z"
        : "M-10 -4C-39 -50 39 -50 10 -4Q9 12 25 20V29Q0 37 -25 29V20Q-9 12 -10 -4Z";
    return material(
      path(d, color) +
        path(d, ink, 4) +
        path("M-12 17H12", light, 4) +
        (byte ? "" : disc(-6, -23, 5, light)),
    );
  }
  return cover(
    place(
      100,
      100,
      club ? 0.88 : 0.97,
      club ? 0 : rush ? -11 : 7,
      material(path("M-83 -83H83V83H-83Z", ink) + board + path("M-75 0H75M0 -75V75", light, 14)),
    ) +
      place(100, 98, 1, club ? 0 : -14, die) +
      place(rush ? 48 : 46, 135, puff ? 1.26 : 1.13, -8, pawn(a)) +
      place(154, 58, club ? 0.89 : 1.1, 10, pawn(b)),
  );
}
