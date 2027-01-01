import type { Point } from "@web-games/two-player-core";
import type { SpinnerAction, SpinnerView } from "@web-games/two-player-core/games/29-spinner-bowl";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, TurnPrompt } from "../../layout";
import { boardViewer } from "../../shell/seats";
import {
  fallScale,
  fromCentre,
  HINT_BAND,
  labelOf,
  PUFF_STEPS,
  rimGap,
  SEAT_COLOUR,
  SPLASH_STEPS,
  STAGE_BOX,
  STICK_RADIUS,
  spinAngle,
  squeezing,
  toPixels,
} from "./bowl";
import { Bowl, Dust, Pad, padY, Splash, Top } from "./SpinnerArt";
import { makeStickSink } from "./stick";
import "./spinnerBowl.css";
import { fill } from "../../i18n";
import { text } from "./messages";

/** Units from the rim at which a spinner is in danger and its ring turns red. */
const DANGER_GAP = 14;

interface Mark {
  readonly tick: number;
  readonly x: number;
  readonly y: number;
}

/** One seat of Spinner Bowl: the whole bowl upright from this seat's end, with a floating stick. */
export function SpinnerSeat(props: SeatProps<SpinnerView, SpinnerAction>) {
  const { seat, view, phase, submit, feel, isBot, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const [origin, setOrigin] = useState<Point | null>(null);

  const sink = useMemo(
    () =>
      isBot
        ? null
        : makeStickSink(STICK_RADIUS, {
            steer: (x, y) => void submit({ type: "steer", seat, x, y }),
            release: () => void submit({ type: "release", seat }),
            plant: (at) => {
              setOrigin(at);
              if (at) feel.emit("tap", { seat, x: at.x, y: at.y });
            },
          }),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  // The last bump and the fall, kept so the dust and the ripple outlive the step they happened in.
  // A fall shows in the result, so a render that spans several steps cannot miss it.
  const bump = useRef<Mark | null>(null);
  const fall = useRef<Mark | null>(null);
  if (view.tick < (bump.current?.tick ?? 0)) bump.current = null;
  if (view.tick < (fall.current?.tick ?? 0)) fall.current = null;
  if (view.events.includes("bump") && bump.current?.tick !== view.tick) {
    bump.current = {
      tick: view.tick,
      x: (view.own.x + view.rival.x) / 2,
      y: (view.own.y + view.rival.y) / 2,
    };
  }
  const loser = fromCentre(view.own) > view.radius ? view.own : view.rival;
  if (view.winner !== null && fall.current === null) {
    fall.current = { tick: view.tick, x: loser.x, y: loser.y };
  }

  // Sound and buzz once per event. Both seats see the same event, so only seat 1 raises it.
  const sized = useRef(size);
  sized.current = size;
  useEffect(() => {
    if (seat !== "p1") return;
    const mark = bump.current;
    if (mark && mark.tick === view.tick)
      feel.emit("hit", { seat, ...toPixels(mark, sized.current) });
    const drop = fall.current;
    if (drop && drop.tick === view.tick)
      feel.emit("hit", { seat, ...toPixels(drop, sized.current) });
  }, [view.tick, seat, feel]);

  const state =
    view.winner === null
      ? "open"
      : view.winner === "draw"
        ? "draw"
        : view.winner === seat
          ? "won"
          : "lost";
  const label = labelOf(view, seat, phase, isBot);
  const ownGap = rimGap(view.own, view.radius);
  const angle = spinAngle(view.tick, reducedMotion);
  const dust = bump.current && view.tick - bump.current.tick < PUFF_STEPS ? bump.current : null;
  const splash = fall.current && view.tick - fall.current.tick < SPLASH_STEPS ? fall.current : null;
  const fellOwn = view.winner !== null && fromCentre(view.own) > view.radius;
  const fellRival = view.winner !== null && fromCentre(view.rival) > view.radius;
  const loserColour = fellOwn ? SEAT_COLOUR[seat] : SEAT_COLOUR[rival];

  return (
    <div
      class={`sb sb--${seat} sb--${state}`}
      data-testid={`sb-${seat}`}
      data-state={state}
      data-radius={view.radius.toFixed(1)}
      data-own-gap={ownGap.toFixed(1)}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="sb__stage"
        width={size.width}
        height={Math.max(0, size.height - HINT_BAND)}
        viewBox={STAGE_BOX}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.bowl, {
          viewer: boardViewer(seat, props.online),
          gap: Math.max(0, Math.round(ownGap)),
        })}
      >
        <Pad
          y={padY(false)}
          colour={SEAT_COLOUR[seat]}
          lit={fellOwn}
          testId={`sb-pad-own-${seat}`}
        />
        <Pad
          y={padY(true)}
          colour={SEAT_COLOUR[rival]}
          lit={fellRival}
          testId={`sb-pad-rival-${seat}`}
        />
        <Bowl radius={view.radius} />
        {dust && !reducedMotion ? (
          <Dust x={dust.x} y={dust.y} since={view.tick - dust.tick} />
        ) : null}
        <Top
          testId={`sb-top-rival-${seat}`}
          x={view.rival.x}
          y={view.rival.y}
          colour={SEAT_COLOUR[rival]}
          angle={-angle}
          scale={fallScale(view.rival, view.radius)}
          own={false}
          fallen={fellRival}
          danger={false}
        />
        <Top
          testId={`sb-top-own-${seat}`}
          x={view.own.x}
          y={view.own.y}
          colour={SEAT_COLOUR[seat]}
          angle={angle}
          scale={fallScale(view.own, view.radius)}
          own={true}
          fallen={fellOwn}
          danger={view.winner === null && ownGap < DANGER_GAP}
        />
        {splash && !reducedMotion ? (
          <Splash x={splash.x} y={splash.y} since={view.tick - splash.tick} colour={loserColour} />
        ) : null}
      </svg>
      {origin ? (
        <svg class="sb__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="sb__stick-base" cx={origin.x} cy={origin.y} r={STICK_RADIUS} />
          <circle
            class="sb__stick-knob"
            data-testid={`sb-knob-${seat}`}
            cx={origin.x + view.own.stick.x * STICK_RADIUS}
            cy={origin.y - view.own.stick.y * STICK_RADIUS}
            r="15"
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      {squeezing(view.radius) && view.winner === null ? (
        <TurnPrompt class="sb__warn" data-testid={`sb-warn-${seat}`}>
          {text.closing}
        </TurnPrompt>
      ) : null}
      <GameHint class={`sb__label--${label.tone}`} data-testid={`sb-label-${seat}`}>
        {label.text}
      </GameHint>
    </div>
  );
}
