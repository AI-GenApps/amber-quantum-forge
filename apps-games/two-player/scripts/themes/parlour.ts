import type { grid } from "./grid";
import type { studio } from "./studio";
import type { table } from "./table";

export function parlour(
  k: ReturnType<typeof studio>,
  t: ReturnType<typeof table>,
  g: ReturnType<typeof grid>,
) {
  const {
    a,
    b,
    light,
    ink,
    place,
    material,
    disc,
    path,
    star,
    cover,
    byte,
    club,
    pop,
    rush,
    puff,
  } = k;
  const repeat = (n: number, paint: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => paint(i)).join("");
  const backgammon = cover(
    place(
      100,
      100,
      1,
      rush ? -12 : pop ? -6 : 0,
      path("M-77 -71h154V71H-77Z", ink) +
        path("M-71 -65H71V65H-71Z", light) +
        repeat(5, (i) =>
          place(
            i * 28 - 56,
            0,
            1,
            0,
            path("M-14 -65H14L0 -5ZM-14 65H14L0 5Z", i % 2 ? ink : club ? "#9d5736" : "#936bbb"),
          ),
        ) +
        repeat(
          3,
          (i) =>
            place(-56, 49 - i * 28, 0.34, 0, g.piece(a, "coin")) +
            place(56, i * 28 - 49, 0.34, 0, g.piece(b, "coin")),
        ) +
        place(-8, -9, 0.76, -8, t.die(b, true)) +
        place(14, 26, 0.64, 13, t.die(a, false)),
    ),
  );
  const stamp = (c: string) =>
    material(
      (byte ? path("M-32 -32H32V32H-32Z", ink) : disc(0, 0, 36, ink)) +
        (byte ? path("M-25 -25H25V25H-25Z", c) : disc(0, 0, 30, c)) +
        (pop
          ? k.eyes
          : rush
            ? t.badge(ink)
            : club
              ? disc(0, 0, 24, ink) + star
              : puff
                ? star + disc(-14, -14, 5, light)
                : t.badge(ink)),
    );
  const flip = cover(
    place(53, 91, 1, -9, t.card(a) + place(0, 0, 0.7, 0, stamp(b))) +
      place(146, 91, 1, 9, t.card(a) + place(0, 0, 0.7, 0, stamp(b))) +
      path("M70 155l19 18 42 -35", ink, 13) +
      path("M70 155l19 18 42 -35", light, 6),
  );
  const sheet = cover(
    place(
      100,
      99,
      1,
      pop ? 8 : rush ? -11 : 0,
      path("M-60 -78H60V78H-60Z", ink) +
        path("M-54 -72H54V72H-54Z", light) +
        path("M-37 -45H37M-37 -20H37M-37 5H37M-37 30H37M-37 55H37", ink, 3) +
        path("M-43 -45l10 10 18 -23M-43 -20l10 10 18 -23", a, 7),
    ) +
      place(129, 123, 1.15, 13, t.die(b, true)) +
      place(53, 140, 0.7, -9, t.die(a, false)),
  );
  const seven = path("M-11 -16H11L-6 16", ink, 6);
  const box = cover(
    path("M14 30h172v90H14Z", ink) +
      repeat(3, (i) =>
        place(
          48 + i * 52,
          74,
          0.92,
          i === 1 ? -6 : 0,
          material(
            path("M-24 -40H24V40H-24Z", i === 1 ? a : light) +
              path("M-19 -31H19", ink, 3) +
              [
                path("M10 -15H-10V15H10V0H-10", ink, 5),
                seven,
                path("M-10 -15H10V15H-10ZM-10 0H10", ink, 5),
              ][i],
          ),
        ),
      ) +
      place(70, 143, 0.78, -8, t.die(a, false)) +
      place(134, 142, 0.84, 14, t.die(b, true)),
  );
  const chip = (c: string) =>
    material(
      disc(0, 0, 40, ink) +
        disc(0, 0, 36, c) +
        repeat(
          8,
          (i) => `<g transform="rotate(${i * 45})">${path("M-5 -36H5V-26H-5Z", light)}</g>`,
        ) +
        disc(0, 0, 22, ink) +
        star,
    );
  const poker = cover(
    place(57, 80, 1.1, -13, t.card(a)) +
      place(
        119,
        87,
        1.1,
        9,
        t.card(b) +
          disc(0, 0, 29, light) +
          path("M0 -29C-43 7 -12 23 0 8C12 23 43 7 0 -29M0 4L-11 24H11Z", ink),
      ) +
      place(146, 142, 1, 0, chip(a)) +
      place(76, 144, 0.68, 0, chip(b)),
  );
  return { backgammon, flip, sheet, box, poker };
}
