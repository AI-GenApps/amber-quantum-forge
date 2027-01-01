import type { studio } from "./studio";

export function grid(k: ReturnType<typeof studio>) {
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
    mark,
    byte,
    club,
    pop,
    rush,
    puff,
  } = k;
  const repeat = (n: number, paint: (i: number) => string) =>
    Array.from({ length: n }, (_, i) => paint(i)).join("");
  const frame = (x: number, y: number, w: number, h: number, c: string, r = 10) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${byte ? 0 : rush ? 2 : puff ? r * 1.6 : r}" fill="${c}"/>`;
  const rim = (radius: number, c: string) =>
    byte
      ? place(
          0,
          0,
          radius / 35,
          0,
          path("M-15 -35h30v10h10v10h10v30h-10v10h-10v10h-30v-10h-10v-10h-10v-30h10v-10h10Z", c),
        )
      : disc(0, 0, radius, c);
  const piece = (c: string, style: "coin" | "bubble" | "stone" | "drop") => {
    const seed = style === "stone",
      bubble = style === "bubble";
    const shape = rim(40, ink) + rim(36, puff ? light : c) + rim(33, c);
    const detail = byte
      ? path("M-24 -12v-8h8v-6h12v8h-12v6Z", light)
      : rush
        ? path("M-31 1l17 -28h5L-28 4Z", ink)
        : club
          ? rim(30, light) + rim(28, c) + path("M-21 -10Q-14 -24 6 -22", light, 2)
          : puff
            ? disc(-15, -17, 8, light) +
              disc(-3, -25, 3, light) +
              path("M-24 16Q3 42 27 9", light, 4)
            : path("M-25 -9Q-19 -25 -4 -26", light, 6);
    const sign = seed
      ? path("M-12 15Q-7 -4 13 -15Q12 7 -12 15", ink)
      : bubble
        ? pop
          ? k.eyes
          : place(12, 7, 1, 0, star)
        : c === a
          ? rim(11, ink)
          : rim(17, ink) + rim(10, c);
    return material(shape + detail + sign);
  };
  const tilt = pop ? -9 : rush ? -13 : puff ? 6 : 0;
  const panel = (body: string) => cover(place(100, 99, 1, tilt, body));
  const board =
    frame(-76, -76, 152, 152, ink, 18) +
    frame(-71, -71, 142, 142, club ? "#75412a" : rush ? "#353e49" : light, 15);
  const lattice = (s: number) =>
    path(
      `M${-s} ${-s / 3}h${s * 2}M${-s} ${s / 3}h${s * 2}M${-s / 3} ${-s}v${s * 2}M${s / 3} ${-s}v${s * 2}`,
      club || rush ? light : ink,
      s > 40 ? 4 : 2,
    );
  const superGrid = panel(
    board +
      lattice(69) +
      repeat(9, (i) =>
        place(
          (i % 3) * 46 - 46,
          Math.floor(i / 3) * 46 - 46,
          1,
          0,
          i === 0 || i === 4 || i === 2 ? place(0, 0, 0.49, 0, mark(i !== 2)) : lattice(16),
        ),
      ),
  );
  const bubbles = panel(
    board +
      repeat(9, (i) =>
        place(
          (i % 3) * 46 - 46,
          Math.floor(i / 3) * 46 - 46,
          0.54,
          0,
          i === 3 || i === 4
            ? rim(36, ink) + rim(29, k.bg) + rim(21, ink)
            : piece(i < 3 ? a : b, "bubble"),
        ),
      ),
  );
  const pit = disc(0, 0, 33, ink) + disc(0, 3, 27, "#523349");
  const mancala = panel(
    frame(-85, -58, 170, 116, ink, 28) +
      frame(-80, -53, 160, 106, club ? "#aa6135" : light, 25) +
      repeat(2, (i) =>
        place(
          i * 76 - 38,
          0,
          1.08,
          0,
          pit +
            repeat(i ? 2 : 4, (j) =>
              place(
                (j % 2) * 22 - 11,
                Math.floor(j / 2) * 21 - 10,
                0.28,
                0,
                piece(j % 2 ? a : b, "stone"),
              ),
            ),
        ),
      ) +
      path("M-42 -61Q0 -96 42 -61M22 -61h20l-5 -18", rush || byte || club ? light : ink, 5) +
      place(8, 62, 0.46, 0, piece(a, "stone")),
  );
  const boxes = panel(
    board +
      path("M-56 0v-56h56v56h-56", a, 9) +
      path("M56 0v56H0V0h56", b, 9) +
      repeat(9, (i) =>
        disc((i % 3) * 56 - 56, Math.floor(i / 3) * 56 - 56, 7, club || rush ? light : ink),
      ) +
      place(-28, -28, 0.5, 0, mark(true)) +
      place(28, 28, 0.5, 0, mark(false)),
  );
  const reversi = panel(
    board +
      path("M0 -70v140M-70 0h140", club ? light : ink, 3) +
      repeat(4, (i) =>
        place(
          (i % 2) * 68 - 34,
          Math.floor(i / 2) * 68 - 34,
          0.78,
          0,
          piece(i === 0 || i === 3 ? a : b, "coin"),
        ),
      ),
  );
  const four = panel(
    board +
      repeat(16, (i) =>
        place(
          (i % 4) * 34 - 51,
          Math.floor(i / 4) * 34 - 51,
          0.4,
          0,
          [3, 6, 9, 12].includes(i)
            ? piece(a, "drop")
            : [7, 10, 11, 13, 14].includes(i)
              ? piece(b, "drop")
              : rim(34, ink),
        ),
      ) +
      path("M-51 51L51 -51", ink, 4),
  );
  // A stone for a point on a line: Red's has a dot and Blue's a ring.
  const stone = (c: string) =>
    material(
      rim(42, ink) +
        rim(36, c) +
        (byte
          ? path("M-24 -12v-8h8v-6h12v8h-12v6Z", light)
          : path("M-25 -12Q-18 -27 -2 -28", light, puff ? 7 : 5)) +
        (c === a ? rim(11, light) : rim(19, light) + rim(11, c)),
    );
  const wood = club
    ? "#d7a466"
    : rush
      ? "#d4dde2"
      : byte
        ? "#d9cbff"
        : puff
          ? "#fffafd"
          : "#fbe3ae";
  const at = (i: number) => i * 40 - 80;
  // The corner of a lined board: four stones in a diagonal and the fifth glowing into place.
  const gomoku = panel(
    place(
      0,
      0,
      0.86,
      0,
      frame(-92, -92, 184, 184, ink, 16) +
        frame(-87, -87, 174, 174, wood, 13) +
        repeat(5, (i) => path(`M${at(i)} -87V87M-87 ${at(i)}H87`, ink, byte ? 4 : 3)) +
        disc(at(4), at(0), 30, "#ffffff") +
        disc(at(4), at(0), 25, "#ffd21f") +
        repeat(5, (i) => place(at(i), at(4 - i), 0.45, 0, stone(a))) +
        [
          [1, 1],
          [3, 3],
        ]
          .map(([x = 0, y = 0]) => place(at(x), at(y), 0.45, 0, stone(b)))
          .join(""),
    ),
  );
  return { superGrid, bubbles, mancala, boxes, reversi, four, piece, gomoku, stone };
}
