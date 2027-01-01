import type { Seat } from "@web-games/two-player-core";
import { type BloomLayout, CELLS, cellCentre, SIZE, STEPS } from "./geometry";
import { text } from "./messages";
import { Rosette } from "./Rosette";
import type { Picture } from "./replay";

export interface BoardProps {
  picture: Picture;
  layout: BloomLayout;
  /** Cells of this seat that may be tapped (lit softly). */
  tappable: ReadonlySet<number>;
  /** Cells bursting in the step on show. */
  burst: readonly number[];
  /** The mover's colour for the petals that fly out of a burst. */
  mover: Seat;
  /** The cell that was tapped last, to pop. */
  last: number | null;
  /** The cell that refused a tap, to shake. */
  refused: number | null;
  animate: boolean;
  testId: string;
}

/** The whole board of one seat: rounded tiles, rosettes, a soft glow on the seat's own cells, bursts. */
export function Board({
  picture,
  layout,
  tappable,
  burst,
  mover,
  last,
  refused,
  animate,
  testId,
}: BoardProps) {
  const { cell } = layout;
  const r = cell * 0.4;
  const cells = Array.from({ length: CELLS }, (_, index) => index);
  return (
    <svg
      class="bd-board"
      data-testid={testId}
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label={text.board}
    >
      <rect
        class="bd-frame"
        x={layout.left - 7}
        y={layout.boardTop - 7}
        width={SIZE * cell + 14}
        height={SIZE * cell + 14}
        rx={16}
      />
      {cells.map((index) => {
        const c = cellCentre(layout, index);
        const owner = picture.owner[index] ?? null;
        const dots = picture.dots[index] ?? 0;
        const classes = [
          "bd-tile",
          owner ? `bd-tile--${owner}` : "",
          tappable.has(index) ? "bd-tile--mine" : "",
          dots >= 3 && owner ? "bd-tile--ripe" : "",
          refused === index ? "bd-tile--refused" : "",
          animate && last === index ? "bd-tile--pop" : "",
        ];
        return (
          <g
            key={index}
            transform={`translate(${c.x} ${c.y})`}
            data-testid={`${testId}-cell-${index}`}
            data-owner={owner ?? "none"}
            data-dots={dots}
          >
            <g class={classes.filter(Boolean).join(" ")}>
              <rect
                x={-cell / 2 + 3}
                y={-cell / 2 + 3}
                width={cell - 6}
                height={cell - 6}
                rx={12}
              />
              {owner && <Rosette seat={owner} dots={dots} r={r} />}
            </g>
          </g>
        );
      })}
      {animate &&
        burst.map((index) => {
          const c = cellCentre(layout, index);
          return (
            <g
              key={`burst-${index}`}
              transform={`translate(${c.x} ${c.y})`}
              data-testid={`${testId}-burst-${index}`}
            >
              {STEPS.map(([dx, dy]) => (
                <g
                  key={`${dx},${dy}`}
                  class="bd-flyer"
                  style={{ "--tx": `${dx * cell}px`, "--ty": `${dy * cell}px` }}
                >
                  <ellipse
                    class={`bd-petal bd-petal--${mover}`}
                    rx={r * 0.24}
                    ry={r * 0.36}
                    transform={dx === 0 ? undefined : "rotate(90)"}
                  />
                </g>
              ))}
            </g>
          );
        })}
    </svg>
  );
}
