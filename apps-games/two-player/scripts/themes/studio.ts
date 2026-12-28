import type { ThemeId } from "../../../two-player-shared/src/themes/registry";

const repeat = (n: number, paint: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => paint(i)).join("");
export function studio(id: ThemeId) {
  const pop = id === "pop",
    rush = id === "rush",
    club = id === "club",
    puff = id === "puff",
    byte = id === "byte";
  const [bg, a, b, ink, light] = (
    {
      pop: ["#ffdb54", "#ff5839", "#4e69ff", "#221932", "#fff8df"],
      rush: ["#171d26", "#c4ff24", "#55c7ff", "#101318", "#f6f7fc"],
      club: ["#174a39", "#edaa65", "#a5d6b7", "#2a2119", "#f6d590"],
      puff: ["#dad8ff", "#fc86ab", "#69adff", "#50416f", "#fffaff"],
      byte: ["#301b66", "#ff618c", "#42f9dc", "#120d2b", "#fff2b0"],
    } as const
  )[id];
  const path = (d: string, c: string = ink, w = 0) =>
    `<path d="${d}" ${w ? `stroke="${c}" stroke-width="${w}" fill="none"` : `fill="${c}"`}/>`;
  const disc = (x: number, y: number, r: number, c: string) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const place = (x: number, y: number, k: number, angle: number, body: string) =>
    `<g transform="translate(${x} ${y}) rotate(${byte ? 0 : angle}) scale(${k})">${body}</g>`;
  const sprite = (rows: string[], c: string) =>
    path(
      rows
        .map((s, i) =>
          [...s]
            .map((v, j) => (v === "1" ? `M${j * 10 - 35} ${i * 10 - 35}h10v10h-10z` : ""))
            .join(""),
        )
        .join(""),
      c,
    );
  const eyes =
    disc(-9, -7, 9, light) +
    disc(9, -7, 9, light) +
    disc(-7, -5, 4, ink) +
    disc(11, -5, 4, ink) +
    path("M-6 7q6 8 12 0", ink, 3);
  const star = path("M0 -13L3 -3L13 0L3 3L0 13L-3 3L-13 0L-3 -3Z", light);
  const floor = pop
    ? path(
        "M-20 142L38 102L-10 42L61 59L65 -8L106 48L164 -20L142 66L216 38L165 99L221 134L144 132L163 209L106 160L38 211L61 139Z",
        light,
      ) + repeat(18, (i) => disc((i * 47) % 200, (i * i * 17) % 200, 2, ink))
    : rush
      ? repeat(12, (i) =>
          path(`M${i * 24 - 100} 218l115 -238`, i % 2 ? a : b, i % 3 ? 1 : 6),
        ).replaceAll("stroke=", 'opacity=".36" stroke=')
      : club
        ? repeat(3, (i) =>
            path(
              `M100 ${5 + i * 5}a${95 - i * 5} ${95 - i * 5} 0 1 1 -0.1 0`,
              light,
              i === 1 ? 2 : 0.6,
            ),
          ) + path("M10 100h180M100 10v180", light, 1)
        : puff
          ? repeat(
              12,
              (i) =>
                disc((i * 39) % 201, (i * i * 16) % 200, 4 + i, "#ffffff66") +
                disc(((i * 39) % 201) - 2, ((i * i * 16) % 200) - 2, 2, light),
            )
          : repeat(26, (i) => path(`M${(i * 42) % 200} ${(i * i * 13) % 200}h4v4h-4z`, light)) +
            repeat(13, (i) => path(`M${i * 16} 210v-${24 + ((i * 24) % 56)}h16V210z`, "#583da3"));
  function material(body: string) {
    return (
      place(0, byte ? 6 : 5, 1, 0, `<g opacity=".5">${body.replace(/#[a-f0-9]{6}/gi, ink)}</g>`) +
      body
    );
  }
  function mark(cross: boolean) {
    const c = cross ? a : b;
    if (byte)
      return material(
        sprite(
          cross
            ? ["1100011", "1110111", "0111110", "0011100", "0111110", "1110111", "1100011"]
            : ["0111110", "1111111", "1100011", "1100011", "1100011", "1111111", "0111110"],
          c,
        ),
      );
    const form = (color: string, w: number) =>
      path(cross ? "M-23 -23L23 23M23 -23L-23 23" : "M0 -27a27 27 0 1 1 -.1 0", color, w);
    if (club)
      return material(
        disc(0, 0, 43, ink) +
          disc(0, 0, 40, c) +
          disc(0, 0, 35, ink) +
          disc(0, 0, 33, c) +
          form(ink, 8),
      );
    if (rush) return '<g transform="skewX(-11)">' + form(c, 16) + path("M-46 6h92", bg, 3) + "</g>";
    return material(
      form(pop ? ink : light, 27) +
        form(c, 19) +
        (pop ? eyes : place(0, -4, 1, 0, form("#ffffff80", 4))),
    );
  }
  function paddle(c: string) {
    if (byte)
      return material(
        sprite(["0011100", "0111110", "1111111", "1111111", "1111111", "0111110", "0011100"], c) +
          path("M-15 -15h30v30h-30z", ink) +
          path("M-10 -10h20v20h-20z", c),
      );
    return material(
      disc(0, 0, 40, ink) +
        disc(0, 0, 36, c) +
        disc(0, 1, club ? 31 : 26, ink) +
        disc(0, -3, club ? 29 : 22, c) +
        (pop
          ? eyes
          : rush
            ? path("M-10 -10l12 10l-12 10M2 -10l12 10l-12 10", ink, 5)
            : club
              ? star
              : path("M-16 -10q5 -10 18 -9", light, 5)),
    );
  }
  const cover = (body: string) => svg(200, path("M0 0H200V200H0Z", bg) + floor + body);
  function svg(size: number, body: string) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" stroke-linecap="${rush || byte ? "square" : "round"}" stroke-linejoin="${byte ? "miter" : "round"}">${body}</svg>\n`;
  }
  const tile = (body: string) => svg(100, place(50, 49, 1, 0, body));
  const tic = cover(
    place(58, club ? 100 : 67, 1, -12, mark(true)) +
      place(143, club ? 100 : 132, 1, 14, mark(false)) +
      place(154, 39, 1, 0, star) +
      place(42, 160, 1, 0, star),
  );
  const hockey = cover(
    path("M9 168L191 32", light, 3) +
      path("M65 150l60 -85M75 160l64 -89", ink, 5) +
      place(56, 58, 1.08, -14, paddle(a)) +
      place(145, 144, 1.08, 13, paddle(b)) +
      disc(137, 58, 20, ink) +
      disc(137, 55, 14, light) +
      disc(137, 55, 9, ink),
  );
  return {
    a,
    b,
    bg,
    ink,
    light,
    pop,
    rush,
    club,
    puff,
    byte,
    place,
    material,
    star,
    eyes,
    disc,
    path,
    cover,
    tile,
    sprite,
    tic,
    hockey,
    mark,
    paddle,
  };
}
