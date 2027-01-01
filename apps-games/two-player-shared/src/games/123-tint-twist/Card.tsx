import { face } from "@web-games/two-player-core/games/123-tint-twist";
import { sprite } from "../../themes/sprites";

/** The four colours, the same in every theme. Each ink reads at 4.5 to 1 or better on its fill. */
export const TINTS = [
  { fill: "#f2b705", ink: "#1d1730" },
  { fill: "#006d77", ink: "#ffffff" },
  { fill: "#b5175a", ink: "#ffffff" },
  { fill: "#2b2d6e", ink: "#ffffff" },
] as const;

const WAVE = "M-44 0q11-18 22 0t22 0t22 0t22 0";

/** Sun, Wave, Bloom and Night, each about 100 across around the origin. The shape tells them apart. */
function Figure({ color }: { color: number }) {
  if (color === 0)
    return (
      <>
        <circle r="23" />
        <path
          class="tt-stroke"
          d="M0-34V-46M0 34V46M-34 0H-46M34 0H46M-24-24L-33-33M24-24L33-33M-24 24L-33 33M24 24L33 33"
        />
      </>
    );
  if (color === 1)
    return (
      <>
        <path class="tt-stroke" transform="translate(0 -18)" d={WAVE} />
        <path class="tt-stroke" transform="translate(0 18)" d={WAVE} />
      </>
    );
  if (color === 2)
    return (
      <>
        {[0, 72, 144, 216, 288].map((turn) => (
          <ellipse key={turn} cy="-27" rx="17" ry="21" transform={`rotate(${turn})`} />
        ))}
        <circle r="11" fill={TINTS[2].fill} />
      </>
    );
  return <path d="M8-46A46 46 0 1 0 45 22A38 38 0 0 1 8-46Z" />;
}

/** A colour's shape drawn inside another picture. */
function Shape({ color, x, y, size }: { color: number; x: number; y: number; size: number }) {
  return (
    <g class="tt-shape" transform={`translate(${x} ${y}) scale(${size / 100})`}>
      <Figure color={color} />
    </g>
  );
}

/** A colour's shape on its own, in the current text colour. */
export const Mark = ({ color }: { color: number }) => (
  <svg class="tt-mark" viewBox="-50 -50 100 100" aria-hidden="true">
    <g class="tt-shape">
      <Figure color={color} />
    </g>
  </svg>
);

/** Square corners with the top right one cut. */
const PANEL = "M2 2H45L58 15V84H2Z";
const INNER = "M6 6H43.3L54 16.7V80H6Z";
/** Where an Any card's four shapes sit, around the middle of the block. */
const BLOCK = [
  [-10, -10],
  [10, -10],
  [-10, 10],
  [10, 10],
] as const;
const SPIRAL = [
  [50, 33],
  [63, 50],
  [50, 67],
  [37, 50],
];

/** One face-up card, drawn here so that every theme shows the same colours. */
export function Face({ card }: { card: number }) {
  const { kind, color, value } = face(card);
  const tint = color === null ? null : TINTS[color as 0];
  const ink = tint?.ink ?? "#1d1730";
  return (
    <svg class="tt-face" viewBox="0 0 60 86" aria-hidden="true">
      <path class="tt-edge" d={PANEL} />
      <path d={INNER} fill={tint?.fill ?? "#f6e7c1"} />
      {color === null ? (
        <>
          {kind === "any3" && (
            <text class="tt-big" x="23" y="31" fill={ink}>
              +3
            </text>
          )}
          {BLOCK.map(([dx, dy], i) => {
            const x = 30 + dx,
              y = (kind === "any3" ? 55 : 43) + dy;
            return (
              <g key={TINTS[i]?.fill} style={{ color: TINTS[i]?.ink }}>
                <circle cx={x} cy={y} r="9.4" fill={TINTS[i]?.fill} />
                <Shape color={i} x={x} y={y} size={13} />
              </g>
            );
          })}
        </>
      ) : (
        <g fill={ink} style={{ color: ink }}>
          {kind === "number" ? (
            <text class="tt-number" x="17" y="34">
              {value}
            </text>
          ) : kind === "add2" ? (
            <text class="tt-number" x="24" y="33">
              +2
            </text>
          ) : (
            <path
              class="tt-sign"
              d={
                kind === "skip"
                  ? // A hop over a dot.
                    "M11 30C13 8 34 8 36 28M29 23l7 7l5-9M22 28h1"
                  : // A turn back.
                    "M13 34V20a9 9 0 0 1 18 0v11M25 26l6 7l6-7"
              }
            />
          )}
          <Shape color={color} x={32} y={58} size={34} />
        </g>
      )}
    </svg>
  );
}

/** A face-down card: the theme's picture, or one drawn here. */
export function Back() {
  const art = sprite("123-tint-twist", "back");
  return art ? (
    <img class="tt-back" src={art} alt="" />
  ) : (
    <svg class="tt-back" viewBox="20 7 60 86" aria-hidden="true">
      <path class="tt-edge" d="M22 9H65L78 22V91H22Z" />
      <path d="M26 13H63.3L74 23.7V87H26Z" fill="#2b2d6e" />
      {[0, 1, 2, 3].map((color) => (
        <g key={color} style={{ color: TINTS[color]?.fill }}>
          <Shape
            color={color}
            x={SPIRAL[color]?.[0] ?? 50}
            y={SPIRAL[color]?.[1] ?? 50}
            size={15}
          />
        </g>
      ))}
    </svg>
  );
}
