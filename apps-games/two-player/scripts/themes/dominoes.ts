import type { studio } from "./studio";

/** An ivory domino on a slant, five and three, over a second tile that shows only its back. */
export function dominoes(k: ReturnType<typeof studio>) {
  const { a, b, light, ink, place, material, cover, disc, path, star } = k;
  const { pop, rush, club, puff, byte } = k;
  const ivory = club ? "#f7e4bb" : byte ? "#fff2b0" : "#fffbee";
  const round = rush ? 7 : club ? 13 : puff ? 30 : 16;
  const edge = (w: number) => `stroke="${ink}" stroke-width="${w}"`;
  const body = (paint: string) =>
    byte
      ? path("M-34 -76H34V-68H42V68H34V76H-34V68H-42V-68H-34Z", paint)
      : `<rect x="-42" y="-76" width="84" height="152" rx="${round}" fill="${paint}" ${edge(pop ? 8 : club ? 3 : 4)}/>`;
  const pip = (x: number, y: number) =>
    byte
      ? path(`M${x - 8} ${y - 8}h16v16h-16z`, ink)
      : puff
        ? disc(x, y, 10, ink) + disc(x - 3, y - 3, 3, light)
        : disc(x, y, pop ? 10 : 9, ink);
  const five = [
    [-21, -57],
    [21, -57],
    [0, -37],
    [-21, -17],
    [21, -17],
  ];
  const three = [
    [-21, 17],
    [0, 37],
    [21, 57],
  ];
  const face =
    body(ivory) +
    path("M-28 0H28", club ? "#9a7446" : ink, byte ? 8 : 5) +
    (club ? disc(0, 0, 6, "#b98b45") : "") +
    [...five, ...three].map(([x, y]) => pip(x as number, y as number)).join("");
  const back = (paint: string) =>
    body(paint) +
    (byte
      ? path("M-26 -60H26V60H-26Z", ink) + path("M-18 -52H18V52H-18Z", paint)
      : `<rect x="-31" y="-65" width="62" height="130" rx="${round / 2}" fill="none" stroke="${light}" stroke-width="4"/>`) +
    place(0, 0, puff ? 2 : 1.7, 0, star);
  const speed = rush
    ? path("M8 150h54M2 166h80M18 182h48", a, 7) + path("M10 136h30", light, 5)
    : "";
  return {
    cover: cover(
      speed +
        place(70, 88, 0.92, club ? -30 : rush ? 24 : -22, material(back(b))) +
        place(122, 105, 1.04, rush ? 34 : club ? 12 : 17, material(face)) +
        place(170, 34, puff ? 1.4 : 1, 0, star) +
        place(34, 170, 0.9, 0, star),
    ),
    back: k.tile(place(0, 1, 0.6, 0, back(a))),
  };
}
