import type { studio } from "./studio";

/** A run of cards climbing across the table, one more sliding in, and a round score token. */
export function rummy(k: ReturnType<typeof studio>) {
  const { ink, light, place, material, cover, disc, path, star } = k;
  const { pop, rush, club, puff, byte } = k;
  const round = byte || rush ? 0 : puff ? 11 : 7;
  const edge = pop ? 5 : club ? 3 : puff ? 5 : 4;
  const paper = club ? "#f7e4bb" : "#fffdf6";
  const dark = "#2b2438";
  const gold = "#8f5a00";
  const line = (d: string, c: string, w: number) =>
    `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
  const coin = (r: number) =>
    disc(0, 0, r, gold) +
    disc(0, 0, r * 0.82, "#f6c84c") +
    path(
      `M0 ${-r * 0.6}L${r * 0.15} ${-r * 0.15} ${r * 0.6} 0 ${r * 0.15} ${r * 0.15} 0 ${r * 0.6} ${-r * 0.15} ${r * 0.15} ${-r * 0.6} 0 ${-r * 0.15} ${-r * 0.15}Z`,
      gold,
    );
  // Three to seven, drawn as strokes so that no font is needed.
  const digits = [
    "M-5-7Q6-13 5-4Q4 1-1 1Q7 0 6 6Q3 13-6 7",
    "M3 10V-10L-7 4H7",
    "M5-9H-4L-5 0Q7-4 6 4Q4 13-6 8",
    "M5-9Q-6-6-5 3Q-4 11 2 10Q8 8 5 2Q1-3-5 2",
    "M-6-8H6L-2 10",
  ];
  const card = (digit: string) =>
    (byte
      ? ""
      : `<rect x="-27" y="-41" width="54" height="82" rx="${round}" fill="${ink}" stroke="${ink}" stroke-width="${edge * 2}"/>`) +
    `<rect x="-27" y="-41" width="54" height="82" rx="${round}" fill="${paper}" stroke="${dark}" stroke-width="2"/>` +
    place(-13, -24, 1, 0, line(digit, gold, 4.5)) +
    place(2, 13, 1, 0, coin(18));
  const felt = club ? "#7c3f24" : pop ? "#2f7a55" : puff ? "#5fae8a" : byte ? "#1f8a70" : "#1f6a48";
  const table =
    path("M-6 140Q100 118 206 130V206H-6Z", felt) +
    line("M-6 140Q100 118 206 130", byte ? light : ink, byte ? 8 : 6);
  const token =
    disc(0, 0, 27, ink) +
    disc(0, 0, 23, k.a) +
    disc(0, 0, 15, paper) +
    line("M-9-5Q-1-11 0-3Q0 2-9 8H1M5-8Q12-8 11 0Q11 9 5 8Q0 7 1 0Q1-8 5-8Z", dark, 2.6);
  const speed = rush ? line("M104 30h52M122 46h60M150 62h40", k.a, 7) : "";
  const lean = rush ? 8 : 0;
  const row = digits
    .slice(0, 4)
    .map((digit, i) =>
      place(35 + i * 35, 142 - i * 11, 0.92, -6 + i * 2 + lean, material(card(digit))),
    )
    .join("");
  return {
    cover: cover(
      speed +
        table +
        row +
        place(166, 55, 0.92, 22 + lean, material(card(digits[4] as string))) +
        line("M128 27q14-10 30-6M122 43q8-6 16-7", byte ? light : dark, 4) +
        place(48, 52, 1.05, -10, material(token)) +
        place(100, 30, 0.9, 0, star),
    ),
    // 60 by 86 in the middle of the sprite: rows of small leaves.
    back: k.tile(
      place(
        0,
        1,
        1,
        0,
        `<rect x="-29" y="-42" width="58" height="84" rx="${byte || rush ? 0 : 5}" fill="${k.b}" stroke="${ink}" stroke-width="3"/>` +
          `<rect x="-23" y="-36" width="46" height="72" rx="${byte || rush ? 0 : 3}" fill="${ink}"/>` +
          [-24, -8, 8, 24]
            .map((y, row) =>
              [-12, 0, 12]
                .map((x) =>
                  place(
                    x,
                    y + (x ? 0 : 6),
                    1,
                    row % 2 ? -35 : 35,
                    path("M0-7Q7 0 0 7Q-7 0 0-7Z", x ? k.b : light),
                  ),
                )
                .join(""),
            )
            .join(""),
      ),
    ),
  };
}
