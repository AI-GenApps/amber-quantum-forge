import type { GestureSink } from "@web-games/two-player-core";
import {
  type CannonAction,
  type CannonView,
  WIND_CONFIG,
} from "@web-games/two-player-core/games/25-cannon-duel";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { WindGauge } from "../../kits/aim";
import { TurnPrompt } from "../../layout";
import { opponentName, sideSays } from "../../shell/seats";
import { Arena } from "./Arena";
import { ARENA_VIEW } from "./geometry";
import { ShotBars } from "./ShotBars";
import { placeInSeat } from "./seatPlace";
import "./cannon.css";

const STOP: CannonAction = { type: "stop" };

/** One line that tells the seat what is going on. */
const statusText = (
  view: CannonView,
  playing: boolean,
  isBot: boolean,
  mode: SeatProps["mode"],
): string => {
  if (!playing && view.stage !== "over") return "Get ready";
  if (view.stage === "over") {
    if (view.winner === null) return "Out of shells: a draw";
    return view.winner === view.you
      ? "Direct hit!"
      : `${sideSays(mode, view.you, "were", "was")} hit`;
  }
  if (view.stage === "beat" && view.last) {
    if (!view.last.byYou) return `${opponentName(mode, view.you)} missed`;
    if (view.last.end === "out") return "Out of the arena";
    return view.last.landing.x < view.rival.x ? "Too short" : "Too long";
  }
  if (view.stage === "flight") return view.yourTurn ? "Shell away" : "Incoming";
  if (!view.yourTurn) return isBot ? "Bot is aiming" : `${opponentName(mode, view.you)} is aiming`;
  if (isBot) return "Bot is aiming";
  return view.stage === "angle" ? "Stop the angle" : "Stop the power";
};

/** One seat of Cliff Cannons: the arena, the wind, the two bars and a big Stop button. */
export function CannonSeat({
  seat,
  view,
  submit,
  feel,
  isBot,
  mode,
  phase,
  size,
  reducedMotion,
  online,
}: SeatProps<CannonView, CannonAction>) {
  const playing = phase === "playing";
  const live = playing && view.yourTurn && !isBot;
  const arena = useRef<SVGSVGElement>(null);
  const latest = useRef({ live, submit, feel, seat, size });
  latest.current = { live, submit, feel, seat, size };

  const stop = useMemo(
    () => (): void => {
      const now = latest.current;
      if (!now.live) return;
      if (now.submit(STOP)) {
        now.feel.emit("tap", { seat: now.seat, x: now.size.width / 2, y: now.size.height - 40 });
      }
    },
    [],
  );

  // Tapping anywhere in the lower half of the seat locks the bar too.
  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              if (point.y >= latest.current.size.height / 2) stop();
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, stop],
  );
  useSeatSink(sink);

  // Feel: a puff and a sound where a miss lands, a burst on the cannon that was hit.
  const shotsSeen = useRef(view.shotNo);
  useEffect(() => {
    if (view.shotNo === shotsSeen.current) return;
    shotsSeen.current = view.shotNo;
    const last = view.last;
    if (!last?.byYou || last.end === "hit") return;
    feel.emit("miss");
    if (last.end === "ground") {
      feel.emit("tap", { seat, ...placeInSeat(arena.current, ARENA_VIEW, last.landing, size) });
    }
  }, [view.shotNo, view.last, feel, seat, size]);
  const burstSeen = useRef(false);
  useEffect(() => {
    const won = view.winner === view.you;
    if (won && !burstSeen.current) {
      feel.emit("hit", { seat, ...placeInSeat(arena.current, ARENA_VIEW, view.rival, size) });
    }
    burstSeen.current = won;
  }, [view.winner, view.you, view.rival, feel, seat, size]);

  const hint = live
    ? view.stage === "power"
      ? "locks the power and fires"
      : view.stage === "angle"
        ? "locks the angle"
        : "shell in flight"
    : isBot
      ? "bot plays this side"
      : "wait for your turn";
  return (
    <div
      class={`cd-seat cd-seat--${seat}${live ? " cd-seat--live" : ""}`}
      data-testid={`cannon-${seat}`}
      data-stage={view.stage}
      data-phase={phase}
    >
      <header class="cd-head">
        <TurnPrompt class="duo-hud--inline cd-status" data-testid={`status-${seat}`}>
          {statusText(view, playing, isBot, mode)}
        </TurnPrompt>
        <div class="cd-wind">
          <WindGauge wind={{ accel: view.wind }} maxStrength={WIND_CONFIG.maxStrength} />
        </div>
      </header>
      <div class="cd-arena-box">
        <Arena view={view} reducedMotion={reducedMotion} svgRef={arena} />
      </div>
      <ShotBars
        stage={view.stage}
        marker={view.marker}
        angle={view.angle}
        power={view.power}
        live={playing && view.yourTurn}
      />
      <button
        type="button"
        class="cd-stop"
        data-testid={`stop-${seat}`}
        disabled={!live}
        onClick={stop}
      >
        <span class="cd-stop__word">{isBot ? "Bot" : "Stop"}</span>
        {!online || live ? <span class="cd-stop__hint">{hint}</span> : null}
      </button>
    </div>
  );
}
