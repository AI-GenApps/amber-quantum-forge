import type { GestureSink } from "@web-games/two-player-core";
import {
  type HammerAction,
  type HammerView,
  isBell,
} from "@web-games/two-player-core/games/59-hammer-strike";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore, TurnPrompt } from "../../layout";
import { opponentName, sideText } from "../../shell/seats";
import {
  fitStage,
  footLabel,
  hammerState,
  MALLET_PIVOT,
  malletAngle,
  PIVOT,
  STAGE,
  swingLabel,
} from "./dial";
import { Bell, Mallet, Needle, PivotBox, Scale } from "./HammerArt";
import { text } from "./messages";
import "./hammerStrike.css";

/** Height kept under the stage for the hint. */
const HINT_ROOM = 36;

/**
 * One seat of Hammer Strike: its own strength scale upright, a needle that sweeps, a mallet and the
 * score. The whole half is the tap pad, so the turned top seat needs no coordinate mapping. A
 * second finger is harmless: the core allows one strike per seat per swing.
 */
export function HammerSeat(props: SeatProps<HammerView, HammerAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: () => void submit({ type: "tap" }),
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit],
  );
  useSeatSink(sink);

  // The stage stops above the hint.
  const frame = fitStage({ width: size.width, height: size.height - HINT_ROOM });
  // The strike shows up in the view as a hit score: that is when the thud, buzz and sparks fire,
  // for a tap and for the automatic strike after 4 s alike.
  useEffect(() => {
    if (view.ownHit === null) return;
    const at = {
      seat,
      x: frame.left + PIVOT.x * frame.scale,
      y: frame.top + PIVOT.y * frame.scale,
    };
    feel.emit(isBell(view.ownHit) ? "score" : "hit", at);
  }, [view.ownHit, feel, seat, frame.left, frame.top, frame.scale]);

  // The step a swing's strike was first seen, for the mallet's swing-in.
  const struckAt = useRef<{ swing: number; tick: number } | null>(null);
  if (!view.struck) struckAt.current = null;
  else if (struckAt.current?.swing !== view.swing) {
    struckAt.current = { swing: view.swing, tick: view.tick };
  }
  const since = struckAt.current === null ? null : view.tick - struckAt.current.tick;

  const state = hammerState(view, seat);
  const bell = isBell(view.ownHit);
  return (
    <div
      class={`ham ham--${seat} ham--${state}`}
      data-testid={`hammer-${seat}`}
      data-state={state}
      data-swing={view.swing}
      data-phase={view.phase}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="ham__stage"
        width={size.width}
        height={size.height - HINT_ROOM}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.gauge, { swing: view.swing, points: view.totals[seat] })}
      >
        <Scale />
        <Bell ringing={bell} still={reducedMotion} />
        <Needle angle={view.angle} struck={view.struck} hit={view.ownHit} />
        <PivotBox dim={view.struck || isBot} />
        <Mallet seat={seat} angle={malletAngle(since, reducedMotion)} />
        {bell ? (
          <text class="ham-bell-call" x={STAGE.width / 2} y="66" text-anchor="middle">
            {text.bell}
          </text>
        ) : null}
        {view.ownHit !== null ? (
          <>
            <text class="ham-cap-label" x="22" y="98">
              {sideText(mode, seat, text.yourHit, text.hit).toUpperCase()}
            </text>
            <text class="ham-hit ham-hit--own" x="22" y="132" data-testid={`hammer-hit-${seat}`}>
              {view.ownHit}
            </text>
          </>
        ) : null}
        {view.rivalHit !== null ? (
          <>
            <text class="ham-cap-label" x={STAGE.width - 22} y="98" text-anchor="end">
              {sideText(mode, rival, text.yourHit, text.hit).toUpperCase()}
            </text>
            <text
              class="ham-hit ham-hit--rival"
              x={STAGE.width - 22}
              y="132"
              text-anchor="end"
              data-testid={`hammer-rival-hit-${seat}`}
            >
              {view.rivalHit}
            </text>
          </>
        ) : null}
        <circle class="ham-grip" cx={MALLET_PIVOT.x} cy={MALLET_PIVOT.y} r="6" />
      </svg>
      <GameScore
        label={text.total}
        value={view.totals[seat]}
        data-testid={`hammer-total-${seat}`}
      />
      <GameScore
        label={opponentName(mode, seat)}
        value={view.totals[rival]}
        corner="right"
        data-testid={`hammer-rival-total-${seat}`}
      />
      <TurnPrompt data-testid={`hammer-swing-${seat}`}>{swingLabel(view)}</TurnPrompt>
      <GameHint class="ham-foot" data-testid={`hammer-label-${seat}`}>
        {footLabel(view, phase === "countdown", isBot)}
      </GameHint>
    </div>
  );
}
