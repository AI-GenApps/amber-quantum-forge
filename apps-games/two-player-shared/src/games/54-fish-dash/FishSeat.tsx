import type { GestureSink } from "@web-games/two-player-core";
import type { FishView, SteerAction } from "@web-games/two-player-core/games/54-fish-dash";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { ChaserWall, CoralRow, FishArt, Water } from "./art";
import "./fishDash.css";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import {
  DANGER_GAP,
  FISH_Y,
  type Frame,
  frameFor,
  LANE_H,
  marginOf,
  metres,
  newMemory,
  remember,
  seatName,
  wordsFor,
} from "./frame";
import { text } from "./messages";
import { makeSteerSink } from "./sink";

/** Gap, in lane units, that fills the bar. */
const GAP_FULL = 60;

/** One seat of Fish Dash: its own lane upright with the swim scrolling down, and the rival's progress above. */
export function FishSeat(props: SeatProps<FishView, SteerAction>) {
  const { seat, view, phase, submit, feel, mode, isBot, size, reducedMotion } = props;
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const [touched, setTouched] = useState(false);
  const frame = useMemo(() => frameFor(size), [size]);
  const live = useRef<{ frame: Frame; width: number }>({ frame, width: size.width });
  live.current = { frame, width: size.width };
  const steer = useRef<ReturnType<typeof makeSteerSink> | null>(null);
  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) {
      steer.current = null;
      return null;
    }
    steer.current = makeSteerSink(
      submit,
      () => live.current,
      () => setTouched(true),
    );
    return steer.current.sink;
  }, [isBot, submit]);
  useSeatSink(sink);

  // A finger already down when the countdown ends points the fish at once.
  useEffect(() => {
    const x = steer.current?.target();
    if (phase === "playing" && x !== null && x !== undefined) submit({ type: "steer", x });
  }, [phase, submit]);

  // A coral hit buzzes and sparks at this seat's own fish.
  const hits = useRef(view.hits);
  useEffect(() => {
    if (view.hits > hits.current && !isBot)
      feel.emit("hit", { seat, x: size.width / 2, y: size.height * 0.6 });
    hits.current = view.hits;
  }, [view.hits, isBot, feel, seat, size.width, size.height]);

  const memory = useRef(newMemory());
  const rows = remember(memory.current, view);
  const stunned = view.stun > 0;
  const words = wordsFor(isBot, phase, view.alive, stunned, touched);
  const wallY = FISH_Y + Math.max(0, view.gap);
  const gapShare = Math.min(1, Math.max(0, view.gap / GAP_FULL));
  const danger = view.gap < DANGER_GAP;
  const wag = reducedMotion ? 0 : view.tick;

  // The water beside the lane, where the distances and the prompt sit.
  const side = { "--duo-side": `${marginOf(frame, size.width)}px` };
  return (
    <div
      class={`fish fish--${seat}${danger && view.alive ? " fish--danger" : ""}`}
      data-testid={`fish-${seat}`}
      data-alive={view.alive ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
      data-hits={view.hits}
      data-gap={view.gap.toFixed(1)}
      data-distance={view.distance.toFixed(1)}
    >
      <svg
        class="fish__lane"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        role="img"
        aria-label={fill(text.lane, {
          viewer: props.online ? seatText.youInside : seatName(seat),
          swum: metres(view.distance),
          gap: metres(view.gap),
          name: opponentName(mode, seat),
          rival: metres(view.rival.distance),
        })}
      >
        <Water
          vw={frame.vw}
          vh={frame.vh}
          distance={view.distance}
          tick={view.tick}
          still={reducedMotion}
        />
        {rows.map((row) => (
          <CoralRow
            key={row.id}
            id={row.id}
            y={FISH_Y - (row.y - view.distance)}
            blocks={row.blocks}
          />
        ))}
        <line
          data-testid={`fish-target-${seat}`}
          data-x={view.target.toFixed(1)}
          x1={view.target}
          x2={view.target}
          y1={0}
          y2={LANE_H}
          stroke="#FFFFFF"
          stroke-width={0.5}
          stroke-dasharray="2 3"
          opacity={0.4}
        />
        {view.alive ? (
          <FishArt
            seat={seat}
            x={view.x}
            y={FISH_Y}
            stunned={stunned}
            wag={wag}
            testId={`fish-me-${seat}`}
          />
        ) : null}
        <ChaserWall y={wallY} tick={view.tick} still={reducedMotion} bottom={LANE_H + 40} />
      </svg>
      <p class="duo-hud duo-hud--score duo-hud--side" style={side} aria-hidden="true">
        <span class="duo-hud__label">{sideName(mode, seat)}</span>
        <strong
          class="duo-hud__value"
          data-testid={`fish-dist-${seat}`}
          style={{ color: seat === "p1" ? "var(--duo-red)" : "var(--duo-blue)" }}
        >
          {metres(view.distance)}
        </strong>
      </p>
      <p
        class="duo-hud duo-hud--score duo-hud--side duo-hud--right"
        style={side}
        aria-hidden="true"
      >
        <span class="duo-hud__label">{opponentName(mode, seat)}</span>
        <strong
          class="duo-hud__value"
          data-testid={`fish-rival-${seat}`}
          data-distance={view.rival.distance.toFixed(1)}
          data-alive={view.rival.alive ? "true" : "false"}
          style={{ color: rivalSeat === "p1" ? "var(--duo-red)" : "var(--duo-blue)" }}
        >
          {view.rival.alive ? metres(view.rival.distance) : text.caught}
        </strong>
      </p>
      <div class="fish__gap" aria-hidden="true">
        <span class="fish__gaplabel">
          {fill(text.chasers, { gap: metres(Math.max(0, view.gap)) })}
        </span>
        <span class="fish__gaptrack">
          <span
            class="fish__gapfill"
            data-testid={`fish-gapbar-${seat}`}
            style={{ width: `${Math.round(gapShare * 100)}%` }}
          />
        </span>
      </div>
      {/* In the water margin beside the lane, so it never hides coral. */}
      <TurnPrompt
        class={`duo-hud--side fish__label--${words.tone}`}
        style={side}
        data-testid={`fish-label-${seat}`}
      >
        {words.text}
      </TurnPrompt>
    </div>
  );
}
