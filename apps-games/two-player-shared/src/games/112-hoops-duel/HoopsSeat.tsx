import type { GestureSink } from "@web-games/two-player-core";
import {
  type HoopsAction,
  type HoopsView,
  SHOT_CLOCK,
} from "@web-games/two-player-core/games/112-hoops-duel";
import { useMemo, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { boardViewer, sideName, sideText, subjectName } from "../../shell/seats";
import { Ball, Court, Player } from "./Art";
import { useHoopsFeel } from "./feel";
import {
  captionFor,
  clockUsed,
  frameFor,
  pipsOf,
  SEAT_COLOUR,
  STICK_RADIUS,
  secondsLeft,
  VB,
} from "./frame";
import { text } from "./messages";
import "./hoops.css";
import { makeHoopsSink, type StickDraw } from "./stick";

type Props = SeatProps<HoopsView, HoopsAction>;

const Pips = ({ baskets, colour, testId }: { baskets: number; colour: string; testId: string }) => (
  <span class="hd-pips" data-testid={testId} data-baskets={baskets}>
    {pipsOf(baskets).map((on, i) => (
      <i
        key={i}
        class={on ? "hd-pip hd-pip--on" : "hd-pip"}
        style={on ? { background: colour } : undefined}
      />
    ))}
  </span>
);

/** One seat of Hoops Duel: the whole court upright, this seat's half at the bottom and the far hoop to shoot at. */
export function HoopsSeat(props: Props) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const frame = useMemo(() => frameFor(size), [size]);
  const [draw, setDraw] = useState<StickDraw | null>(null);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : makeHoopsSink(submit, setDraw, (at) => feel.emit("tap", { seat, x: at.x, y: at.y })),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);
  useHoopsFeel({ seat, view, feel, size, frame, reported: seat === "p1" });

  const motion = !reducedMotion;
  const caption = captionFor(view, seat, phase, isBot, mode);
  const margin = `${Math.max(0, frame.margin - 6)}px`;
  const used = clockUsed(view.shotLeft);
  const seconds = secondsLeft(view.tick);

  return (
    <div
      class={`hd hd--${seat}`}
      data-testid={`hd-${seat}`}
      data-phase={phase}
      data-court={view.phase}
      data-tick={view.tick}
      data-baskets-mine={view.baskets[seat]}
      data-baskets-rival={view.baskets[rival]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="hd__svg"
        width={size.width}
        height={size.height}
        viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.court, {
          viewer: boardViewer(seat, props.online),
          me: sideName(mode, seat),
          mine: view.baskets[seat],
          them: sideName(mode, rival),
          theirs: view.baskets[rival],
        })}
      >
        <Court seat={seat} />
        <Player
          player={view.rival}
          tone={rival}
          faces={1}
          clock={null}
          pulse={false}
          testId={`hd-player-rival-${seat}`}
        />
        <Player
          player={view.me}
          tone={seat}
          faces={-1}
          clock={view.me.carrying ? 1 - used : null}
          pulse={motion && view.me.carrying}
          testId={`hd-player-own-${seat}`}
        />
        <Ball ball={view.ball} spin={motion} />
      </svg>
      {draw ? (
        <svg class="hd__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="hd-stick__base" cx={draw.origin.x} cy={draw.origin.y} r={STICK_RADIUS} />
          <circle
            class="hd-stick__knob"
            data-testid={`hd-knob-${seat}`}
            cx={draw.origin.x + draw.tilt.x * STICK_RADIUS}
            cy={draw.origin.y + draw.tilt.y * STICK_RADIUS}
            r="14"
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      <div class="hd__side hd__side--left" style={{ width: margin }} aria-hidden="true">
        <div class="duo-hud duo-hud--inline hd__badge">
          <span class="duo-hud__label">
            {props.online
              ? sideText(mode, rival, text.yourBaskets, text.theirBaskets)
              : fill(text.sideBaskets, { name: subjectName(mode, rival) })}
          </span>
          <Pips
            baskets={view.baskets[rival]}
            colour={SEAT_COLOUR[rival]}
            testId={`hd-pips-rival-${seat}`}
          />
        </div>
        <div class="duo-hud duo-hud--inline hd__badge">
          <span class="duo-hud__label">
            {props.online
              ? sideText(mode, seat, text.yourBaskets, text.theirBaskets)
              : fill(text.sideBaskets, { name: subjectName(mode, seat) })}
          </span>
          <Pips
            baskets={view.baskets[seat]}
            colour={SEAT_COLOUR[seat]}
            testId={`hd-pips-mine-${seat}`}
          />
        </div>
      </div>
      <div class="hd__side hd__side--right" style={{ width: margin }}>
        <p
          class="duo-hud duo-hud--inline hd__time"
          data-testid={`hd-time-${seat}`}
          aria-hidden="true"
        >
          {seconds}s
        </p>
        <p
          class={`duo-hud duo-hud--inline hd__caption hd__caption--${caption.tone}`}
          data-testid={`hd-caption-${seat}`}
          role="status"
        >
          {caption.text}
        </p>
        <div
          class="hd__bar"
          aria-hidden="true"
          data-testid={`hd-shot-${seat}`}
          data-left={(view.shotLeft / SHOT_CLOCK).toFixed(2)}
        >
          <i class="hd__bar-fill" style={{ width: `${(view.shotLeft / SHOT_CLOCK) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}
