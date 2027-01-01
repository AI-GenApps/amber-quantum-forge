import type { studio } from "./studio";

/** Three cut-corner cards in a fan, Sun, Wave and Bloom, with a crescent that curls round them. */
export function tint(k: ReturnType<typeof studio>) {
  const { ink, light, place, material, cover, disc, path, star } = k;
  const { pop, rush, club, puff, byte } = k;
  const round = puff ? 12 : rush || byte ? 0 : 5;
  const edge = pop ? 8 : club ? 3 : puff ? 5 : 4;
  const cream = club ? "#f7e4bb" : "#fffbee";
  const panel = (paint: string, x: number, y: number, cut: number) =>
    byte
      ? path(
          `M${-x} ${-y}H${x - cut}V${-y + cut / 2}H${x - cut / 2}V${-y + cut}H${x}V${y}H${-x}Z`,
          paint,
        )
      : `<path d="M${-x} ${-y}H${x - cut}L${x} ${-y + cut}V${y}H${-x}Z" fill="${paint}" stroke="${paint}" stroke-width="${round ? round : 2}" stroke-linejoin="round"/>`;
  const card = (paint: string, body: string) =>
    (byte ? "" : panel(ink, 40 + edge, 58 + edge, 22)) +
    panel(cream, 40, 58, 22) +
    panel(paint, 33, 51, 18) +
    body;
  const line = (d: string, c: string, w: number) =>
    `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
  const sun =
    disc(0, 0, 11, ink) +
    line(
      "M0-17V-23M0 17V23M-17 0H-23M17 0H23M-12-12L-16-16M12-12L16-16M-12 12L-16 16M12 12L16 16",
      ink,
      5,
    );
  const wave = line(
    "M-22-9q5.5-9 11 0t11 0t11 0t11 0M-22 9q5.5-9 11 0t11 0t11 0t11 0",
    "#ffffff",
    6,
  );
  const bloom =
    [0, 72, 144, 216, 288]
      .map(
        (turn) => `<ellipse cy="-13" rx="8.5" ry="11" transform="rotate(${turn})" fill="#ffffff"/>`,
      )
      .join("") + disc(0, 0, 6, "#b5175a");
  // A Night crescent bent into an arrow.
  const arrow =
    path("M30 112C6 62 62 8 128 22L126 6L176 38L130 66L128 46C82 36 42 66 30 112Z", "#2b2d6e") +
    line("M30 112C6 62 62 8 128 22L126 6L176 38L130 66L128 46C82 36 42 66 30 112Z", light, 4);
  const speed = rush ? line("M6 160h46M2 176h68M22 192h40", k.a, 7) : "";
  const lean = rush ? 8 : 0;
  return {
    cover: cover(
      speed +
        material(arrow) +
        place(60, 126, 0.86, -22 + lean, material(card("#f2b705", place(0, 8, 1.1, 0, sun)))) +
        place(101, 114, 0.92, -2 + lean, material(card("#006d77", place(0, 8, 1.1, 0, wave)))) +
        place(141, 128, 0.95, 18 + lean, material(card("#b5175a", place(0, 8, 1.1, 0, bloom)))) +
        place(172, 82, puff ? 1.4 : 1, 0, star) +
        place(30, 176, 0.9, 0, star),
    ),
    // 60 by 86 in the middle of the sprite: the shapes chase each other round in a spiral.
    back: k.tile(
      place(
        0,
        1,
        0.73,
        0,
        card(
          "#2b2d6e",
          line("M0 2a7 7 0 1 1 7-7a16 16 0 1 1-20-14a26 26 0 1 1-10 40", light, 3) +
            place(0, -30, 0.46, 0, sun.replaceAll(ink, "#f2b705")) +
            place(17, 6, 0.46, 0, wave) +
            place(0, 31, 0.46, 0, bloom.replace("#b5175a", "#2b2d6e")) +
            disc(-17, 4, 7, "#f6e7c1") +
            disc(-13.5, 1.5, 6, "#2b2d6e"),
        ),
      ),
    ),
  };
}
