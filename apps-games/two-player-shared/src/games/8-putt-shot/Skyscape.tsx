import { VIEW_W } from "./frame";
import type { BackdropProps } from "./skin";

/** A smooth rolling line across the picture, closed down to the bottom, as an svg path. */
export const hillPath = (base: number, amp: number, freq: number, phase: number): string => {
  const points: string[] = [];
  for (let x = -20; x <= VIEW_W + 20; x += 10) {
    const y =
      base + amp * Math.sin(x * freq + phase) + amp * 0.4 * Math.sin(x * freq * 2.3 + phase);
    points.push(`${points.length === 0 ? "M" : "L"} ${x} ${y.toFixed(1)}`);
  }
  return `${points.join(" ")} L ${VIEW_W + 20} 420 L -20 420 Z`;
};

const FAR = hillPath(204, 12, 0.016, 0.6);
const MID = hillPath(222, 12, 0.021, 2.2);
const NEAR = hillPath(238, 9, 0.027, 4.1);

const Cloud = ({ x, y, s, drift }: { x: number; y: number; s: number; drift: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <g class={drift ? "pt-cloud pt-cloud--drift" : "pt-cloud"}>
      <ellipse cx="0" cy="6" rx="26" ry="9" />
      <circle cx="-9" cy="-1" r="10" />
      <circle cx="6" cy="-5" r="13" />
      <circle cx="18" cy="2" r="8" />
    </g>
  </g>
);

/** Game 8's sky: pale morning, a soft sun, cloud puffs and three layers of pastel hills. */
export function Skyscape({ reduced }: BackdropProps) {
  return (
    <g data-testid="backdrop">
      <rect x="-400" y="-400" width="1200" height="1100" class="pt-sky" />
      <rect x="-400" y="150" width="1200" height="400" class="pt-sky pt-sky--low" />
      <circle cx="316" cy="104" r="34" class="pt-sun pt-sun--halo" />
      <circle cx="316" cy="104" r="21" class="pt-sun" />
      <Cloud x={70} y={96} s={1} drift={!reduced} />
      <Cloud x={196} y={134} s={0.72} drift={!reduced} />
      <Cloud x={352} y={168} s={0.6} drift={!reduced} />
      <path d={FAR} class="pt-hill pt-hill--far" />
      <path d={MID} class="pt-hill pt-hill--mid" />
      <path d={NEAR} class="pt-hill pt-hill--near" />
    </g>
  );
}
