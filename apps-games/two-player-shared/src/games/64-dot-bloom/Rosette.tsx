import { sprite } from "../../themes/sprites";

/** Angles of the petals for 1 to 4 dots, in degrees clockwise from the top. */
const ANGLES: readonly (readonly number[])[] = [
  [],
  [0],
  [0, 180],
  [0, 120, 240],
  [0, 90, 180, 270],
];

export interface RosetteProps {
  seat: "p1" | "p2";
  dots: number;
  r: number;
}

/** Red petals are round, Blue petals are pointed, so the owner shows in shape as well as colour. */
function Petal({ seat, r }: { seat: "p1" | "p2"; r: number }) {
  const href = sprite("64-dot-bloom", seat);
  if (href) return <image href={href} x={-r * 0.5} y={-r * 1.02} width={r} height={r} />;
  return seat === "p1" ? (
    <ellipse class="bd-petal bd-petal--p1" cx={0} cy={-r * 0.52} rx={r * 0.27} ry={r * 0.4} />
  ) : (
    <path
      class="bd-petal bd-petal--p2"
      d={`M0 ${-r * 0.98}Q${r * 0.36} ${-r * 0.5} 0 ${-r * 0.1}Q${-r * 0.36} ${-r * 0.5} 0 ${-r * 0.98}Z`}
    />
  );
}

/** A cell's flower: one petal per dot around a butter heart. */
export function Rosette({ seat, dots, r }: RosetteProps) {
  const angles = ANGLES[Math.min(dots, 4)] ?? [];
  if (angles.length === 0) return null;
  return (
    <>
      {angles.map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <Petal seat={seat} r={r} />
        </g>
      ))}
      <circle class="bd-heart" r={r * 0.17} />
    </>
  );
}
