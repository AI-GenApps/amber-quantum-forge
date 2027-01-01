import type { GestureSink, Point } from "@web-games/two-player-core";
import type {
  TennisAction,
  TennisEvent,
  TennisView,
} from "@web-games/two-player-core/games/102-table-tennis";
import { NET_Y, TARGET_POINTS } from "@web-games/two-player-core/games/102-table-tennis";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint, GameScore } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { boardViewer, sideName } from "../../shell/seats";
import { SEAT_COLOUR } from "./colours";
import { farRacketOpacity, frameFor, type TableFrame, toPixel, toTable, viewBoxOf } from "./frame";
import { text } from "./messages";
import { Ball, Racket } from "./Pieces";
import { Table } from "./Table";
import "./tennis.css";

/** Earlier ball positions kept for the trail. */
const TRAIL = 10;

/** One finger per seat drives the racket: the target is where the finger is, in the seat's own frame. */
const makeSink = (
  frame: TableFrame,
  online: boolean,
  submit: (action: TennisAction) => boolean,
): GestureSink => {
  let active: number | null = null;
  const send = (point: Point): void => {
    const target = toTable(frame, point);
    submit({ type: "move", x: target.x, y: target.y });
  };
  const lift = (id: number): void => {
    if (id !== active) return;
    active = null;
    submit({ type: "release" });
  };
  return {
    down(id, point) {
      if (active !== null || (online && toTable(frame, point).y < NET_Y)) return;
      active = id;
      send(point);
    },
    move(id, point) {
      if (id === active) send(point);
    },
    up: (id) => lift(id),
    cancel: lift,
  };
};

/** Remembers the last few ball positions (it bends with spin) while motion is allowed. */
const useTrail = (view: TennisView, enabled: boolean): readonly Point[] => {
  const trail = useRef<Point[]>([]);
  const seen = useRef(-1);
  if (!enabled || !view.ball) {
    trail.current = [];
    seen.current = view.tick;
  } else if (view.tick !== seen.current) {
    if (view.tick < seen.current) trail.current = [];
    seen.current = view.tick;
    trail.current = [...trail.current, { x: view.ball.x, y: view.ball.y }].slice(-TRAIL);
  }
  return trail.current;
};

/** Sound, buzz and sparks for what happened in the last step; the first seat reports for both. */
const useTennisFeel = (
  { seat, view, feel }: Pick<SeatProps<TennisView, TennisAction>, "seat" | "view" | "feel">,
  frame: TableFrame,
): void => {
  const spoken = useRef<readonly TennisEvent[] | null>(null);
  useEffect(() => {
    if (seat !== "p1" || view.events === spoken.current) return;
    spoken.current = view.events;
    const at = toPixel(frame, view.ball ?? view.own);
    for (const event of view.events) {
      if (event === "hit") feel.emit("tap", { seat, x: at.x, y: at.y });
      else if (event === "point") feel.emit("score", { seat, x: at.x, y: at.y });
      else if (event === "out" || event === "stuck") feel.emit("miss");
    }
  }, [seat, view.events, view.ball, view.own, frame, feel]);
};

/** The tag beside the table is too narrow for a long name, so its coloured edge stands for it. */
const tag = (name: string) => (name.length > 5 ? <span class="sr-only">{name}</span> : name);

const statusText = (
  { seat, mode, isBot }: Pick<SeatProps<TennisView>, "seat" | "mode" | "isBot">,
  view: TennisView,
): string => {
  if (view.phase !== "pause") return "";
  if (isBot) return seatText.bot;
  if (view.points.p1 + view.points.p2 === 0) {
    return view.server === seat ? text.serve : text.drag;
  }
  if (view.lastPoint === null) return "";
  if (view.lastPoint === seat) return text.point;
  const name = sideName(mode, view.lastPoint);
  return fill(text.pointTo, { name });
};

/** One seat of Table Tennis: its end of the table, the net, both rackets and the ball, drawn upright. */
export function TennisSeat(props: SeatProps<TennisView, TennisAction>) {
  const { seat, view, phase, mode, isBot, submit, size, reducedMotion } = props;
  const online = props.online === true;
  const frame = useMemo(() => frameFor(size, online), [size, online]);
  const sink = useMemo(
    () => (isBot ? null : makeSink(frame, online, submit)),
    [isBot, frame, online, submit],
  );
  useSeatSink(sink);
  useTennisFeel(props, frame);

  const trail = useTrail(view, !reducedMotion);
  const rival = seat === "p1" ? "p2" : "p1";
  const playing = phase === "playing";
  const status = playing ? statusText(props, view) : "";

  return (
    <div
      class={`tennis tennis--${seat}`}
      data-testid={`tennis-${seat}`}
      data-phase={phase}
      data-rally={view.phase}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="tennis__table"
        viewBox={viewBoxOf(frame)}
        preserveAspectRatio="none"
        role="img"
        aria-label={fill(text.table, { viewer: boardViewer(seat, props.online) })}
      >
        <Table online={online} seat={seat} frame={frame} />
        <Racket
          x={view.rival.x}
          y={view.rival.y}
          opacity={online ? 1 : farRacketOpacity(view.rival.y)}
          seat={rival}
          far
          testId={`racket-rival-${seat}`}
        />
        {view.ball ? (
          <Ball x={view.ball.x} y={view.ball.y} spin={view.ball.spin} trail={trail} />
        ) : null}
        <Racket
          x={view.own.x}
          y={view.own.y}
          seat={seat}
          held={view.own.held}
          testId={`racket-own-${seat}`}
        />
      </svg>
      <GameScore
        label={tag(sideName(mode, seat))}
        value={view.points[seat]}
        of={TARGET_POINTS}
        data-testid={`points-${seat}`}
        data-own={view.points[seat]}
        data-rival={view.points[rival]}
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[seat]}` }}
      />
      <GameScore
        corner="right"
        label={tag(sideName(mode, rival))}
        value={view.points[rival]}
        of={TARGET_POINTS}
        style={{ borderBottom: `3px solid ${SEAT_COLOUR[rival]}` }}
      />
      {status ? <GameHint data-testid={`status-${seat}`}>{status}</GameHint> : null}
    </div>
  );
}
