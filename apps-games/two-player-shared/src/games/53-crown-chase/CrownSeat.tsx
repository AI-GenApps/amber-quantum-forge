import type { GestureSink, Point } from "@web-games/two-player-core";
import type { CrownAction, CrownView } from "@web-games/two-player-core/games/53-crown-chase";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { Block, CrownArt, Lawn, Runner } from "./art";
import "./crownChase.css";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import {
  frameFor,
  goalShare,
  type HeadingMemory,
  headingOf,
  SEAT_COLOUR,
  STICK_RADIUS,
  seatName,
  seconds,
  wordsFor,
} from "./frame";
import { text } from "./messages";
import { makeStickSink } from "./sink";
import { useCrownFeel } from "./useCrownFeel";

interface MeterProps {
  side: "mine" | "rival";
  steps: number;
  colour: string;
  seat: string;
  who: string;
}

/** A vertical hold-time meter in the margin: the fill is the share of the 15 s goal. */
function Meter({ side, steps, colour, seat, who }: MeterProps) {
  return (
    <div
      class={`crown__meter crown__meter--${side}`}
      data-testid={`crown-meter-${side}-${seat}`}
      data-steps={steps}
    >
      <span class="crown__time">{seconds(steps)}</span>
      <span class="crown__track">
        <span
          class="crown__fill"
          style={{ height: `${Math.round(goalShare(steps) * 100)}%`, background: colour }}
        />
      </span>
      <span class="crown__who" data-long={who.length > 6 || undefined}>
        {who}
      </span>
    </div>
  );
}

/** One seat of Crown Chase: the whole yard upright with you at the bottom, a floating stick under your thumb. */
export function CrownSeat(props: SeatProps<CrownView, CrownAction>) {
  const { seat, view, phase, submit, feel, mode, isBot, size, reducedMotion } = props;
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const [origin, setOrigin] = useState<Point | null>(null);
  const stick = useRef<ReturnType<typeof makeStickSink> | null>(null);
  const sink = useMemo<GestureSink | null>(() => {
    if (isBot) {
      stick.current = null;
      return null;
    }
    stick.current = makeStickSink(submit, setOrigin);
    return stick.current.sink;
  }, [isBot, submit]);
  useSeatSink(sink);

  // A thumb already down when the countdown ends starts the run at once.
  useEffect(() => {
    const held = stick.current?.held();
    if (phase === "playing" && held) submit({ type: "steer", x: held.x, y: held.y });
  }, [phase, submit]);

  const frame = useMemo(() => frameFor(size), [size]);
  useCrownFeel(seat, view, frame, feel, !isBot);
  const myHeading = useRef<HeadingMemory>({ angle: 0 });
  const theirHeading = useRef<HeadingMemory>({ angle: 180 });
  const { me, rival, crown } = view;
  const pushing = Math.hypot(view.stick.x, view.stick.y);
  const mineAngle =
    pushing > 0.05
      ? headingOf(view.stick.x, -view.stick.y, myHeading.current)
      : headingOf(me.vx, me.vy, myHeading.current, 2);
  const theirAngle = headingOf(rival.vx, rival.vy, theirHeading.current, 2);
  const words = wordsFor(crown.holder, isBot, phase, origin !== null);
  const bob = !reducedMotion;
  const crownY = crown.holder === null ? crown.y : crown.y - 5.6;

  return (
    <div
      class={`crown crown--${seat}`}
      data-testid={`crown-${seat}`}
      data-holder={crown.holder ?? "none"}
      data-reduced={reducedMotion ? "true" : "false"}
      data-result={view.result ?? "none"}
    >
      <svg
        class="crown__yard"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        role="img"
        aria-label={fill(text.yard, {
          viewer: props.online ? seatText.youInside : seatName(seat),
          own: seconds(view.banked.you),
          name: opponentName(mode, seat),
          rival: seconds(view.banked.rival),
        })}
      >
        <Lawn vw={frame.vw} vh={frame.vh} />
        {view.obstacles.map((o) => (
          <Block key={`${o.kind}-${o.x.toFixed(1)}-${o.y.toFixed(1)}`} o={o} />
        ))}
        <Runner
          seat={rivalSeat}
          x={rival.x}
          y={rival.y}
          heading={theirAngle}
          immune={view.immune.rival > 0}
          locked={view.lockout.rival > 0}
          testId={`crown-runner-rival-${seat}`}
          arrow={0}
        />
        <Runner
          seat={seat}
          x={me.x}
          y={me.y}
          heading={mineAngle}
          immune={view.immune.you > 0}
          locked={view.lockout.you > 0}
          testId={`crown-runner-me-${seat}`}
          arrow={Math.min(1, pushing)}
        />
        <g
          data-testid={`crown-piece-${seat}`}
          data-holder={crown.holder ?? "none"}
          transform={`translate(${crown.x} ${crownY})`}
        >
          <CrownArt bob={bob && crown.holder === null} testId={`crown-gold-${seat}`} />
        </g>
      </svg>
      <Meter
        side="mine"
        who={sideName(mode, seat)}
        steps={view.banked.you}
        colour={SEAT_COLOUR[seat]}
        seat={seat}
      />
      <Meter
        side="rival"
        who={opponentName(mode, seat)}
        steps={view.banked.rival}
        colour={SEAT_COLOUR[rivalSeat]}
        seat={seat}
      />
      {origin ? (
        <svg class="crown__stick" width={size.width} height={size.height} aria-hidden="true">
          <circle class="crown-stick__base" cx={origin.x} cy={origin.y} r={STICK_RADIUS} />
          <circle
            class="crown-stick__knob"
            data-testid={`crown-knob-${seat}`}
            cx={origin.x + view.stick.x * STICK_RADIUS}
            cy={origin.y - view.stick.y * STICK_RADIUS}
            r={13}
            style={{ fill: SEAT_COLOUR[seat] }}
          />
        </svg>
      ) : null}
      <GameHint class={`crown__label--${words.tone}`} data-testid={`crown-label-${seat}`}>
        {words.text}
      </GameHint>
    </div>
  );
}
