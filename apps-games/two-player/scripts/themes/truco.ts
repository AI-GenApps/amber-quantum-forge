import type { studio } from "./studio";

/** A sword, a cup and a coin in a fan over the edge of a table, and somebody shouting. */
export function truco(k: ReturnType<typeof studio>) {
  const { ink, light, place, material, cover, disc, path, star } = k;
  const { pop, rush, club, puff, byte } = k;
  const round = byte || rush ? 0 : puff ? 12 : 7;
  const edge = pop ? 6 : club ? 3 : puff ? 5 : 4;
  const paper = club ? "#f7e4bb" : "#fffdf6";
  const dark = "#2b2438";
  const card = (body: string) =>
    (byte
      ? ""
      : `<rect x="-36" y="-54" width="72" height="108" rx="${round}" fill="${ink}" stroke="${ink}" stroke-width="${edge * 2}"/>`) +
    `<rect x="-36" y="-54" width="72" height="108" rx="${round}" fill="${paper}" stroke="${dark}" stroke-width="2"/>` +
    body;
  const line = (d: string, c: string, w: number) =>
    `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
  const number = (digits: string, c: string) => place(-23, -38, 1, 0, line(digits, c, 5));
  const sword =
    path("M0-30L7-20V12H-7V-20Z", "#245b9e") +
    line("M0-20V10", paper, 2) +
    disc(0, 17, 10, "#245b9e") +
    path("M-18 12H18V19H-18Z", "#245b9e") +
    path("M-4 20H4V32H-4Z", "#245b9e") +
    disc(0, 34, 6, "#245b9e");
  const cup =
    path("M-23-24H23C23-6 16 6 5 8V20L18 25V31H-18V25L-5 20V8C-16 6-23-6-23-24Z", "#b3282d") +
    line("M-16-17H16", paper, 4);
  const coin =
    disc(0, 0, 25, "#8f5a00") +
    disc(0, 0, 21, "#f6c84c") +
    disc(0, 0, 15, "#8f5a00") +
    disc(0, 0, 13, "#f6c84c") +
    path("M0-12L3-3 12 0 3 3 0 12-3 3-12 0-3-3Z", "#8f5a00");
  const felt = club ? "#7c3f24" : pop ? "#2f7a55" : puff ? "#5fae8a" : byte ? "#1f8a70" : "#1f6a48";
  const table =
    path("M-6 158Q100 128 206 158V206H-6Z", felt) +
    line("M-6 158Q100 128 206 158", byte ? light : ink, byte ? 8 : 6) +
    line("M-6 170Q100 140 206 170", "#c89a5b", 5);
  const bubble =
    (byte
      ? path("M-30-30H30V18H-6L-20 32V18H-30Z", light)
      : path(
          "M0-34C23-34 38-22 38-6S23 22 0 22q-5 0-10-1L-27 34-22 16C-32 11-38 3-38-6C-38-22-23-34 0-34Z",
          paper,
        ) +
        line(
          "M0-34C23-34 38-22 38-6S23 22 0 22q-5 0-10-1L-27 34-22 16C-32 11-38 3-38-6C-38-22-23-34 0-34Z",
          dark,
          4,
        )) +
    path("M-6-24H6L3 2H-3Z", "#d22f27") +
    disc(0, 11, 5.5, "#d22f27");
  const speed = rush ? line("M4 66h40M2 84h56M14 102h28", k.a, 7) : "";
  const lean = rush ? 8 : 0;
  // Seven, one and three, drawn as strokes so that no font is needed.
  const seven = "M-5-8H6L-2 10";
  const one = "M-4-4L2-9V10";
  const three = "M-5-7Q6-13 5-4Q4 1-1 1Q7 0 6 6Q3 13-6 7";
  return {
    cover: cover(
      speed +
        table +
        place(
          45,
          132,
          0.84,
          -14 + lean,
          material(card(number(seven, "#245b9e") + place(0, 10, 1, 0, sword))),
        ) +
        place(
          100,
          119,
          0.88,
          0 + lean,
          material(card(number(one, "#b3282d") + place(2, 10, 0.95, 0, cup))),
        ) +
        place(
          156,
          132,
          0.84,
          14 + lean,
          material(card(number(three, "#8f5a00") + place(2, 10, 1, 0, coin))),
        ) +
        place(136, 40, 0.9, 6, material(bubble)) +
        place(36, 38, 0.9, 0, star),
    ),
    // 60 by 86 in the middle of the sprite: a woven pattern of diamonds.
    back: k.tile(
      place(
        0,
        1,
        1,
        0,
        `<rect x="-29" y="-42" width="58" height="84" rx="${byte || rush ? 0 : 5}" fill="${k.b}" stroke="${ink}" stroke-width="3"/>` +
          `<rect x="-23" y="-36" width="46" height="72" rx="${byte || rush ? 0 : 3}" fill="${ink}"/>` +
          [-24, -8, 8, 24]
            .map((y) =>
              [-12, 4]
                .map((x) =>
                  path(
                    `M${x + 4} ${y - 9}L${x + 12} ${y}L${x + 4} ${y + 9}L${x - 4} ${y}Z`,
                    (x + y) % 3 ? k.b : light,
                  ),
                )
                .join(""),
            )
            .join(""),
      ),
    ),
  };
}
