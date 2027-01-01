import {
  cupSpot,
  type PuttAction,
  type PuttView,
} from "@web-games/two-player-core/games/8-putt-shot";
import { useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { GameHint } from "../../layout";
import { opponentName, sideName } from "../../shell/seats";
import { Ball, Preview, Trail } from "./Balls";
import { type FeelNow, usePuttFeel } from "./feel";
import { BAR_Y, frameOf, HUD_H, type Pt, placeOf, VIEW_H, VIEW_W } from "./frame";
import { HoleCard } from "./HoleCard";
import { Hud } from "./Hud";
import { type InputNow, usePuttInput } from "./input";
import { PowerBar } from "./PowerBar";
import type { PuttSkin } from "./skin";
import { statusText } from "./status";
import "./putt.css";
import { fill } from "../../i18n";
import { text } from "./messages";

const SEAT_VAR = { p1: "var(--duo-red, #ff6b57)", p2: "var(--duo-blue, #4f9dff)" } as const;

/** Where the shot that just ended finished, in course units: the cup when it dropped. */
const endOf = (view: PuttView): Pt | null =>
  view.last ? (view.last.end === "holed" ? cupSpot(view.course) : view.last.to) : null;

/**
 * One seat of a putt game: the whole course upright in this seat's frame (the shell turns the top
 * copy), both balls, the hud, the aiming gizmo of the game's skin and a status line. The seat to
 * move aims with one finger; the other seat watches the course and the rival's ball.
 */
export function PuttSeat({
  skin,
  seat,
  view,
  phase,
  mode,
  submit,
  feel,
  isBot,
  size,
  reducedMotion,
}: SeatProps<PuttView, PuttAction> & { skin: PuttSkin }) {
  const playing = phase === "playing";
  const live = playing && view.yourTurn && !isBot;
  const svg = useRef<SVGSVGElement>(null);
  const place = placeOf(view.course);
  const own = view.balls[seat];
  const ball = place.at(own.x, own.y);

  const input = useRef<InputNow>({ live, ballAt: () => null, pressOk: () => false });
  input.current = {
    live,
    ballAt: () => frameOf(svg.current, size).toSeat(place.at(own.x, own.y)),
    pressOk: (point) => {
      const frame = frameOf(svg.current, size);
      return frame.toPicture(point).y >= HUD_H + 6;
    },
  };
  usePuttInput(skin.config.input, isBot, input, submit);

  const feelNow = useRef<FeelNow>({
    seat,
    isBot,
    mode,
    feel,
    toSeat: () => null,
    spotOf: () => null,
  });
  feelNow.current = {
    seat,
    isBot,
    mode,
    feel,
    toSeat: (point) => frameOf(svg.current, size).toSeat(point),
    spotOf: (v) => {
      const spot = endOf(v);
      return spot ? place.at(spot.x, spot.y) : null;
    },
  };
  usePuttFeel(view, feelNow);

  const labels = {
    own: sideName(mode, seat),
    rival: isBot ? text.player : opponentName(mode, seat),
  };
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const result = view.winner === null ? "none" : view.winner === view.you ? "won" : "lost";
  const power = live ? (view.shot?.power ?? 0) : 0;
  const Backdrop = skin.Backdrop;
  const CourseLayer = skin.Course;
  const Gizmo = skin.Gizmo;
  const perPixel = 1 / frameOf(svg.current, size).scale;
  return (
    <div
      class={`pt-seat pt-seat--${skin.name} pt-seat--${seat}${live ? " pt-seat--live" : ""}`}
      data-testid={`${skin.name}-${seat}`}
      data-phase={phase}
      data-stage={view.stage}
      data-turn={view.yourTurn ? "yours" : "rival"}
      data-hole={view.holeNo}
      data-result={result}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        ref={svg}
        class="pt-svg"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.course, {
          name:
            (text.courses as Readonly<Record<string, string>>)[view.course.name] ??
            view.course.name,
          n: view.holeNo,
          total: view.holeCount,
        })}
      >
        <Backdrop course={view.course} reduced={reducedMotion} />
        <CourseLayer view={view} place={place} reduced={reducedMotion} />
        <Trail view={view} place={place} />
        <Ball view={view} place={place} seat={rivalSeat} patches={skin.name === "kick"} />
        <Ball view={view} place={place} seat={seat} patches={skin.name === "kick"} />
        {live ? <Preview view={view} place={place} tone={SEAT_VAR[seat]} /> : null}
        <Gizmo
          view={view}
          place={place}
          reduced={reducedMotion}
          seat={seat}
          ball={ball}
          perPixel={perPixel}
          live={live}
        />
        <rect y={BAR_Y - 6} width={VIEW_W} height={VIEW_H - BAR_Y + 6} class="pt-foot" />
        <Hud view={view} skin={skin} labels={labels} />
        <PowerBar y={BAR_Y} power={power} seat={seat} live={live} />
        <HoleCard view={view} skin={skin} labels={labels} />
      </svg>
      <GameHint class={view.yourTurn ? "" : "duo-hud--keep"} data-testid={`status-${seat}`}>
        {statusText(view, playing, isBot, skin.words, labels)}
      </GameHint>
    </div>
  );
}
