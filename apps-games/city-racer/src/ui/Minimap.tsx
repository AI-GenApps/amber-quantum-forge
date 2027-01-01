import { RACERS } from "../game/racers";
import type { RaceHud } from "../game/raceView";

export interface MapShape {
  path: string;
  /** Checkpoint places, by their number in the circuit. */
  checkpoints: { x: number; z: number }[];
}

interface Props {
  shape: MapShape;
  x: number;
  z: number;
  fx: number;
  fz: number;
  next: number;
  rivals?: RaceHud["rivals"] | undefined;
  traffic?: RaceHud["traffic"] | undefined;
}

/** Metres from the middle of the map to its edge. */
const REACH = 220;
/** A rival further off than this sits on the rim. */
const RIM = REACH - 24;

/** The circuit around the car, turned so the car points up. */
export function Minimap({ shape, x, z, fx, fz, next, rivals, traffic }: Props) {
  const turn = -90 - (Math.atan2(fz, fx) * 180) / Math.PI;
  const gate = shape.checkpoints[next];
  return (
    <svg
      class="minimap"
      viewBox={`${-REACH} ${-REACH} ${REACH * 2} ${REACH * 2}`}
      role="img"
      aria-label="Map of the circuit"
    >
      <g transform={`rotate(${turn.toFixed(1)}) translate(${(-x).toFixed(1)} ${(-z).toFixed(1)})`}>
        <path d={shape.path} class="minimap-road" />
        {gate && <circle cx={gate.x} cy={gate.z} r="16" class="minimap-gate" />}
        {traffic?.map((car, i) => (
          <circle key={i} cx={car.x} cy={car.z} r="9" class="minimap-traffic" />
        ))}
        {rivals?.map((rival) => {
          const k = Math.min(1, RIM / (Math.hypot(rival.x - x, rival.z - z) || 1));
          const at = `translate(${(x + (rival.x - x) * k).toFixed(1)} ${(z + (rival.z - z) * k).toFixed(1)})`;
          return (
            <g key={rival.id} transform={at}>
              <circle r="20" class="minimap-rival" fill={RACERS[rival.id].color} />
              <text class="minimap-letter" transform={`rotate(${(-turn).toFixed(1)})`} dy="9">
                {RACERS[rival.id].name[0]}
              </text>
            </g>
          );
        })}
      </g>
      <path d="M0,-26 L17,20 L0,10 L-17,20 Z" class="minimap-car" />
    </svg>
  );
}
