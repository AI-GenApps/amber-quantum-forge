import type { studio } from "./studio";

export function table(kit: ReturnType<typeof studio>) {
  const {
    a,
    b,
    light,
    ink,
    byte,
    club,
    pop,
    rush,
    puff,
    material,
    eyes,
    star,
    place,
    disc,
    path,
    cover,
    sprite,
  } = kit;
  const badge = (c: string) =>
    pop
      ? eyes
      : rush
        ? path("M-18 -9h12l-8 18h-12zM0 -9h12L4 9H-8zM18 -9h12L22 9H10z", c)
        : club
          ? star
          : puff
            ? path("M-21 -10q8 -11 23 -10", light, 6)
            : sprite(
                ["0000000", "0000000", "0010100", "0001000", "0010100", "0000000", "0000000"],
                c,
              );
  const token = (c: string) =>
    material(
      (byte
        ? path("M-40 -20h10v-10h10v-10h40v10h10v10h10v40h-10v10h-10v10h-40v-10h-10v-10h-10Z", c)
        : disc(0, 0, 42, ink) + disc(0, 0, 37, c)) +
        (club ? path("M0 -31a31 31 0 1 1 -.1 0", ink, 2) : "") +
        badge(ink),
    );
  const pawn = (c: string) =>
    material(
      byte
        ? sprite(["0011100", "0111110", "0111110", "0011100", "0011100", "0111110", "1111111"], c)
        : path("M-32 39Q-32 23 -16 2A24 24 0 1 1 16 2Q32 23 32 39Z", ink) +
            path("M-26 34Q-26 24 -10 0A19 19 0 1 1 10 0Q26 24 26 34Z", c) +
            place(0, -14, 0.72, 0, badge(ink)) +
            path("M-20 25h40", ink, 4),
    );
  const card = (c: string) =>
    material(
      path(
        byte
          ? "M-35 -50h70v100h-70Z"
          : "M-28 -50h56q8 0 8 8v84q0 8 -8 8h-56q-8 0 -8 -8v-84q0 -8 8 -8",
        ink,
      ) +
        path("M-31 -45h62v90h-62Z", light) +
        path("M0 -28L21 0L0 28L-21 0Z", c) +
        disc(-21, -34, 5, c) +
        disc(21, 34, 5, c),
    );
  const chase = cover(
    place(59, 79, 1, -17, card(a)) +
      place(114, 91, 1, 13, card(b)) +
      place(148, 145, 0.95, 0, pawn(a)),
  );
  const snake = cover(
    place(
      97,
      95,
      1,
      23,
      path("M-26 -80v160M26 -80v160M-26 -60h52M-26 -30h52M-26 0h52M-26 30h52M-26 60h52", ink, 12) +
        path("M-26 -80v160M26 -80v160M-26 -60h52M-26 -30h52M-26 0h52M-26 30h52M-26 60h52", a, 6),
    ) +
      path(byte ? "M23 39H87V89H47V136H157" : "M23 39C173 32 -31 139 142 132", ink, 30) +
      path(byte ? "M23 39H87V89H47V136H157" : "M23 39C173 32 -31 139 142 132", b, 21) +
      place(147, 131, 0.91, 0, token(b)) +
      place(147, 132, 1, 0, eyes) +
      path("M165 155l11 14m-1 -1l9 -2m-9 2l-3 9", a, 4),
  );
  const crown = (c: string) =>
    material(
      path(
        byte
          ? "M-40 -24h16v16h16v-32h16v32h16v-16h16v40h-8v20h-64V16h-8Z"
          : "M-43 -27L-17 -10L0 -43L17 -10L43 -27L30 28H-30Z",
        c,
      ) +
        path("M-32 32h64", ink, 10) +
        path("M-27 30h54", light, 4) +
        place(0, 7, 0.75, 0, badge(ink)),
    );
  const chess = cover(
    place(61, 89, 1.3, -8, crown(a)) +
      place(146, 121, 1.12, 12, pawn(b)) +
      place(147, 44, 1, 0, star),
  );
  const palm = material(
    path(
      byte
        ? "M-30 30V-30h12v24h6v-36H0v36h6v-30h12v30h6v-18h12v54H24v12h-42V30Z"
        : "M-23 42L-46 6Q-51 -10 -37 -5L-28 4V-27Q-22 -39 -16 -27V-9V-38Q-9 -50 -3 -38V-9V-34Q4 -46 10 -34V-9V-24Q17 -36 23 -24V23L15 42Z",
      ink,
    ) +
      path("M-19 39L-40 1L-24 13V-22H-20V-4H-12V-34H-7V-4H1V-30H6V-4H14V-20H19V21L11 39Z", light) +
      place(-2, 15, 0.62, 0, badge(ink)) +
      path("M-21 31h37v13h-37Z", a),
  );
  const slap = cover(
    place(111, 96, 1.85, -16, palm) +
      place(42, 43, 1, 0, star) +
      path("M157 47l17 -23M169 66l18 -9", ink, 6),
  );
  const die = (c: string, many: boolean) =>
    material(
      path(
        byte || rush
          ? "M-40 -40h80v80h-80Z"
          : "M-25 -40h50q15 0 15 15v50q0 15 -15 15h-50q-15 0 -15 -15v-50q0 -15 15 -15",
        ink,
      ) +
        path("M-34 -34h68v68h-68Z", c) +
        disc(-20, -20, 7, ink) +
        disc(20, 20, 7, ink) +
        disc(0, 0, 7, ink) +
        (many ? disc(20, -20, 7, ink) + disc(-20, 20, 7, ink) : "") +
        (puff ? path("M-30 5v-31h30", light, 4) : ""),
    );
  const dice = cover(
    place(66, 69, 1.15, -16, die(a, true)) + place(135, 130, 1.07, 13, die(b, false)),
  );
  return { die, card, dice, chase, snake, chess, slap, pawn, badge, token };
}
