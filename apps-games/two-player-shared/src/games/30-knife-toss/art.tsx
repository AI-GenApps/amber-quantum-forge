import { PALETTE } from "../../theme";

export const KNIFE = {
  seat: { p1: PALETTE.coral, p2: "#4F9DFF" },
  field: "#0F3B44",
  fieldDark: "#0B2D35",
  bark: "#6E452B",
  wood: "#8A5A3B",
  ring: "#A8744B",
  heart: "#E8B96A",
  steel: "#D5DDE8",
  steelDark: "#8C97AE",
  dull: "#5E6B85",
  stuck: "#52D6A0",
  lost: "#3A3F66",
  splinter: "#C99865",
} as const;

export interface LogArtProps {
  radius: number;
  /** Degrees the log has turned, as the seat sees it. */
  spin: number;
}

/** The log: bark, growth rings and a butter heartwood. Rotating it shows the spin. */
export function LogArt({ radius, spin }: LogArtProps) {
  return (
    <g data-testid="log-art" transform={`rotate(${(-spin).toFixed(2)})`}>
      <circle r={radius} fill={KNIFE.bark} />
      <circle r={radius * 0.93} fill={KNIFE.wood} />
      {[0.76, 0.58, 0.4].map((k) => (
        <circle
          key={k}
          r={radius * k}
          fill="none"
          stroke={KNIFE.ring}
          stroke-width={radius * 0.035}
        />
      ))}
      <circle r={radius * 0.22} fill={KNIFE.heart} />
      <path
        d={`M0 0L${radius * 0.62} ${-radius * 0.1}M0 0L${-radius * 0.35} ${radius * 0.52}`}
        stroke={KNIFE.bark}
        stroke-width={radius * 0.03}
        stroke-linecap="round"
        opacity={0.7}
      />
      <circle cx={radius * 0.5} cy={radius * 0.46} r={radius * 0.05} fill={KNIFE.bark} />
    </g>
  );
}

export interface BladeArtProps {
  length: number;
  /** Colour of the rounded grip: a seat colour, or a dull tone for an obstacle. */
  grip: string;
  dim?: boolean;
}

/** A slim blade with its tip at the origin and the rounded grip running out along +x. */
export function BladeArt({ length, grip, dim = false }: BladeArtProps) {
  const blade = length * 0.45;
  return (
    <g opacity={dim ? 0.35 : 1}>
      <path
        d={`M0 0L${blade * 0.35} ${-length * 0.07}L${blade} ${-length * 0.07}L${blade} ${length * 0.07}L${blade * 0.35} ${length * 0.07}Z`}
        fill={KNIFE.steel}
        stroke={KNIFE.steelDark}
        stroke-width={1}
      />
      <rect
        x={blade}
        y={-length * 0.1}
        width={length * 0.1}
        height={length * 0.2}
        rx={length * 0.04}
        fill={KNIFE.steelDark}
      />
      <rect
        x={blade + length * 0.1}
        y={-length * 0.075}
        width={length - blade - length * 0.1}
        height={length * 0.15}
        rx={length * 0.075}
        fill={grip}
      />
    </g>
  );
}

/** A splinter burst when the log splits: short chips flying out from the centre. */
export function Splinters({ radius, age }: { radius: number; age: number }) {
  const t = Math.min(1, age / 28);
  return (
    <g data-testid="log-splinters" opacity={1 - t}>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.3;
        const d = radius * (0.5 + t * 1.1);
        return (
          <rect
            key={a}
            x={Math.cos(a) * d - 4}
            y={Math.sin(a) * d - 1.5}
            width={8}
            height={3}
            rx={1.5}
            fill={i % 2 === 0 ? KNIFE.splinter : KNIFE.heart}
            transform={`rotate(${(a * 180) / Math.PI + t * 160} ${Math.cos(a) * d} ${Math.sin(a) * d})`}
          />
        );
      })}
    </g>
  );
}
