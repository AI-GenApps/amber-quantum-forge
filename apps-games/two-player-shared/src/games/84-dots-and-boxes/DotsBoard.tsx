import type { Point, Seat } from "@web-games/two-player-core";
import type { DotsView } from "@web-games/two-player-core/games/84-dots-and-boxes";
import { fill } from "../../i18n";
import { sprite } from "../../themes/sprites";
import {
  BOX_COUNT,
  BOXES,
  boxCentre,
  boxLines,
  DOTS,
  type DotsLayout,
  dotPoint,
  LINE_COUNT,
  lineEnds,
} from "./layout";
import { text } from "./messages";

const SEAT_COLOUR: Readonly<Record<Seat, { line: string; tint: string; edge: string }>> = {
  p1: { line: "#ff6b57", tint: "rgba(255, 107, 87, 0.34)", edge: "#b83a28" },
  p2: { line: "#4f9dff", tint: "rgba(79, 157, 255, 0.34)", edge: "#2766b8" },
};

/** The owner's mark in a completed box: a cross for Red, a ring for Blue, so it reads without colour. */
function BoxGlyph({ seat, cx, cy, size }: { seat: Seat; cx: number; cy: number; size: number }) {
  const href = sprite("84-dots-and-boxes", seat);
  if (href)
    return (
      <image
        href={href}
        x={cx - size * 0.35}
        y={cy - size * 0.35}
        width={size * 0.7}
        height={size * 0.7}
      />
    );
  const colour = SEAT_COLOUR[seat].line;
  const r = size * 0.22;
  if (seat === "p1") {
    return (
      <path
        d={`M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}`}
        fill="none"
        stroke={colour}
        stroke-width={size * 0.1}
        stroke-linecap="round"
      />
    );
  }
  return <circle cx={cx} cy={cy} r={r} fill="none" stroke={colour} stroke-width={size * 0.1} />;
}

/** A small triangle on the open side of a three-sided box, pointing into the box. */
const notchPath = (layout: DotsLayout, line: number, centre: Point): string => {
  const [a, b] = lineEnds(layout, line);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const inward = { x: Math.sign(centre.x - mx), y: Math.sign(centre.y - my) };
  const across = { x: inward.y === 0 ? 0 : 1, y: inward.x === 0 ? 0 : 1 };
  const reach = Math.max(8, layout.spacing * 0.2);
  const half = reach * 0.8;
  return `M${mx + across.x * half} ${my + across.y * half}L${mx - across.x * half} ${my - across.y * half}L${mx + inward.x * reach} ${my + inward.y * reach}Z`;
};

export interface DotsBoardProps {
  view: DotsView;
  layout: DotsLayout;
  seat: Seat;
  /** The undrawn line the finger would draw, drawn as a thick preview in the seat's colour. */
  preview: number | null;
  animate: boolean;
}

/** The dot grid for one seat: boxes, tracks, drawn lines, the preview, then the dots on top. */
export function DotsBoard({ view, layout, seat, preview, animate }: DotsBoardProps) {
  const { spacing } = layout;
  const thick = Math.max(6, spacing * 0.15);
  const lines = Array.from({ length: LINE_COUNT }, (_, line) => line);
  const justDone = new Set(view.completed);
  const boxes = Array.from({ length: BOX_COUNT }, (_, box) => box);
  const dots = Array.from({ length: DOTS * DOTS }, (_, i) => ({
    x: i % DOTS,
    y: Math.floor(i / DOTS),
  }));

  return (
    <svg
      class="dab-board"
      data-testid={`dab-board-${seat}`}
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label={fill(text.grid, { red: view.score.p1, blue: view.score.p2 })}
    >
      <rect
        class="dab-slab"
        x={layout.left - 16}
        y={layout.top - 16}
        width={spacing * BOXES + 32}
        height={spacing * BOXES + 32}
        rx={18}
      />
      {boxes.map((box) => {
        const owner = view.owners[box] ?? null;
        const centre = boxCentre(layout, box);
        const open = (view.sides[box] ?? 0) === 3 && owner === null;
        return (
          <g
            key={`${box}-${owner ?? "open"}`}
            data-testid={`dab-box-${seat}-${box}`}
            data-owner={owner ?? undefined}
            data-sides={view.sides[box] ?? 0}
            class={owner !== null && animate && justDone.has(box) ? "dab-claim" : undefined}
          >
            {owner === null ? null : (
              <>
                <rect
                  x={centre.x - spacing / 2 + 4}
                  y={centre.y - spacing / 2 + 4}
                  width={spacing - 8}
                  height={spacing - 8}
                  rx={8}
                  fill={SEAT_COLOUR[owner].tint}
                />
                <BoxGlyph seat={owner} cx={centre.x} cy={centre.y} size={spacing} />
              </>
            )}
            {open
              ? boxLines(box)
                  .filter((line) => view.lines[line] === null)
                  .map((line) => {
                    return (
                      <path
                        key={line}
                        class="dab-notch"
                        data-testid={`dab-notch-${seat}-${box}`}
                        d={notchPath(layout, line, centre)}
                      />
                    );
                  })
              : null}
          </g>
        );
      })}
      {lines.map((line) => {
        const [a, b] = lineEnds(layout, line);
        const drawer = view.lines[line] ?? null;
        if (drawer === null) {
          return (
            <line
              key={line}
              class="dab-track"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke-width={Math.max(3, thick * 0.4)}
            />
          );
        }
        const fresh = animate && view.last === line;
        return (
          <line
            key={`${line}-drawn`}
            class={`dab-line dab-line--${drawer}${fresh ? " dab-line--fresh" : ""}`}
            data-testid={`dab-line-${seat}-${line}-drawn`}
            data-drawer={drawer}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={SEAT_COLOUR[drawer].line}
            stroke-width={thick}
          />
        );
      })}
      {preview === null ? null : (
        <line
          class="dab-preview"
          data-testid={`dab-preview-${seat}`}
          data-line={preview}
          x1={lineEnds(layout, preview)[0].x}
          y1={lineEnds(layout, preview)[0].y}
          x2={lineEnds(layout, preview)[1].x}
          y2={lineEnds(layout, preview)[1].y}
          stroke={SEAT_COLOUR[seat].line}
          stroke-width={thick * 1.25}
        />
      )}
      {dots.map((dot) => {
        const at = dotPoint(layout, dot);
        return (
          <circle
            key={`${dot.x}-${dot.y}`}
            class="dab-dot"
            cx={at.x}
            cy={at.y}
            r={Math.max(4, spacing * 0.085)}
          />
        );
      })}
    </svg>
  );
}
