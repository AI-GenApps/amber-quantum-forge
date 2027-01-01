import type { GestureSink } from "@web-games/two-player-core";
import type { SumoAction, SumoView } from "@web-games/two-player-core/games/72-sumo-tap";
import { useMemo } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { text } from "./messages";
import { BODY, labelFor, powerShare, RING, SCENE, TAP_DISC, wrestlerY } from "./ring";
import "./sumoTap.css";
import { ShovePuff, Wrestler } from "./Wrestler";

const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;
const BAR = { top: 80, height: 140, width: 14 } as const;

/** A push-power bar: fills upward with the taps of the last half second. */
function PowerBar({
  x,
  power,
  colour,
  testId,
}: {
  x: number;
  power: number;
  colour: string;
  testId: string;
}) {
  const fill = BAR.height * powerShare(power);
  return (
    <g data-testid={testId} data-power={power}>
      <rect class="sm-bar__track" x={x} y={BAR.top} width={BAR.width} height={BAR.height} rx="7" />
      <rect
        class="sm-bar__fill"
        x={x}
        y={BAR.top + BAR.height - fill}
        width={BAR.width}
        height={fill}
        rx="7"
        style={{ fill: colour }}
      />
    </g>
  );
}

/** One seat of Sumo Tap: the ring from this seat's side, a big tap pad and a pulsing tap target. */
export function SumoSeat(props: SeatProps<SumoView, SumoAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              if (submit({ type: "tap" })) feel.emit("tap", { seat, x: point.x, y: point.y });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const pair = wrestlerY(view);
  const mine = view.taps[seat];
  const label = labelFor(view, phase, isBot);
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const myPower = view.power[seat];
  const rivalPower = view.power[rival];
  const meOut = view.winner === rival;
  const rivalOut = view.winner === seat;
  const rivalY = pair.rival;
  const myY = pair.mine;

  return (
    <div
      class={`sm sm--${seat} sm--${state}`}
      data-testid={`sumo-${seat}`}
      data-lead={view.lead}
      data-state={state}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="sm__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.ring, {
          units: Math.abs(Math.round(view.lead)),
          name: view.lead >= 0 ? opponentName(mode, seat) : sideName(mode, seat),
        })}
      >
        <rect class="sm__field" x="10" y="12" width="370" height="356" rx="30" />
        <circle class="sm-ring__rim" cx={RING.x} cy={RING.y} r={RING.r + 7} />
        <circle class="sm-ring__mat" cx={RING.x} cy={RING.y} r={RING.r} />
        <line class="sm-ring__mark" x1={RING.x - 40} x2={RING.x + 40} y1={RING.y} y2={RING.y} />
        <PowerBar
          x={26}
          power={view.power[rival]}
          colour={SEAT_COLOUR[rival]}
          testId={`sumo-power-rival-${seat}`}
        />
        <PowerBar
          x={350}
          power={myPower}
          colour={SEAT_COLOUR[seat]}
          testId={`sumo-power-mine-${seat}`}
        />
        <Wrestler
          testId={`sumo-wrestler-rival-${seat}`}
          x={RING.x}
          y={rivalY}
          r={BODY}
          colour={SEAT_COLOUR[rival]}
          facing={1}
          pushing={rivalPower > myPower}
          out={rivalOut}
        />
        <Wrestler
          testId={`sumo-wrestler-me-${seat}`}
          x={RING.x}
          y={myY}
          r={BODY}
          colour={SEAT_COLOUR[seat]}
          facing={-1}
          pushing={myPower > rivalPower}
          out={meOut}
        />
        {view.winner !== null ? (
          <ShovePuff
            x={RING.x}
            y={view.winner === seat ? RING.y - RING.r - 6 : RING.y + RING.r + 6}
          />
        ) : null}
        <g
          key={reducedMotion ? 0 : mine}
          class={`sm-disc${reducedMotion ? " sm-disc--still" : ""}${isBot ? " sm-disc--bot" : ""}`}
          data-testid={`sumo-disc-${seat}`}
        >
          <circle class="sm-disc__halo" cx={TAP_DISC.x} cy={TAP_DISC.y} r={TAP_DISC.r + 8} />
          <circle
            class="sm-disc__face"
            cx={TAP_DISC.x}
            cy={TAP_DISC.y}
            r={TAP_DISC.r}
            style={{ fill: SEAT_COLOUR[seat] }}
          />
          <text class="sm-disc__text" x={TAP_DISC.x} y={TAP_DISC.y + 7} text-anchor="middle">
            {text.tap}
          </text>
        </g>
      </svg>
      <GameScore label={text.taps} value={mine} data-testid={`sumo-taps-${seat}`} />
      <GameScore
        label={fill(text.theirTaps, { name: opponentName(mode, seat) })}
        value={view.taps[rival]}
        corner="right"
        data-testid={`sumo-rival-${seat}`}
      />
      <GameHint class={`sm__label sm__label--${label.tone}`} data-testid={`sumo-label-${seat}`}>
        {label.text}
      </GameHint>
    </div>
  );
}
