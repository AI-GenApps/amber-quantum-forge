import {
  HEIGHT,
  PADS,
  ROCKS,
  type ShellView,
  type TankView,
  WIDTH,
} from "@web-games/two-player-core/games/40-tank-duel";
import { degrees, hexPath, rockPath, SEAT_COLOUR, sinceHit, sinceShot } from "./field";

const BARREL = 7.4;

/** The sand-green arena with its soft rim, faint paving crosses, rocks and the start pads. */
export function Arena({ own, rival }: { own: string; rival: string }) {
  return (
    <g data-testid="tank-arena">
      <rect class="tank-ground" x="0" y="0" width={WIDTH} height={HEIGHT} rx="6" />
      {Array.from({ length: 4 }, (_, row) =>
        Array.from({ length: 4 }, (_, col) => (
          <path
            key={`${row}-${col}`}
            class="tank-cross"
            d={`M${10 + col * 26.6} ${22 + row * 38.7}h3M${11.5 + col * 26.6} ${20.5 + row * 38.7}v3`}
          />
        )),
      )}
      <line class="tank-centre" x1="8" y1={HEIGHT / 2} x2="92" y2={HEIGHT / 2} />
      <rect class="tank-rim" x="1" y="1" width={WIDTH - 2} height={HEIGHT - 2} rx="5.5" />
      {PADS.map((pad) => (
        <g key={`${pad.x}-${pad.y}`} class="tank-pad">
          <path
            d={hexPath(pad.x, pad.y, 6)}
            fill={pad.y > HEIGHT / 2 ? own : rival}
            opacity="0.3"
          />
          <path
            class="tank-pad__edge"
            d={hexPath(pad.x, pad.y, 4.2)}
            stroke={pad.y > HEIGHT / 2 ? own : rival}
          />
        </g>
      ))}
      {ROCKS.map((rock) => (
        <g key={`${rock.x}-${rock.y}`} class="tank-rock">
          <path class="tank-rock__shade" d={rockPath(rock)} transform="translate(0 1.4)" />
          <path class="tank-rock__body" d={rockPath(rock)} />
          <ellipse
            class="tank-rock__shine"
            cx={rock.x - rock.r * 0.3}
            cy={rock.y - rock.r * 0.35}
            rx={rock.r * 0.38}
            ry={rock.r * 0.22}
          />
        </g>
      ))}
    </g>
  );
}

export interface TankProps {
  readonly tank: TankView;
  readonly colour: string;
  readonly testId: string;
  readonly motion: boolean;
}

/** One tank: twin tracks and a rounded hull that follow its heading, a domed turret and a barrel. */
export function Tank({ tank, colour, testId, motion }: TankProps) {
  const blink = tank.immune > 0 && motion && Math.floor(tank.immune / 6) % 2 === 0;
  const shot = motion ? sinceShot(tank.reload) : null;
  const hit = motion ? sinceHit(tank.immune) : null;
  const tip = {
    x: Math.cos(tank.turret) * (BARREL + 2.6),
    y: Math.sin(tank.turret) * (BARREL + 2.6),
  };
  const pipsBelow = tank.y < 14;
  return (
    <g
      class="tank"
      data-testid={testId}
      data-x={tank.x.toFixed(2)}
      data-y={tank.y.toFixed(2)}
      data-hp={tank.hp}
      data-immune={tank.immune > 0 ? "true" : "false"}
      transform={`translate(${tank.x.toFixed(2)} ${tank.y.toFixed(2)})`}
      opacity={blink ? 0.35 : tank.immune > 0 && !motion ? 0.7 : 1}
    >
      <ellipse class="tank-shadow" cx="0.6" cy="1.4" rx="6.2" ry="5.4" />
      <g transform={`rotate(${degrees(tank.hull).toFixed(1)})`}>
        <rect class="tank-track" x="-5.4" y="-5" width="10.8" height="2.5" rx="1.1" />
        <rect class="tank-track" x="-5.4" y="2.5" width="10.8" height="2.5" rx="1.1" />
        <rect class="tank-hull" x="-4.7" y="-3.7" width="9.4" height="7.4" rx="2.3" fill={colour} />
        <rect class="tank-hull__stripe" x="-4.7" y="-0.7" width="9.4" height="1.4" />
      </g>
      <g transform={`rotate(${degrees(tank.turret).toFixed(1)})`}>
        <rect class="tank-barrel" x="0" y="-0.95" width={BARREL} height="1.9" rx="0.8" />
        <rect
          class="tank-barrel__tip"
          x={BARREL - 1.6}
          y="-1.25"
          width="1.6"
          height="2.5"
          rx="0.6"
        />
      </g>
      <circle class="tank-dome" r="3" fill={colour} />
      <circle class="tank-dome__shine" cx="-0.9" cy="-1" r="0.9" />
      {shot !== null ? (
        <circle
          class="tank-puff"
          cx={tip.x}
          cy={tip.y}
          r={1.6 + shot * 0.5}
          opacity={1 - shot / 6}
        />
      ) : null}
      {hit !== null ? <circle class="tank-spark" r={6 + hit * 0.7} opacity={1 - hit / 10} /> : null}
      <g class="tank-pips" transform={`translate(0 ${pipsBelow ? 9.5 : -9.5})`}>
        {Array.from({ length: 3 }, (_, i) => (
          <circle
            key={i}
            class={i < tank.hp ? "tank-pip tank-pip--full" : "tank-pip"}
            cx={(i - 1) * 3.2}
            cy="0"
            r="1.1"
          />
        ))}
      </g>
    </g>
  );
}

/** A shell: a small bright pellet with a short streak behind it. */
export function Shell({
  shell,
  seat,
  testId,
}: {
  shell: ShellView;
  seat: "p1" | "p2";
  testId: string;
}) {
  const speed = Math.hypot(shell.vx, shell.vy) || 1;
  const rim = shell.mine ? SEAT_COLOUR[seat] : SEAT_COLOUR[seat === "p1" ? "p2" : "p1"];
  return (
    <g
      class="tank-shell"
      data-testid={testId}
      data-x={shell.x.toFixed(2)}
      data-y={shell.y.toFixed(2)}
    >
      <line
        class="tank-shell__streak"
        x1={shell.x}
        y1={shell.y}
        x2={shell.x - (shell.vx / speed) * 5.5}
        y2={shell.y - (shell.vy / speed) * 5.5}
        stroke={rim}
      />
      <circle class="tank-shell__pellet" cx={shell.x} cy={shell.y} r="1.5" stroke={rim} />
    </g>
  );
}
