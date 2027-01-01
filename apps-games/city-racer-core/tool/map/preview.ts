/** A top view of the finished map as SVG, north up, to check it by eye. */
import type { CityMap, SurfaceKind } from "../../src/map/format";

const COLOURS: Record<SurfaceKind, string> = {
  paving: "#b9a698",
  park: "#7e9a4e",
  pier: "#a07c55",
  road: "#4a4654",
  kerb: "#f4e6d2",
  marking: "#f3e3c8",
  shade: "#1b1f4a",
};

export function preview(map: CityMap): string {
  const [minX, minZ, maxX, maxZ] = map.bounds;
  const width = maxX - minX;
  const height = maxZ - minZ;
  const pairs = (xz: number[]) =>
    xz.flatMap((v, i) => (i % 2 === 0 ? [`${v},${xz[i + 1]}`] : [])).join(" ");
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minZ} ${width} ${height}" width="${width / 90}" height="${height / 90}">`,
    `<rect x="${minX}" y="${minZ}" width="${width}" height="${height}" fill="#2f6f7e"/>`,
  ];
  for (const kind of Object.keys(COLOURS) as SurfaceKind[]) {
    const { xz, tri } = map.surfaces[kind];
    let d = "";
    for (let i = 0; i < tri.length; i += 3) {
      const corner = (k: number) => {
        const v = tri[i + k] ?? 0;
        return `${xz[v * 2]},${xz[v * 2 + 1]}`;
      };
      d += `M${corner(0)}L${corner(1)}L${corner(2)}Z`;
    }
    out.push(`<path d="${d}" fill="${COLOURS[kind]}" opacity="${kind === "shade" ? 0.35 : 1}"/>`);
  }
  for (const b of map.buildings) {
    const rings = [b.ring, ...(b.holes ?? [])].map((r) => `M${pairs(r)}Z`).join("");
    const light = 80 - Math.min(45, b.height / 300);
    const fill = b.landmark ? "#d0603a" : `hsl(30,20%,${light}%)`;
    out.push(`<path d="${rings}" fill="${fill}" stroke="#3a2f2f" stroke-width="30"/>`);
  }
  for (const line of map.shore)
    out.push(`<polyline points="${pairs(line)}" fill="none" stroke="#fff" stroke-width="150"/>`);
  for (const deck of map.decks) {
    const xz = deck.line.filter((_, i) => i % 3 !== 1);
    out.push(
      `<polyline points="${pairs(xz)}" fill="none" stroke="#9cc7ad" stroke-width="${deck.width}" opacity="0.6"/>`,
    );
    for (let i = 0; i < deck.pillars.length; i += 2)
      out.push(`<circle cx="${deck.pillars[i]}" cy="${deck.pillars[i + 1]}" r="80" fill="#246"/>`);
  }
  for (let i = 0; i < map.trees.length; i += 3)
    out.push(
      `<circle cx="${map.trees[i]}" cy="${map.trees[i + 1]}" r="${(map.trees[i + 2] ?? 100) * 2}" fill="#c98b3b"/>`,
    );
  for (let i = 0; i < map.lamps.length; i += 2)
    out.push(`<circle cx="${map.lamps[i]}" cy="${map.lamps[i + 1]}" r="120" fill="#ff0"/>`);

  const c = map.circuit;
  const n = c.line.length / 2;
  const point = (i: number, side: number): [number, number] => {
    const at = (k: number, axis: number) => c.line[(((k % n) + n) % n) * 2 + axis] ?? 0;
    const dx = at(i + 1, 0) - at(i - 1, 0);
    const dz = at(i + 1, 1) - at(i - 1, 1);
    const length = Math.hypot(dx, dz) || 1;
    const w = side === 0 ? 0 : side > 0 ? (c.left[i] ?? 0) : -(c.right[i] ?? 0);
    return [at(i, 0) + (dz / length) * w, at(i, 1) - (dx / length) * w];
  };
  for (const [side, colour] of [
    [1, "#ff5a36"],
    [-1, "#ff5a36"],
    [0, "#5fd0a5"],
  ] as const) {
    const points = Array.from({ length: n }, (_, i) => point(i, side).join(","));
    out.push(
      `<polygon points="${points.join(" ")}" fill="none" stroke="${colour}" stroke-width="90"/>`,
    );
  }
  for (const [k, i] of c.checkpoints.entries()) {
    const [a, b] = [point(i, 1), point(i, -1)];
    out.push(`<path d="M${a}L${b}" stroke="#ff0" stroke-width="200"/>`);
    out.push(`<text x="${a[0]}" y="${a[1]}" font-size="2200" fill="#ff0">${k}</text>`);
  }
  const label = (x: number, z: number, text: string) =>
    out.push(
      `<text x="${x}" y="${z}" font-size="1600" font-family="sans-serif" fill="#fff" stroke="#000" stroke-width="250" paint-order="stroke">${text}</text>`,
    );
  const named = new Set<string>();
  for (const s of map.streets) {
    const middle = Math.floor(s.line.length / 4) * 2;
    if (s.name && !named.has(s.name) && s.line.length >= 4) {
      named.add(s.name);
      label(s.line[middle] ?? 0, s.line[middle + 1] ?? 0, s.name);
    }
  }
  out.push("</svg>");
  return out.join("\n");
}
