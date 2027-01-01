import type { GestureSink, Seat } from "@web-games/two-player-core";
import {
  CHEESE_TO_WIN,
  type CheeseAction,
  type CheeseView,
} from "@web-games/two-player-core/games/80-cheese-dash";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { opponentName } from "../../shell/seats";
import { CheeseWedge, MouseBody, PawArm, PawStrip, YardFloor } from "./art";
import { text } from "./messages";
import "./cheeseDash.css";
import { frameFor, labelFor, viewBoxOf } from "./frame";
import { useCheeseFeel } from "./useCheeseFeel";

/** Height kept under the yard for the run hint. */
const HINT_ROOM = 48;

/** The run pad: one finger per seat, press to run and release to turn. */
const makeSink = (
  finger: { current: number | null },
  submit: (action: CheeseAction) => boolean,
): GestureSink => {
  const lift = (id: number): void => {
    if (id !== finger.current) return;
    finger.current = null;
    submit({ type: "press", down: false });
  };
  return {
    down(id) {
      // A second finger in the same half is ignored.
      if (finger.current !== null) return;
      finger.current = id;
      submit({ type: "press", down: true });
    },
    move: () => undefined,
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** One seat of Cheese Dash: its half of the shared yard, upright, with a big run pad. */
export function CheeseSeat(props: SeatProps<CheeseView, CheeseAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  // The yard stops above the run hint.
  const online = props.online === true;
  const yardHeight = size.height - (online ? 56 : HINT_ROOM);
  const frame = useMemo(
    () => frameFor({ width: size.width, height: yardHeight }, online),
    [size.width, yardHeight, online],
  );
  const finger = useRef<number | null>(null);
  const sink = useMemo(() => (isBot ? null : makeSink(finger, submit)), [isBot, submit]);
  useSeatSink(sink);
  useCheeseFeel(seat, view, frame, feel);

  // A finger already down when the countdown ends starts running at once.
  useEffect(() => {
    if (phase === "playing" && finger.current !== null) submit({ type: "press", down: true });
  }, [phase, submit]);

  const me = view.mice[seat];
  const label = labelFor(view.winner, seat, isBot, me.pressed, me.dazed > 0, props.mode);
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const turned = seat === "p2" ? "rotate(180 180 320)" : undefined;

  return (
    <div
      class={`cd cd--${seat}`}
      data-testid={`cheese-${seat}`}
      data-state={view.winner === "draw" ? "draw" : state}
      data-reduced={reducedMotion ? "true" : "false"}
      data-pressed={me.pressed ? "true" : "false"}
    >
      <svg
        class="cd__yard"
        width={size.width}
        height={yardHeight}
        viewBox={viewBoxOf(online)}
        preserveAspectRatio={online ? "xMidYMid meet" : "xMidYMin meet"}
        role="img"
        aria-label={fill(online ? text.yardYou : text.yardSide, {
          side: seat === "p1" ? seatText.red : seatText.blue,
          mine: view.scores[seat],
          theirs: view.scores[rival],
          name: opponentName(mode, seat),
        } as never)}
      >
        <g transform={turned}>
          <YardFloor />
          {view.paws.map((paw) => (
            <PawStrip key={`s${paw.id}`} paw={paw} still={reducedMotion} />
          ))}
          {view.cheese ? <CheeseWedge at={view.cheese} still={reducedMotion} /> : null}
          {(["p1", "p2"] as const).map((who) => (
            <MouseBody
              key={who}
              seat={who}
              {...view.mice[who]}
              tick={view.tick}
              still={reducedMotion}
              mine={who === seat}
            />
          ))}
          {view.paws.map((paw) => (
            <PawArm key={`a${paw.id}`} paw={paw} />
          ))}
        </g>
      </svg>
      <GameScore
        class="duo-hud--foot"
        label={text.cheese}
        value={view.scores[seat]}
        of={CHEESE_TO_WIN}
        data-testid={`cheese-own-${seat}`}
        data-count={view.scores[seat]}
      />
      <GameScore
        class="duo-hud--foot"
        label={opponentName(mode, seat)}
        value={view.scores[rival]}
        corner="right"
        data-testid={`cheese-rival-${seat}`}
        data-count={view.scores[rival]}
      />
      {(!props.online || phase !== "match-end") && (
        <GameHint
          class={`cd__pad cd__pad--${label.tone}${isBot ? " cd__pad--bot" : ""}`}
          data-testid={`cheese-label-${seat}`}
        >
          {label.text}
        </GameHint>
      )}
    </div>
  );
}
