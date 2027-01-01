import type { GestureSink } from "@web-games/two-player-core";
import {
  BIRD_X,
  type FlapAction,
  SKY_HEIGHT,
  type SpikeView,
} from "@web-games/two-player-core/games/82-spike-flap";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { playText } from "../messages/play";
import { text } from "./messages";
import { Bird, Clouds, SpikeStrip } from "./SpikeArt";
import { seconds, skyFrame, skyLabel, skyState, telegraphOn } from "./sky";
import "./spikeFlap.css";

/**
 * One seat of Spike Flap: this seat's own sky upright (the shell turns the top copy, so gravity
 * points at that player's floor), the whole half is one flap pad. One finger per seat counts: a
 * second finger that lands while the first is down is ignored.
 */
export function SpikeSeat(props: SeatProps<SpikeView, FlapAction>) {
  const { seat, view, phase, submit, feel, isBot, size, reducedMotion } = props;
  const room = props.online === true;
  const height = room ? size.height - 44 : size.height;
  const frame = skyFrame({ width: size.width, height });

  const birdX = room ? frame.width / 2 : BIRD_X;

  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    const down = new Set<number>();
    return {
      down: (id, point) => {
        const first = down.size === 0;
        down.add(id);
        if (first && submit({ type: "flap" })) feel.emit("tap", { seat, x: point.x, y: point.y });
      },
      move: () => undefined,
      up: (id) => void down.delete(id),
      cancel: (id) => void down.delete(id),
    };
  }, [isBot, submit, feel, seat]);
  useSeatSink(sink);

  // The spiked bird gets the hit sound, buzz and sparks once, where it was when it went out.
  const flew = useRef(true);
  useEffect(() => {
    if (flew.current && !view.alive) {
      feel.emit("hit", { seat, x: birdX * frame.scale, y: view.y * frame.scale });
    }
    flew.current = view.alive;
  }, [view.alive, view.y, feel, seat, frame.scale, birdX]);

  const state = skyState(view);
  const ceilingWarn = telegraphOn(view.waves, "top", view.tick);
  const floorWarn = telegraphOn(view.waves, "bottom", view.tick);
  const sinceFlap = view.flapAt === null ? null : view.tick - view.flapAt;
  const sinceHit = view.alive ? 0 : view.tick - view.survival[seat];
  return (
    <div
      class={`spk spk--${seat} spk--${state}${room ? " spk--room" : ""}`}
      data-testid={`spike-${seat}`}
      data-state={state}
      data-alive={view.alive ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="spk__sky"
        width={size.width}
        height={height}
        viewBox={`0 0 ${frame.width} ${SKY_HEIGHT}`}
        preserveAspectRatio="xMinYMin meet"
        role="img"
        aria-label={fill(view.alive ? text.birdFlying : text.birdOut, {
          seconds: seconds(view.survival[seat]),
        })}
      >
        <defs>
          <linearGradient id={`spk-sky-${seat}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#8fd0f4" />
            <stop offset="1" stop-color="#e0f4ff" />
          </linearGradient>
        </defs>
        <rect width={frame.width} height={SKY_HEIGHT} fill={`url(#spk-sky-${seat})`} />
        <Clouds width={frame.width} drift={reducedMotion ? 0 : view.tick} />
        <SpikeStrip
          side="top"
          width={frame.width}
          depth={view.ceiling}
          warn={ceilingWarn}
          tick={view.tick}
          still={reducedMotion}
          testId={`spike-ceiling-${seat}`}
        />
        <SpikeStrip
          side="bottom"
          width={frame.width}
          depth={view.floor}
          warn={floorWarn}
          tick={view.tick}
          still={reducedMotion}
          testId={`spike-floor-${seat}`}
        />
        <Bird
          seat={seat}
          x={birdX}
          y={view.y}
          vy={view.vy}
          alive={view.alive}
          sinceFlap={sinceFlap}
          sinceHit={sinceHit}
          still={reducedMotion}
        />
      </svg>
      <GameScore
        class="spk__time"
        label={playText.time}
        value={`${seconds(view.survival[seat])} s`}
        corner="right"
        data-testid={`spike-time-${seat}`}
      />
      <GameHint class="spk__label" data-testid={`spike-label-${seat}`}>
        {skyLabel(view, phase === "countdown", isBot, props.mode)}
      </GameHint>
    </div>
  );
}
