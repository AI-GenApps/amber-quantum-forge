import type { BackdropProps } from "../8-putt-shot/skin";

const Shrub = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="0" cy="0" r="13" class="mg-shrub mg-shrub--dark" />
    <circle cx="-8" cy="4" r="9" class="mg-shrub" />
    <circle cx="9" cy="5" r="8" class="mg-shrub" />
    <circle cx="-3" cy="-4" r="4" class="mg-shrub mg-shrub--light" />
  </g>
);

const Flower = ({ x, y, tone }: { x: number; y: number; tone: "coral" | "butter" | "blue" }) => (
  <g transform={`translate(${x} ${y})`} class={`mg-flower mg-flower--${tone}`}>
    <circle cx="-3" cy="0" r="2.4" />
    <circle cx="3" cy="0" r="2.4" />
    <circle cx="0" cy="-3" r="2.4" />
    <circle cx="0" cy="3" r="2.4" />
    <circle cx="0" cy="0" r="1.6" class="mg-flower__eye" />
  </g>
);

/** Game 75's surround: a clipped lawn with shrubs and a few flowers either side of the hole. */
export function Lawn(_: BackdropProps) {
  return (
    <g data-testid="backdrop">
      <rect x="-400" y="-400" width="1200" height="1100" class="mg-lawn" />
      {Array.from({ length: 14 }, (_x, i) => (
        <rect key={i} x="-400" y={-40 + i * 40} width="1200" height="20" class="mg-lawn__band" />
      ))}
      <Shrub x={28} y={96} s={1} />
      <Shrub x={364} y={118} s={0.9} />
      <Shrub x={24} y={232} s={0.8} />
      <Shrub x={368} y={262} s={1.05} />
      <Flower x={46} y={168} tone="coral" />
      <Flower x={352} y={190} tone="butter" />
      <Flower x={40} y={300} tone="blue" />
      <Flower x={356} y={320} tone="coral" />
    </g>
  );
}
