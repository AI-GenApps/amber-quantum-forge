import type { GestureSink } from "@web-games/two-player-core";
import type { PalmAction, PalmView } from "@web-games/two-player-core/games/34-palm-slap";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { Burst, Hand, Puff } from "./Hand";
import "./palmSlap.css";
import {
  CENTRE_X,
  GOAL,
  handPose,
  labelFor,
  REST_Y,
  RING,
  RING_LENGTH,
  SCENE,
  secondsLeft,
} from "./scene";

const SEAT_COLOUR = { p1: "#FF6B57", p2: "#4F9DFF" } as const;

/** The timer ring: a butter arc that shrinks over the attacker's 3 s, with the seconds left inside. */
function TimerRing({ view }: { view: PalmView }) {
  const left = Math.max(0, Math.min(1, view.ringLeft));
  const seconds = secondsLeft(view);
  return (
    <g class="ps-ring" data-testid={`palm-ring-${view.you}`} data-left={left.toFixed(2)}>
      <circle class="ps-ring__track" cx={RING.x} cy={RING.y} r={RING.r} />
      {left > 0 ? (
        <circle
          class="ps-ring__arc"
          cx={RING.x}
          cy={RING.y}
          r={RING.r}
          stroke-dasharray={`${(RING_LENGTH * left).toFixed(1)} ${RING_LENGTH.toFixed(1)}`}
          transform={`rotate(-90 ${RING.x} ${RING.y})`}
        />
      ) : null}
      <text class="ps-ring__text" x={RING.x} y={RING.y + 9} text-anchor="middle">
        {seconds > 0 ? seconds : ""}
      </text>
    </g>
  );
}

/** What the exchange left behind in the result beat, drawn where the hands met. */
function Aftermath({ view }: { view: PalmView }) {
  if (view.phase !== "result" || view.verdict === null) return null;
  const mineAttacks = view.role === "attacker";
  // The defender's fingertips are where a slap lands.
  const tipY = mineAttacks ? REST_Y.rival + 58 : REST_Y.mine - 58;
  if (view.verdict === "hit") return <Burst x={CENTRE_X} y={tipY} />;
  if (view.verdict === "miss") return <Puff x={CENTRE_X} y={tipY} />;
  return null;
}

/** One seat of Palm Slap: both hands facing each other, drawn from this seat's side. */
export function PalmSeat(props: SeatProps<PalmView, PalmAction>) {
  const { seat, view, phase, submit, feel, isBot, reducedMotion, size } = props;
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

  // The first seat reports each finished exchange once, for both players.
  const spoken = useRef("");
  useEffect(() => {
    if (seat !== "p1" || view.verdict === null) return;
    const key = `${view.exchange}:${view.verdict}`;
    if (spoken.current === key) return;
    spoken.current = key;
    feel.emit(view.verdict === "hit" ? "hit" : "miss", {
      seat,
      x: SCENE.width / 2,
      y: SCENE.height / 2,
    });
  }, [seat, view.verdict, view.exchange, feel]);

  const mine = handPose(view, "mine");
  const theirs = handPose(view, "rival");
  const label = labelFor(view, phase, isBot);
  const readyBeat = view.phase === "ready" && phase === "playing";
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const actedAt = view.role === "attacker" ? view.slapAt : view.dodgeAt;

  return (
    <div
      class={`ps ps--${seat} ps--${state}`}
      data-testid={`palm-${seat}`}
      data-role={view.role}
      data-phase={view.phase}
      data-verdict={view.verdict ?? ""}
      data-state={state}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <div
        key={reducedMotion ? 0 : (actedAt ?? -1)}
        class={actedAt !== null && !reducedMotion ? "ps__pulse" : "ps__pulse ps__pulse--still"}
        aria-hidden="true"
      />
      <svg
        class="ps__scene"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Two hands face each other. ${label.text}`}
      >
        <rect class="ps__field" x="10" y="14" width="370" height="352" rx="30" />
        <line class="ps__midline" x1="30" x2="360" y1="181" y2="181" />
        <TimerRing view={view} />
        <Hand
          testId={`palm-hand-rival-${seat}`}
          colour={SEAT_COLOUR[rival]}
          flipped
          x={theirs.x}
          y={theirs.y}
          dodged={theirs.dodged}
          slap={theirs.slap}
          wiggle={readyBeat && view.role === "defender" && !reducedMotion}
        />
        <Hand
          testId={`palm-hand-me-${seat}`}
          colour={SEAT_COLOUR[seat]}
          x={mine.x}
          y={mine.y}
          dodged={mine.dodged}
          slap={mine.slap}
          wiggle={readyBeat && view.role === "attacker" && !reducedMotion}
        />
        <Aftermath view={view} />
        <text
          class="ps__score ps__score--rival"
          x="346"
          y="98"
          text-anchor="middle"
          data-testid={`palm-score-rival-${seat}`}
          style={{ fill: SEAT_COLOUR[rival] }}
        >
          {view.scores[rival]}
        </text>
        <text
          class="ps__score ps__score--mine"
          x="346"
          y="290"
          text-anchor="middle"
          data-testid={`palm-score-mine-${seat}`}
          style={{ fill: SEAT_COLOUR[seat] }}
        >
          {view.scores[seat]}
        </text>
        <text class="ps__goal" x="346" y="314" text-anchor="middle">
          {`of ${GOAL}`}
        </text>
      </svg>
      <p class={`ps__label ps__label--${label.tone}`} data-testid={`palm-label-${seat}`}>
        {label.text}
      </p>
    </div>
  );
}
