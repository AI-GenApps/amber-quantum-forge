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
}

/** Metres from the middle of the map to its edge. */
const REACH = 220;

/** The circuit around the car, turned so the car points up. */
export function Minimap({ shape, x, z, fx, fz, next }: Props) {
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
      </g>
      <path d="M0,-26 L17,20 L0,10 L-17,20 Z" class="minimap-car" />
    </svg>
  );
}
