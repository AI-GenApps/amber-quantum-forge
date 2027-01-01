import {
  type CarAction,
  type CarClashView,
  TARGET_HITS,
} from "@web-games/two-player-core/games/98-car-clash";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { GameScore } from "../../layout";
import { boardViewer, sideName, sideText } from "../../shell/seats";
import { Arena, Burst, Car, Plank } from "./art";
import { Controls } from "./controls";
import { text } from "./messages";
import "./carClash.css";
import {
  captionFor,
  HUD_HEIGHT,
  jumpLabel,
  layoutFor,
  MULTI_TOUCH,
  SEAT_COLOUR,
  upY,
  VIEW,
  VIEW_BOX,
} from "./frame";

type Props = SeatProps<CarClashView, CarAction>;

const touchPointsNow = (): number =>
  typeof navigator === "undefined" ? 0 : (navigator.maxTouchPoints ?? 0);

interface Hit {
  readonly x: number;
  readonly y: number;
  readonly own: boolean;
}

/** The heads hit during the current freeze: each lands where it was when the point was scored. */
const useHits = (view: CarClashView): readonly Hit[] => {
  const memory = useRef<{ own: number; rival: number; hits: readonly Hit[] }>({
    own: view.hits.own,
    rival: view.hits.rival,
    hits: [],
  });
  const seen = memory.current;
  const next: Hit[] = view.frozen ? [...seen.hits] : [];
  if (view.hits.own > seen.own) next.push({ ...view.rival.head, own: false });
  if (view.hits.rival > seen.rival) next.push({ ...view.own.head, own: true });
  memory.current = { own: view.hits.own, rival: view.hits.rival, hits: next };
  return next;
};

/** Sound, buzz and sparks: a landed hit scores, a hit taken shakes; each seat reports its own jumps. */
const useCarFeel = ({ seat, view, feel }: Props, frame: { scale: number }): void => {
  const before = useRef<CarClashView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick < last.tick) return;
    const px = (head: { x: number; y: number }) => ({
      seat,
      x: (head.x - VIEW.x) * frame.scale,
      y: (upY(head.y) - VIEW.y) * frame.scale,
    });
    if (view.hits.own > last.hits.own) feel.emit("score", px(last.rival.head));
    if (view.hits.rival > last.hits.rival) feel.emit("hit", px(last.own.head));
    if (view.own.lock > last.own.lock) feel.emit("tap", px(view.own));
    else if (view.own.flip > last.own.flip) feel.emit("tap", px(view.own));
    if (seat === "p1" && view.events.includes("bump")) feel.emit("tap", px(view.own));
  }, [seat, view, feel, frame]);
};

/** One seat of Car Clash: the whole arena upright, this seat's car on the left, buttons below. */
export function CarSeat(props: Props) {
  const { seat, view, phase, mode, isBot, submit, size, reducedMotion } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const room = props.online === true;
  const wide = room && size.width >= 520 && size.width > size.height;
  const layout = useMemo(() => {
    if (!room) return layoutFor(size);
    const width = wide ? size.width - 256 : size.width;
    const height = size.height - (wide ? 54 : 188);
    const scale = Math.min(width / VIEW.width, height / VIEW.height);
    return { arena: Math.round(scale * VIEW.height), scale };
  }, [room, size, wide]);
  const toggle = useMemo(() => touchPointsNow() < MULTI_TOUCH, []);
  const hits = useHits(view);
  useCarFeel(props, layout);

  const motion = !reducedMotion;
  const caption = captionFor(view, phase, isBot, toggle, mode, seat);

  return (
    <div
      class={`cc cc--${seat}${room ? " cc--room" : ""}${wide ? " cc--wide" : ""}`}
      data-testid={`cc-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-hits-mine={view.hits.own}
      data-hits-rival={view.hits.rival}
      data-frozen={view.frozen ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      {!room && <div class="cc__hud" style={{ height: `${HUD_HEIGHT}px` }} aria-hidden="true" />}
      <GameScore
        label={sideText(mode, seat, text.yourHits, text.theirHits)}
        value={view.hits.own}
        of={TARGET_HITS}
        data-testid={`cc-pips-mine-${seat}`}
        data-hits={view.hits.own}
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[seat]}` }}
      />
      <GameScore
        corner="right"
        label={sideText(mode, rival, text.yourHits, text.theirHits)}
        value={view.hits.rival}
        of={TARGET_HITS}
        data-testid={`cc-pips-rival-${seat}`}
        data-hits={view.hits.rival}
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[rival]}` }}
      />
      <div class="cc__stage" style={room ? undefined : { height: `${layout.arena}px` }}>
        <svg
          class="cc__arena"
          width={room ? Math.round(layout.scale * VIEW.width) : size.width}
          height={layout.arena}
          viewBox={VIEW_BOX}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={fill(text.arena, {
            viewer: boardViewer(seat, props.online),
            me: sideName(mode, seat),
            mine: view.hits.own,
            them: sideName(mode, rival),
            theirs: view.hits.rival,
          })}
        >
          <Arena tick={view.tick} drift={motion} />
          {view.frozen ? (
            <rect
              class="cc-flash"
              x="0"
              y="0"
              width="140"
              height="70"
              data-testid={`cc-flash-${seat}`}
            />
          ) : null}
          <Plank angle={view.plank.angle} testId={`cc-plank-${seat}`} />
          <Car
            car={view.rival}
            colour={SEAT_COLOUR[rival]}
            testId={`cc-car-rival-${seat}`}
            motion={motion}
            tick={view.tick}
          />
          <Car
            car={view.own}
            colour={SEAT_COLOUR[seat]}
            testId={`cc-car-own-${seat}`}
            motion={motion}
            tick={view.tick}
          />
          {hits.map((hit, i) => (
            <Burst
              key={i}
              x={hit.x}
              y={hit.y}
              open={motion ? 1 : 0.5}
              testId={`cc-burst-${seat}-${hit.own ? "own" : "rival"}`}
            />
          ))}
        </svg>
        <p
          class={`duo-hud duo-hud--prompt duo-hud--teach cc__caption cc__caption--${caption.tone}`}
          data-testid={`cc-caption-${seat}`}
        >
          {caption.text}
        </p>
      </div>
      <Controls
        seat={seat}
        toggle={toggle}
        driving={view.own.driving}
        jump={jumpLabel(view.own)}
        disabled={isBot || view.ended}
        playing={phase === "playing"}
        colour={SEAT_COLOUR[seat]}
        submit={submit}
      />
    </div>
  );
}
