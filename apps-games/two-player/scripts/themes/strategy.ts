import type { grid } from "./grid";
import type { studio } from "./studio";
import type { table } from "./table";
export function strategy(
  k: ReturnType<typeof studio>,
  g: ReturnType<typeof grid>,
  pawn: ReturnType<typeof table>["pawn"],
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
  const edge = rush || club || byte ? light : ink;
  const wall = cover(
    path("M28 66H124V25M172 134H76v41", ink, 18) +
      path("M28 66H124V25M172 134H76v41", light, 9) +
      path("M29 163L29 98h138V35M154 47l13 -13 13 13", edge, 5) +
      place(60, 133, 0.99, 0, pawn(a)) +
      place(139, 64, 0.99, 0, pawn(b)),
  );
  const crown =
    path(
      byte
        ? "M-24 -16h8v12h8v-16h16v16h8v-12h8v32h-48Z"
        : "M-29 -18L-14 -4L0 -24L14 -4L29 -18L24 15H-24Z",
      ink,
    ) + path("M-22 8h44", light, 4);
  const checkers = cover(
    place(
      100,
      100,
      1,
      byte ? 0 : rush ? -13 : -7,
      path("M-74 -74h148v148H-74Z", ink) +
        repeat(8, (i) =>
          path(
            `M${((i % 2) * 2 + (Math.floor(i / 2) % 2)) * 36 - 72} ${Math.floor(i / 2) * 36 - 72}h36v36h-36Z`,
            light,
          ),
        ) +
        place(39, -38, 0.81, 0, g.piece(b, "coin")) +
        place(-31, 29, 1.15, 0, g.piece(a, "coin") + disc(0, 0, 27, a) + crown),
    ),
  );
  function petal(c: string) {
    const leaf = c === b;
    const d = byte
      ? leaf
        ? "M-6 -40h12v10h10v20h8v20h-8v20H6v10H-6V30h-10V10h-8v-20h8v-20h10Z"
        : "M-16 -40h32v10h10v60H16v10h-32v-10h-10v-60h10Z"
      : leaf
        ? "M0 -43Q47 0 0 43Q-47 0 0 -43Z"
        : "M0 -41C37 -41 37 41 0 41C-37 41 -37 -41 0 -41";
    const detail = rush
      ? path("M-12 6l21 -24M-9 16L9 -4", ink, 4)
      : club
        ? place(0, 0, 0.68, 0, path(d, light, 2))
        : byte
          ? path("M-11 -20h7v18h-7Z", light)
          : puff
            ? disc(-7, -16, 7, light)
            : path("M-14 -8Q-15 -25 -5 -29", light, 5);
    return material(path(d, ink) + place(0, 0, 0.86, 0, path(d, c)) + detail);
  }
  const flower = (c: string, n: number) =>
    repeat(
      n,
      (i) => `<g transform="rotate(${(i * 360) / n})">${place(0, -36, 0.85, 0, petal(c))}</g>`,
    ) +
    disc(0, 0, 19, ink) +
    disc(0, 0, 14, light);
  const bloom = cover(
    place(71, 116, 0.93, 16, flower(a, 4)) +
      place(145, 57, 0.7, -9, flower(b, 3)) +
      place(157, 152, 1.4, 0, star),
  );
  function prow(c: string) {
    return material(
      path(byte ? "M-38 -32H8v10h16v12h14v20H24v12H8v10h-46Z" : "M-40 -32H4L42 0L4 32H-40Z", ink) +
        path(byte ? "M-32 -24H0v10h16v8h14V6H16v8H0v10h-32Z" : "M-34 -25H2L32 0L2 25H-34Z", c) +
        (pop
          ? k.eyes
          : club
            ? star
            : rush
              ? path("M-15 -16L3 0L-15 16", ink, 7)
              : byte
                ? path("M-21 -10h18v20h-18Z", light)
                : disc(-9, -7, 11, light)),
    );
  }
  const fleet = cover(
    repeat(4, (i) => path(`M16 ${43 + i * 38}h168M${43 + i * 38} 16v168`, edge, 1)) +
      repeat(2, (i) =>
        place(
          98,
          i ? 133 : 66,
          0.94,
          i ? 11 : -11,
          path("M-73 -28h102v56H-73Z", ink) +
            path("M-68 -22h90v44H-68Z", light) +
            path("M-59 -11h21v22h-21ZM-30 -11h21v22h-21Z", ink) +
            place(36, 0, 1, 0, prow(i ? a : b)),
        ),
      ),
  );
  return { wall, checkers, petal, bloom, prow, fleet };
}
