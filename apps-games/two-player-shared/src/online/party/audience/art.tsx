import type { Audience } from "@repo/duo-protocol/tv";
import { DieFace } from "../../../kits/card/DieFace";
import { boardText } from "./messages/board";
export type View<T extends Audience["game"]> = Extract<Audience, { game: T }>;
export const seats = ["p1", "p2"] as const;
type Side = (typeof seats)[number];
export const ink = "#201a35",
  gold = "#ffcd35",
  paper = "#fff9eb",
  tile = "#393d70";
export const color = { p1: "#ff7365", p2: "#69baff" };
export function token(side: Side, x: number, y: number, r: number, last = false) {
  return (
    <g transform={`translate(${x} ${y})`} data-owner={side}>
      <circle r={r} fill={color[side]} stroke={last ? gold : ink} stroke-width={last ? 5 : 2} />
      <circle r={r * 0.72} fill={ink} />
      {side === "p1" ? (
        <circle r={r * 0.34} fill={paper} />
      ) : (
        <circle r={r * 0.44} fill="none" stroke={paper} stroke-width={r * 0.17} />
      )}
    </g>
  );
}
export function label(
  x: number,
  y: number,
  value: string | number,
  size = 25,
  fill = paper,
  max = 600,
) {
  const text = Array.from(String(value));
  return (
    <text x={x} y={y} font-size={size} fill={fill} text-anchor="middle" font-weight="800">
      {text.length * size * 0.7 > max
        ? text.slice(0, Math.floor(max / size / 0.7) - 1).join("") + "…"
        : text.join("")}
    </text>
  );
}
export function dice(
  values: number[],
  y: number,
  held: boolean[] = [],
  changed: number | null = null,
) {
  const size = 72;
  return values.map((value, i) => (
    <g
      key={i}
      transform={`translate(${300 - values.length * 44 + i * 88 + 8} ${y})`}
      data-die={value}
      data-held={!!held[i]}
    >
      {changed === i && <rect x="-2" y="-2" width="76" height="76" rx="14" fill={gold} />}
      <DieFace value={value} size={size} held={held[i] ?? false} />
      {held[i] && label(36, 94, boardText.held, 22, gold)}
    </g>
  ));
}
