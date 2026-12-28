import { illustrations } from "./illustrations";
import type { studio } from "./studio";

type Kit = ReturnType<typeof studio>;
function illustration(k: Kit, source: string) {
  const { a, b, light, ink, byte, club, pop, puff, rush, place, star } = k;
  const colors: Record<string, string> = {
    a,
    b,
    w: light,
    k: ink,
    l: "none",
    s: "none",
    g: club ? "#fff1c8" : "#ffcf49",
  };
  const drawing = source
    .split("|")
    .map((part) => {
      const role = part[0] ?? "";
      const fill = colors[role];
      if (!fill) throw Error("Unknown paint " + part);
      const d = part.slice(1);
      const stroke = role === "s" ? light : ink;
      const weight = role === "l" || role === "s" ? 3 : pop ? 3.5 : club ? 1.7 : byte ? 3 : 2.5;
      const shape = d.startsWith("M")
        ? `path d="${d}"`
        : (() => {
            const [x, y, r] = d.split(",");
            return `circle cx="${x}" cy="${y}" r="${r}"`;
          })();
      return `<${shape} fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>`;
    })
    .join("");
  const motif = `<g transform="translate(-50 -50)">${drawing}</g>`;
  const shadow = motif.replaceAll(/#[a-f0-9]{6}/gi, ink);
  const shine = motif.replaceAll(/#[a-f0-9]{6}/gi, light);
  const body = pop
    ? place(3, 4, 1, 0, shadow) + place(0, 0, 1.08, 0, shine) + motif
    : rush
      ? `<g transform="skewX(-11)">${place(-5, 2, 1, 0, shadow)}${motif}</g>`
      : club
        ? place(0, 3, 1, 0, shadow) +
          motif +
          place(
            0,
            0,
            0.92,
            0,
            `<g opacity=".18">${shine.replaceAll(/fill="#[a-f0-9]{6}"/gi, 'fill="none"')}</g>`,
          )
        : puff
          ? place(0, 5, 1.04, 0, shadow) + place(0, 0, 1.09, 0, shine) + motif
          : `<g shape-rendering="crispEdges">${place(0, 4, 1, 0, shadow)}${motif}</g>`;
  const accents = rush
    ? k.path("M15 137h36M2 145h36M149 55h40M166 63h34", light, 4)
    : byte
      ? k.path("M18 18h20v6H24v14h-6ZM182 182h-20v-6h14v-14h6Z", b)
      : place(33, 38, 0.85, 0, star) + place(164, 159, 1, 0, star);
  return k.cover(accents + place(100, 97, club ? 1.53 : 1.64, pop ? -8 : puff ? 6 : 0, body));
}
export function arcade(k: Kit) {
  return Object.entries(illustrations).map(
    ([game, source]) => [game, illustration(k, source)] as const,
  );
}
