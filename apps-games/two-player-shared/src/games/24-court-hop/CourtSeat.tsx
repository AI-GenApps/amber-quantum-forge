import type { GestureSink, Seat } from "@web-games/two-player-core";
import type { CourtView, JumpAction } from "@web-games/two-player-core/games/24-court-hop";
import { PLAYER_X } from "@web-games/two-player-core/games/24-court-hop";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { seatName } from "../../shell/seats";
import { BallArt, CourtScene, Hopper } from "./CourtArt";
import { frameFor, pipsOf, seatX, seatY } from "./court";
import "./courtHop.css";
import { fill } from "../../i18n";
import { sideText } from "../../shell/seats";
import { text } from "./messages";

/** A tap on pointer down, because the timing of the jump is the skill. One finger per seat counts. */
const makeSink = (onTap: (x: number, y: number) => void): GestureSink => ({
  down: (_id, point) => onTap(point.x, point.y),
  move: () => undefined,
  up: () => undefined,
  cancel: () => undefined,
});

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** Sound and buzz from what changed since the last view, so a 30 fps cap never drops a hit. */
const useRallyFeel = (
  {
    seat,
    view,
    feel,
    frame,
  }: Pick<SeatProps<CourtView, JumpAction>, "seat" | "view" | "feel"> & {
    frame: ReturnType<typeof frameFor>;
  },
  reported: boolean,
): void => {
  const before = useRef<CourtView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!reported || !last || view.tick < last.tick) return;
    const at = {
      seat,
      x: seatX(seat, view.ball.x) * frame.scale,
      y: seatY(frame, view.ball.y) * frame.scale,
    };
    const points = view.score.p1 + view.score.p2;
    if (points > last.score.p1 + last.score.p2) {
      feel.emit(view.score.p1 > last.score.p1 ? "score" : "hit", at);
    } else if (view.hits > last.hits) {
      feel.emit("tap", at);
    }
  }, [seat, view, feel, frame, reported]);
};

/**
 * One seat of Court Hop: the whole court as this seat reads it (its own hopper at the left end),
 * drawn upright. A tap anywhere in the region makes the hopper jump.
 */
export function CourtSeat(props: SeatProps<CourtView, JumpAction>) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const frame = useMemo(() => frameFor(size), [size]);
  const rival = rivalOf(seat);

  const sink = useMemo(
    () =>
      isBot
        ? null
        : makeSink((x, y) => {
            if (submit({ type: "jump" })) feel.emit("tap", { seat, x, y });
          }),
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);
  // The first seat reports the shared rally to the sound and buzz layer, once for both.
  useRallyFeel({ seat, view, feel, frame }, seat === "p1");

  const serving = view.phase === "serve" && phase === "playing";
  const label = isBot
    ? text.botPlays
    : phase === "countdown"
      ? text.getReady
      : serving
        ? view.server === seat
          ? text.yourServe
          : sideText(mode, rival, text.youServe, text.serves)
        : text.tapJump;
  const mine = pipsOf(view.score[seat], view.target);
  const theirs = pipsOf(view.score[rival], view.target);

  return (
    <div
      class={`court court--${seat}`}
      data-testid={`court-${seat}`}
      data-phase={phase}
      data-rally={view.phase}
      data-hits={view.hits}
      data-points-mine={view.score[seat]}
      data-points-rival={view.score[rival]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="court__scene"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.court, {
          name: seatName(seat),
          own: view.score[seat],
          rival: view.score[rival],
          target: view.target,
        })}
      >
        <CourtScene frame={frame} seat={seat} />
        <Hopper
          seat={rival}
          viewer={seat}
          px={PLAYER_X[rival]}
          racket={view.rackets[rival]}
          recover={view.jumps[rival].recover}
          frame={frame}
          testId={`court-hopper-rival-${seat}`}
        />
        <Hopper
          seat={seat}
          viewer={seat}
          px={PLAYER_X[seat]}
          racket={view.rackets[seat]}
          recover={view.jumps[seat].recover}
          frame={frame}
          testId={`court-hopper-me-${seat}`}
        />
        <BallArt ball={view.ball} seat={seat} frame={frame} streak={!reducedMotion} />
      </svg>
      <div class="court__hud" aria-hidden="true">
        <span class="court__pips court__pips--mine" data-testid={`court-pips-mine-${seat}`}>
          {mine.map((full, i) => (
            <i key={i} class={full ? "court__pip court__pip--full" : "court__pip"} />
          ))}
        </span>
        <span class="court__pips court__pips--rival" data-testid={`court-pips-rival-${seat}`}>
          {theirs.map((full, i) => (
            <i key={i} class={full ? "court__pip court__pip--full" : "court__pip"} />
          ))}
        </span>
      </div>
      <GameHint data-testid={`court-label-${seat}`}>{label}</GameHint>
    </div>
  );
}
