import type { GestureSink, Point } from "@web-games/two-player-core";
import {
  AIM_TICKS,
  type FlickAction,
  type FlickView,
  MIN_PULL,
  TARGET_GOALS,
} from "@web-games/two-player-core/games/27-flick-soccer";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { useHudText } from "../../layout/Hud";
import { boardViewer, sideName } from "../../shell/seats";
import { Ball, Band, Disc, Pitch, PitchDefs } from "./Art";
import "./flick.css";
import { fill } from "../../i18n";
import { useFlickFeel } from "./feel";
import {
  discAt,
  type Frame,
  flickLabel,
  frameFor,
  pixelToPitch,
  pullBetween,
  SEAT_COLOUR,
  VB,
} from "./geometry";
import { text } from "./messages";
import { statusText } from "./status";

const HINT_MS = 1600;

type Props = SeatProps<FlickView, FlickAction>;

const Pips = ({ goals, colour, testId }: { goals: number; colour: string; testId: string }) => (
  <span class="fs-pips" data-testid={testId} data-goals={goals}>
    {Array.from({ length: TARGET_GOALS }, (_, i) => (
      <i
        key={i}
        class={i < goals ? "fs-pip fs-pip--on" : "fs-pip"}
        style={i < goals ? { background: colour } : undefined}
      />
    ))}
  </span>
);

/**
 * The seat to move presses on one of its own discs, pulls back (a band stretches from the disc)
 * and lifts to flick it. One finger per seat; the shell turns the top copy and mirrors the touch.
 */
const useFlickSink = (
  { isBot, submit }: Pick<Props, "isBot" | "submit">,
  latest: { current: { live: boolean; frame: Frame; view: FlickView } },
  tell: (text: string) => void,
): void => {
  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) return null;
    let active: { id: number; disc: number; at: Point; pull: number } | null = null;
    const toPitch = (point: Point): Point => pixelToPitch(latest.current.frame, point);
    return {
      down: (id, point) => {
        if (active !== null || !latest.current.live) return;
        const disc = discAt(latest.current.view.me, toPitch(point));
        const piece = disc === null ? undefined : latest.current.view.me[disc];
        if (disc === null || !piece) return;
        active = { id, disc, at: { x: piece.x, y: piece.y }, pull: 0 };
        submit({ type: "aim", disc, dx: 0, dy: 0 });
      },
      move: (id, point) => {
        if (!active || id !== active.id) return;
        if (!latest.current.live) {
          active = null;
          return;
        }
        const pull = pullBetween(active.at, toPitch(point));
        active.pull = Math.hypot(pull.dx, pull.dy);
        submit({ type: "aim", disc: active.disc, ...pull });
      },
      up: (id) => {
        if (!active || id !== active.id) return;
        const short = active.pull < MIN_PULL;
        active = null;
        submit({ type: "release" });
        if (short) tell(text.pullDiscFurther);
      },
      cancel: (id) => {
        if (!active || id !== active.id) return;
        active = null;
        submit({ type: "cancel" });
      },
    };
  }, [isBot, submit, latest, tell]);
  useSeatSink(sink);
};

/** One seat of Flick Soccer: the whole pitch upright, this seat's goal at the bottom. */
export function FlickSeat(props: Props) {
  const { seat, view, phase, mode, isBot, size, feel, reducedMotion } = props;
  const playing = phase === "playing";
  const live = playing && view.myTurn && !isBot && !view.over;
  const frame = useMemo(() => frameFor(size), [size]);
  const latest = useRef({ live, frame, view });
  latest.current = { live, frame, view };
  const [hint, setHint] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const tell = useMemo(
    () => (text: string) => {
      setHint(text);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setHint(null), HINT_MS);
    },
    [],
  );
  useFlickSink(props, latest, tell);
  useFlickFeel({
    seat,
    view,
    feel,
    frame,
    voice: !isBot && (mode === "bot" || view.turn === seat),
  });

  const rival = seat === "p1" ? "p2" : "p1";
  const aiming = view.phase === "aim" && !view.over;
  const held = view.pull ? view.me[view.pull.disc] : undefined;
  const clock = aiming && view.myTurn && playing ? view.aimLeft / AIM_TICKS : 0;
  const status = useHudText(statusText(view, playing, isBot, hint, mode));
  const margin = `${Math.max(0, frame.margin - 6)}px`;
  const motion = !reducedMotion;

  return (
    <div
      class={`fs fs--${seat}${live ? " fs--live" : ""}`}
      data-testid={`fs-${seat}`}
      data-phase={phase}
      data-stage={view.phase}
      data-turn={view.myTurn ? "yours" : "rival"}
      data-flicks={view.flicks[seat]}
      data-goals-mine={view.goals[seat]}
      data-goals-rival={view.goals[rival]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="fs__svg"
        width={size.width}
        height={size.height}
        viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.pitch, {
          viewer: boardViewer(seat, props.online),
          own: sideName(mode, seat),
          ownGoals: view.goals[seat],
          rival: sideName(mode, rival),
          rivalGoals: view.goals[rival],
          target: TARGET_GOALS,
        })}
      >
        <PitchDefs />
        <Pitch seat={seat} />
        {view.rival.map((piece, i) => (
          <Disc
            key={`r${i}`}
            piece={piece}
            tone={rival}
            index={i}
            side="rival"
            lit={false}
            dim={false}
            held={false}
            spin={false}
          />
        ))}
        {view.me.map((piece, i) => (
          <Disc
            key={`m${i}`}
            piece={piece}
            tone={seat}
            index={i}
            side="own"
            lit={aiming && view.myTurn}
            dim={aiming && !view.myTurn}
            held={view.pull?.disc === i}
            spin={motion}
          />
        ))}
        <Ball piece={view.ball} spin={motion} />
        {view.pull && held ? <Band disc={held} pull={view.pull} /> : null}
      </svg>
      <div class="fs__side fs__side--left" style={{ width: margin }} aria-hidden="true">
        <div class="duo-hud duo-hud--inline fs__badge" data-testid={`fs-rival-${seat}`}>
          <span class="duo-hud__label">{fill(text.goals, { name: sideName(mode, rival) })}</span>
          <Pips
            goals={view.goals[rival]}
            colour={SEAT_COLOUR[rival]}
            testId={`fs-pips-rival-${seat}`}
          />
        </div>
        <div class="duo-hud duo-hud--inline fs__badge" data-testid={`fs-mine-${seat}`}>
          <span class="duo-hud__label">{fill(text.goals, { name: sideName(mode, seat) })}</span>
          <Pips
            goals={view.goals[seat]}
            colour={SEAT_COLOUR[seat]}
            testId={`fs-pips-mine-${seat}`}
          />
        </div>
      </div>
      <div class="fs__side fs__side--right" style={{ width: margin }}>
        <p
          class="duo-hud duo-hud--inline fs__count"
          data-testid={`fs-count-${seat}`}
          aria-hidden="true"
        >
          {flickLabel(view, seat)}
        </p>
        <p
          class="duo-hud duo-hud--inline fs__status"
          data-testid={`fs-status-${seat}`}
          role="status"
        >
          {status}
        </p>
        <div
          class="fs__clock"
          aria-hidden="true"
          data-testid={`fs-clock-${seat}`}
          data-fill={clock.toFixed(2)}
        >
          <i class="fs__clock-fill" style={{ width: `${Math.max(0, clock) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}
