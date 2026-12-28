import { hillPath } from "../8-putt-shot/Skyscape";
import type { BackdropProps } from "../8-putt-shot/skin";

const FAR = hillPath(196, 14, 0.013, 1.4);
const MID = hillPath(216, 13, 0.019, 3.0);
const NEAR = hillPath(234, 10, 0.025, 0.2);

const Tree = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2" y="-6" width="4" height="12" rx="2" class="kg-trunk" />
    <circle cx="0" cy="-14" r="11" class="kg-crown" />
    <circle cx="-4" cy="-17" r="4" class="kg-crown kg-crown--light" />
  </g>
);

const Cloud = ({ x, y, drift }: { x: number; y: number; drift: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <g class={drift ? "kg-cloud pt-cloud--drift" : "kg-cloud"}>
      <rect x="-26" y="0" width="52" height="12" rx="6" />
      <circle cx="-8" cy="1" r="9" />
      <circle cx="10" cy="-1" r="11" />
    </g>
  </g>
);

/** Game 100's meadow: a lilac-blue sky with a warm horizon, round trees and layered green hills. */
export function Meadow({ reduced }: BackdropProps) {
  return (
    <g data-testid="backdrop">
      <rect x="-400" y="-400" width="1200" height="1100" class="kg-sky" />
      <rect x="-400" y="140" width="1200" height="400" class="kg-sky kg-sky--low" />
      <circle cx="70" cy="112" r="26" class="kg-sun" />
      <Cloud x={230} y={90} drift={!reduced} />
      <Cloud x={340} y={150} drift={!reduced} />
      <path d={FAR} class="kg-hill kg-hill--far" />
      <Tree x={118} y={192} s={0.8} />
      <Tree x={256} y={186} s={0.7} />
      <path d={MID} class="kg-hill kg-hill--mid" />
      <Tree x={330} y={212} s={1} />
      <Tree x={178} y={214} s={0.85} />
      <path d={NEAR} class="kg-hill kg-hill--near" />
    </g>
  );
}
