import type { Point } from "@web-games/two-player-core";
import type { BirdView, IceAction, IceView } from "@web-games/two-player-core/games/115-ice-waddle";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { boardViewer, opponentName, sideName } from "../../shell/seats";
import { Bird, Fish, Flurry, Hole, Rink } from "./IceArt";
import { text } from "./messages";
import {
  fishColour,
  HINT_BAND,
  headingOf,
  labelOf,
  modeOf,
  SEAT_COLOUR,
  SEAT_DARK,
  STAGE_BOX,
  STICK_RADIUS,
  sinkProgress,
  toPixels,
} from "./rink";
import { makeStickSink } from "./stick";
import "./iceWaddle.css";

const rinkId = (seat: string): string => `iw-clip-${seat}`;

interface BirdArt {
  readonly bird: BirdView;
  readonly seat: "p1" | "p2";
  readonly heading: number;
  readonly step: number;
  readonly own: boolean;
  readonly testId: string;
}

/** A bird, a flurry while it walks, or nothing while it waits out its time away from the rink. */
function BirdAt({ bird, seat, heading, step, own, testId }: BirdArt) {
  const mode = modeOf(bird);
  if (mode === "out") return null;
  return (
    <>
      {mode === "walk" && step >= 0 ? <Flurry x={bird.x} y={bird.y} step={step} /> : null}
      <Bird
        x={bird.x}
        y={bird.y}
        colour={SEAT_COLOUR[seat]}
        dark={SEAT_DARK[seat]}
        heading={heading}
        mode={mode}
        sink={sinkProgress(bird)}
        immune={bird.immune > 0}
        step={Math.max(step, 0)}
        testId={testId}
        own={own}
      />
    </>
  );
}

/** One seat of Ice Waddle: the whole rink upright from this seat's end, with a floating stick. */
export function IceSeat(props: SeatProps<IceView, IceAction>) {
  const { seat, view, phase, submit, feel, mode, isBot, size, reducedMotion } = props;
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

  // Birds face where they go; a bird that stands still keeps its last heading.
  const headings = useRef({ own: 0, rival: 180 });
  headings.current = {
    own: headingOf(view.own, headings.current.own),
    rival: headingOf(view.rival, headings.current.rival),
  };

  // Sound, buzz and sparks once per event. A fish and a fall show in the numbers, so they are told
  // from the change since the last render (a render can span several steps); a bump is shared, so
  // seat 1 raises it from the step's events.
  const seen = useRef({ tick: -1, fish: 0, out: 0 });
  useEffect(() => {
    const before = seen.current;
    seen.current = { tick: view.tick, fish: view.count.own, out: view.own.out };
    if (before.tick === view.tick || view.tick < before.tick) return;
    if (view.count.own > before.fish) feel.emit("score", { seat, ...toPixels(view.own, size) });
    if (view.own.out > 0 && before.out === 0)
      feel.emit("hit", { seat, ...toPixels(view.own, size) });
    if (seat === "p1" && view.events.some((event) => event.kind === "bump")) {
      const mid = { x: (view.own.x + view.rival.x) / 2, y: (view.own.y + view.rival.y) / 2 };
      feel.emit("tap", { seat, ...toPixels(mid, size) });
    }
  });

  const state =
    view.winner === null
      ? "open"
      : view.winner === "draw"
        ? "draw"
        : view.winner === seat
          ? "won"
          : "lost";
  const label = labelOf(view, seat, phase, isBot, mode);
  const step = reducedMotion ? -1 : view.tick;
  const ownMode = modeOf(view.own);

  return (
    <div
      class={`iw iw--${seat} iw--${state}`}
      style={{ "--iw-seat": SEAT_COLOUR[seat], "--iw-rival": SEAT_COLOUR[rival] }}
      data-testid={`iw-${seat}`}
      data-state={state}
      data-fish-own={view.count.own}
      data-fish-rival={view.count.rival}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="iw__stage"
        width={size.width}
        height={Math.max(0, size.height - HINT_BAND)}
        viewBox={STAGE_BOX}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.rink, {
          viewer: boardViewer(seat, props.online),
          mine: view.count.own,
          target: view.target,
          name: opponentName(mode, seat),
          theirs: view.count.rival,
        })}
      >
        <Rink id={rinkId(seat)} />
        <Hole x={view.hole.x} y={view.hole.y} r={view.hole.r} />
        {view.fish.map((fish) => (
          <Fish key={`${fish.x}:${fish.y}`} x={fish.x} y={fish.y} colour={fishColour(fish)} />
        ))}
        <BirdAt
          bird={view.rival}
          seat={rival}
          heading={headings.current.rival}
          step={step}
          own={false}
          testId={`iw-bird-rival-${seat}`}
        />
        <BirdAt
          bird={view.own}
          seat={seat}
          heading={headings.current.own}
          step={step}
          own={true}
          testId={`iw-bird-own-${seat}`}
        />
      </svg>
      {origin ? (
        <svg class="iw__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="iw__stick-base" cx={origin.x} cy={origin.y} r={STICK_RADIUS} />
          <circle
            class="iw__stick-knob"
            data-testid={`iw-knob-${seat}`}
            cx={origin.x + view.own.stick.x * STICK_RADIUS}
            cy={origin.y - view.own.stick.y * STICK_RADIUS}
            r="15"
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      <p class="duo-hud duo-hud--score duo-hud--left" aria-hidden="true">
        <span class="duo-hud__label">{sideName(mode, seat)}</span>
        <strong class="duo-hud__value" data-testid={`iw-count-own-${seat}`}>
          {view.count.own}
          <small>/{view.target}</small>
        </strong>
      </p>
      <p class="duo-hud duo-hud--score duo-hud--right" aria-hidden="true">
        <span class="duo-hud__label">{opponentName(mode, seat)}</span>
        <strong class="duo-hud__value" data-testid={`iw-count-rival-${seat}`}>
          {view.count.rival}
          <small>/{view.target}</small>
        </strong>
      </p>
      <GameHint
        class={`iw__label--${label.tone}`}
        data-testid={`iw-label-${seat}`}
        data-mode={ownMode}
      >
        {label.text}
      </GameHint>
    </div>
  );
}
