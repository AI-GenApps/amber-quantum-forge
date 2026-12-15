import { COIN_RADIUS, WHEEL_RADIUS } from "@web-games/two-player-core/games/49-rocket-barrage";
import { type FieldLayout, RAIL, STARS, toPixels } from "./geometry";

/** The night field: deep indigo, a scatter of stars, side walls and a dotted rail at each end. */
export function SkyArt({ layout }: { layout: FieldLayout }) {
  const { left, top, width, height, scale } = layout;
  const rails = [12, 148];
  return (
    <g data-testid="rocket-field">
      <rect class="rb-sky" x={left} y={top} width={width} height={height} rx={8} />
      {STARS.map((star) => (
        <circle
          key={`${star.x}-${star.y}`}
          class="rb-star"
          cx={left + star.x * scale}
          cy={top + star.y * scale}
          r={star.r * scale * 0.5}
        />
      ))}
      <line class="rb-wall" x1={left} y1={top + 4} x2={left} y2={top + height - 4} />
      <line
        class="rb-wall"
        x1={left + width}
        y1={top + 4}
        x2={left + width}
        y2={top + height - 4}
      />
      {rails.map((y) => {
        const a = toPixels(layout, RAIL.from, y);
        const b = toPixels(layout, RAIL.to, y);
        return <line key={y} class="rb-rail" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
      })}
    </g>
  );
}

const hexPoints = (radius: number): string =>
  Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i + Math.PI / 6;
    return `${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ");

/** A rocket: striped body in the owner's colour, a pointed cap, two fins and a short spark trail. */
export function RocketArt({
  scale,
  own,
  trail = true,
}: {
  scale: number;
  own: boolean;
  trail?: boolean;
}) {
  const s = scale;
  return (
    <g class={own ? "rb-rocket rb-rocket--own" : "rb-rocket rb-rocket--rival"}>
      {trail ? (
        <path class="rb-spark" d={`M${-1.2 * s} ${5 * s}L0 ${11 * s}L${1.2 * s} ${5 * s}`} />
      ) : null}
      <path class="rb-fin" d={`M${-1.3 * s} ${3 * s}L${-3 * s} ${6 * s}L${-1.3 * s} ${5 * s}Z`} />
      <path class="rb-fin" d={`M${1.3 * s} ${3 * s}L${3 * s} ${6 * s}L${1.3 * s} ${5 * s}Z`} />
      <rect class="rb-body" x={-1.5 * s} y={-3 * s} width={3 * s} height={8.4 * s} rx={0.6 * s} />
      <rect class="rb-band" x={-1.5 * s} y={0.2 * s} width={3 * s} height={1.5 * s} />
      <rect class="rb-band" x={-1.5 * s} y={3.4 * s} width={3 * s} height={1.2 * s} />
      <path class="rb-cap" d={`M${-1.5 * s} ${-3 * s}L0 ${-7 * s}L${1.5 * s} ${-3 * s}Z`} />
    </g>
  );
}

/** A launcher: a spoked hexagonal wheel in warm wood with a rim ring in the seat colour. */
export function WheelArt({
  cx,
  cy,
  scale,
  own,
  spin,
  flash,
}: {
  cx: number;
  cy: number;
  scale: number;
  own: boolean;
  spin: number;
  flash: boolean;
}) {
  const r = WHEEL_RADIUS * scale;
  return (
    <g
      transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}
      data-flash={flash ? "true" : "false"}
    >
      <circle class={own ? "rb-rim rb-rim--own" : "rb-rim rb-rim--rival"} r={r + 2.5} />
      <g transform={`rotate(${spin.toFixed(1)})`}>
        <polygon class={flash ? "rb-wheel rb-wheel--hot" : "rb-wheel"} points={hexPoints(r)} />
        {[0, 60, 120].map((angle) => (
          <line
            key={angle}
            class="rb-spoke"
            x1={0}
            y1={-r * 0.82}
            x2={0}
            y2={r * 0.82}
            transform={`rotate(${angle})`}
          />
        ))}
        <circle class="rb-hub" r={r * 0.24} />
      </g>
    </g>
  );
}

/** A ring round the wheel that fills while the launcher reloads. */
export function ReloadRing({
  cx,
  cy,
  radius,
  share,
  testid,
}: {
  cx: number;
  cy: number;
  radius: number;
  share: number;
  testid: string;
}) {
  return (
    <g
      data-testid={testid}
      data-share={share.toFixed(2)}
      transform={`translate(${cx} ${cy}) rotate(-90)`}
    >
      <circle class="rb-ring-track" r={radius} />
      <circle
        class={share >= 1 ? "rb-ring rb-ring--ready" : "rb-ring"}
        r={radius}
        pathLength={100}
        stroke-dasharray={`${(share * 100).toFixed(1)} 100`}
      />
    </g>
  );
}

/** The gold coin: a round disc with an embossed five point star. */
export function CoinArt({ cx, cy, scale }: { cx: number; cy: number; scale: number }) {
  const r = COIN_RADIUS * scale;
  const star = Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? r * 0.62 : r * 0.26;
    return `${(Math.cos(angle) * radius).toFixed(1)},${(Math.sin(angle) * radius).toFixed(1)}`;
  }).join(" ");
  return (
    <g data-testid="rocket-coin" transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}>
      <circle class="rb-coin" r={r} />
      <circle class="rb-coin-inner" r={r * 0.78} />
      <polygon class="rb-coin-star" points={star} />
    </g>
  );
}

/** A puff of coloured confetti where a rocket struck a wheel. */
export function Burst({ cx, cy, age, own }: { cx: number; cy: number; age: number; own: boolean }) {
  const grow = Math.min(1, age / 22);
  const bits = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);
  return (
    <g data-testid="rocket-burst" data-own={own ? "true" : "false"} opacity={1 - grow * 0.8}>
      {bits.map((angle, i) => (
        <rect
          key={angle}
          class={i % 2 === 0 ? "rb-bit rb-bit--a" : "rb-bit rb-bit--b"}
          x={cx + Math.cos(angle) * (10 + grow * 30) - 2.5}
          y={cy + Math.sin(angle) * (10 + grow * 30) - 2.5}
          width={5}
          height={5}
          rx={1}
          transform={`rotate(${(i * 40 + grow * 160).toFixed(0)} ${cx + Math.cos(angle) * (10 + grow * 30)} ${cy + Math.sin(angle) * (10 + grow * 30)})`}
        />
      ))}
    </g>
  );
}
