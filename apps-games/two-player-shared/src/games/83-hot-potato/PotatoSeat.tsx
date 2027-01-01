import type { GestureSink } from "@web-games/two-player-core";
import type { PotatoView, ThrowAction } from "@web-games/two-player-core/games/83-hot-potato";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { Catcher, Kitchen, Potato, Smoke } from "./art";
import { loserOf, potatoLayout, potatoPoint } from "./layout";
import { text } from "./messages";
import { ThrowBar } from "./ThrowBar";
import "./potato.css";

const caption = (props: SeatProps<PotatoView, ThrowAction>, loser: ReturnType<typeof loserOf>) => {
  const { view, seat, phase, isBot } = props;
  if (loser !== null) return loser === seat ? text.boom : text.safe;
  if (phase === "countdown") return playText.getReady;
  if (view.flight !== null) return view.flight.to === seat ? text.catch : text.inAir;
  if (view.holder !== seat) return text.holdTight;
  if (view.locks[seat] > 0) return text.fumble;
  return isBot ? playText.botAiming : text.tapGreen;
};

/** Sound, buzz and sparks for this seat's throws, fumbles and the blast. */
const useFeedback = ({
  seat,
  view,
  feel,
}: Pick<SeatProps<PotatoView, ThrowAction>, "seat" | "view" | "feel">): void => {
  const throws = useRef(view.throws[seat]);
  const lock = useRef(view.locks[seat]);
  const blown = useRef(view.exploded);
  useEffect(() => {
    const mine = view.throws[seat];
    if (mine > throws.current) feel.emit("tap");
    throws.current = mine;
  }, [view.throws, seat, feel]);
  useEffect(() => {
    const now = view.locks[seat];
    if (now > lock.current) feel.emit("miss");
    lock.current = now;
  }, [view.locks, seat, feel]);
  useEffect(() => {
    if (view.exploded && !blown.current && loserOf(view) === seat) feel.emit("hit");
    blown.current = view.exploded;
  }, [view, seat, feel]);
};

/** One seat of Hot Potato: a catcher, the throw bar near the centre line, and the whole half as a pad. */
export function PotatoSeat(props: SeatProps<PotatoView, ThrowAction>) {
  const { seat, view, submit, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => potatoLayout(size), [size]);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            // Any tap in the half is a throw; the core refuses it unless this seat holds the potato.
            down: () => void submit({ type: "throw" }),
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit],
  );
  useSeatSink(sink);
  useFeedback(props);

  const loser = loserOf(view);
  const holding = view.holder === seat;
  const locked = view.locks[seat] > 0;
  const { point, size: scale } = potatoPoint(layout, view, seat, reducedMotion);
  const rival = seat === "p1" ? "p2" : "p1";
  const state = loser === null ? "open" : loser === seat ? "lost" : "won";

  return (
    <div
      class={`hp hp--${seat} hp--${view.heat}${reducedMotion ? " hp--still" : ""}${locked ? " hp--locked" : ""}`}
      data-testid={`hp-${seat}`}
      data-state={state}
      data-holder={view.holder ?? "none"}
      data-throws={view.throws[seat]}
    >
      <svg
        class="hp__svg"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={text.heat[view.heat]}
      >
        <Kitchen width={size.width} top={layout.catcher.y + 26} height={size.height} />
        <ThrowBar bar={layout.bar} meter={view.meter} own={holding} locked={locked} />
        <Catcher
          x={layout.catcher.x}
          y={layout.catcher.y}
          hands={layout.hands.y}
          flinch={locked || loser === seat}
        />
        {loser === null || loser === seat ? (
          <Potato
            x={point.x}
            y={point.y}
            scale={scale}
            heat={view.heat}
            still={reducedMotion}
            charred={loser === seat}
          />
        ) : null}
        {loser === seat ? <Smoke x={point.x} y={point.y - 8} /> : null}
      </svg>
      <GameScore label={text.passes} value={view.throws[seat]} data-testid={`hp-throws-${seat}`} />
      <GameScore
        label={fill(text.theirPasses, { name: opponentName(props.mode, seat) })}
        value={view.throws[rival]}
        corner="right"
        data-testid={`hp-rival-${seat}`}
      />
      <GameHint class="hp__label" data-testid={`hp-label-${seat}`}>
        {caption(props, loser)}
      </GameHint>
    </div>
  );
}
