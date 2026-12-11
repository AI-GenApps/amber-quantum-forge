import { ROYALE_SHAPES } from "../board/pieces/royale";

export const Piece = ({
  type,
  fill,
  stroke,
  accent,
  scale,
  x,
  y,
}: {
  readonly type: number;
  readonly fill: string;
  readonly stroke: string;
  readonly accent?: string;
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}) => {
  const shape = ROYALE_SHAPES[type];
  if (shape === undefined) return null;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {shape.body.map((d) => (
        <path key={d} d={d} fill={fill} stroke={stroke} stroke-width={3} stroke-linejoin="round" />
      ))}
      {(shape.accent ?? []).map((d) => (
        <path
          key={d}
          d={d}
          fill={accent ?? stroke}
          stroke={stroke}
          stroke-width={1.2}
          stroke-linejoin="round"
        />
      ))}
    </g>
  );
};

/** Ring of lotus dots drawn around a medallion of radius `r` centred on (cx, cy). */
export const Beads = ({
  cx,
  cy,
  r,
  count,
  size,
  fill,
}: {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly count: number;
  readonly size: number;
  readonly fill: string;
}) => (
  <g>
    {Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
      return (
        <circle
          key={angle}
          cx={cx + Math.cos(angle) * r}
          cy={cy + Math.sin(angle) * r}
          r={size}
          fill={fill}
        />
      );
    })}
  </g>
);
