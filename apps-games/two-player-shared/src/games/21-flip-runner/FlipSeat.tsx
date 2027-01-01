import type { GestureSink } from "@web-games/two-player-core";
import type { FlipAction, FlipView } from "@web-games/two-player-core/games/21-flip-runner";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import {
  corridorFrame,
  HINT_BAND,
  metres,
  RUN_Y,
  runLabel,
  runnerX,
  runState,
  speedShare,
  VIEW_H,
} from "./corridor";
import { Corridor, Haze, Runner, ZoneArt } from "./RunnerArt";
import "./flipRunner.css";
import { fill } from "../../i18n";
import { text } from "./messages";

const PIPS = 5;

/**
 * One seat of Flip Runner: this seat's own corridor upright (the shell turns the top copy, so the
 * left wall is that player's left), the whole half is one flip pad. One finger per seat counts: a
 * second finger that lands while the first is down is ignored.
 */
export function FlipSeat(props: SeatProps<FlipView, FlipAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const frame = useMemo(
    () => corridorFrame({ width: size.width, height: size.height - HINT_BAND }),
    [size],
  );
  const x = runnerX(frame, view.wall, view.air);

  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    const down = new Set<number>();
    return {
      down: (id, _point) => {
        const first = down.size === 0;
        down.add(id);
        if (first) submit({ type: "flip" });
      },
      move: () => undefined,
      up: (id) => void down.delete(id),
      cancel: (id) => void down.delete(id),
    };
  }, [isBot, submit]);
  useSeatSink(sink);

  // An accepted flip answers with a sound and sparks where the runner took off, once per flip.
  const wasAir = useRef(0);
  useEffect(() => {
    if (view.air > wasAir.current && view.alive && !isBot) {
      feel.emit("tap", { seat, x: x * frame.scale, y: (RUN_Y - 20) * frame.scale });
    }
    wasAir.current = view.air;
  }, [view.air, view.alive, isBot, feel, seat, x, frame.scale]);

  // The knocked-out runner gets the hit sound, buzz and sparks once, where it fell.
  const ran = useRef(true);
  useEffect(() => {
    if (ran.current && !view.alive) {
      feel.emit("hit", { seat, x: x * frame.scale, y: (RUN_Y - 20) * frame.scale });
    }
    ran.current = view.alive;
  }, [view.alive, feel, seat, x, frame.scale]);

  const state = runState(view);
  const lit = Math.round(speedShare(view.speed) * (PIPS - 1)) + 1;
  const side = Math.max(0, (size.width - (frame.inner[1] - frame.inner[0] + 48) * frame.scale) / 2);
  return (
    <div
      class={`fr fr--${seat} fr--${state}`}
      data-testid={`flip-${seat}`}
      data-state={state}
      data-alive={view.alive ? "true" : "false"}
      data-tick={view.tick}
      data-reduced={reducedMotion ? "true" : "false"}
      style={{ "--fr-side": `${side.toFixed(0)}px` }}
    >
      <svg
        class="fr__world"
        viewBox={`0 0 ${frame.width} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(view.alive ? text.running : text.runnerOut, {
          metres: metres(view.distance),
        })}
      >
        <Corridor seat={seat} frame={frame} distance={view.distance} still={reducedMotion} />
        {view.zones.map((zone) => (
          <ZoneArt key={zone.id} seat={seat} zone={zone} frame={frame} distance={view.distance} />
        ))}
        <Haze seat={seat} frame={frame} />
        <Runner
          seat={seat}
          frame={frame}
          wall={view.wall}
          air={view.air}
          cool={view.cool}
          alive={view.alive}
          tick={view.tick}
          x={x}
          still={reducedMotion}
        />
      </svg>
      <GameScore
        label={text.run}
        value={fill(text.metres, { metres: metres(view.distance) })}
        data-testid={`flip-metres-${seat}`}
      />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={fill(view.rival.alive ? text.metres : text.metresOut, {
          metres: metres(view.rival.distance),
        })}
        data-testid={`flip-rival-${seat}`}
      />
      <GameHint data-testid={`flip-label-${seat}`}>
        {runLabel(view, phase === "countdown", isBot, mode)}
      </GameHint>
      <div class="fr__hud">
        <p class="fr__speed" data-testid={`flip-speed-${seat}`} data-lit={lit}>
          {Array.from({ length: PIPS }, (_, i) => (
            <span key={i} class={i < lit ? "fr__pip fr__pip--on" : "fr__pip"} />
          ))}
        </p>
        <p class="fr__caption">{text.speed}</p>
      </div>
    </div>
  );
}
