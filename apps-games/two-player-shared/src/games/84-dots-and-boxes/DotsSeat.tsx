import type { GestureSink, Seat } from "@web-games/two-player-core";
import type { DotsAction, DotsView } from "@web-games/two-player-core/games/84-dots-and-boxes";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { TurnPrompt } from "../../layout";
import { seatText } from "../../shell/messages/seats";
import { turnText, winText } from "../../shell/seats";
import { playText } from "../messages/play";
import { DotsBoard } from "./DotsBoard";
import {
  boxCentre,
  dotsLayout,
  isHorizontal,
  LINE_COUNT,
  lineEnds,
  lineMid,
  nearestLine,
} from "./layout";
import { text } from "./messages";
import "./dots.css";

/** The line above a seat's grid. */
export const statusText = (
  props: Pick<SeatProps<DotsView, DotsAction>, "seat" | "view" | "phase" | "isBot" | "mode">,
): string => {
  const { seat, view, phase, isBot, mode } = props;
  if (view.winner !== null) {
    const winner = winText(mode, view.winner);
    if (view.winner !== seat) return winner;
    return winner === seatText.youWin ? text.mostYou : fill(text.most, { winner });
  }
  if (phase !== "playing") return playText.getReady;
  if (view.turn === seat) {
    if (isBot) return playText.thinking;
    return view.completed.length > 0 ? playText.goAgain : seatText.yourMove;
  }
  return turnText(mode, seat, view.turn);
};

const SEATS: readonly Seat[] = ["p1", "p2"];

/** One seat of Dots and Boxes: the whole grid upright; press, slide and lift to draw a line. */
export function DotsSeat(props: SeatProps<DotsView, DotsAction>) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion } = props;
  const layout = useMemo(() => dotsLayout(size), [size]);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;
  const [preview, setPreview] = useState<number | null>(null);
  const latest = useRef({ layout, lines: view.lines, submit });
  latest.current = { layout, lines: view.lines, submit };

  const sink = useMemo<GestureSink | null>(() => {
    if (!enabled) return null;
    let finger: number | null = null;
    const pick = (point: { x: number; y: number }): number | null =>
      nearestLine(latest.current.layout, point, (line) => latest.current.lines[line] === null);
    return {
      down(id, point) {
        if (finger !== null) return;
        finger = id;
        setPreview(pick(point));
      },
      move(id, point) {
        if (id === finger) setPreview(pick(point));
      },
      up(id, point) {
        if (id !== finger) return;
        finger = null;
        setPreview(null);
        const line = pick(point);
        if (line !== null) latest.current.submit({ line });
      },
      cancel(id) {
        if (id !== finger) return;
        finger = null;
        setPreview(null);
      },
    };
  }, [enabled]);
  useSeatSink(sink);
  useEffect(() => {
    if (!enabled) setPreview(null);
  }, [enabled]);

  // One seat plays the sound and sparks for every line, whoever drew it.
  const drawn = useRef(view.drawn);
  useEffect(() => {
    const before = drawn.current;
    drawn.current = view.drawn;
    if (seat !== "p1" || view.drawn <= before || view.last === null) return;
    const mover = view.lines[view.last];
    if (mover === null || mover === undefined) return;
    const first = view.completed[0];
    const at = first === undefined ? lineMid(layout, view.last) : boxCentre(layout, first);
    feel.emit(first === undefined ? "tap" : "score", { seat: mover, x: at.x, y: at.y });
  }, [seat, view, layout, feel]);

  const open = Array.from({ length: LINE_COUNT }, (_, line) => line).filter(
    (line) => view.lines[line] === null,
  );

  return (
    <div
      class={`dab dab--${seat}${enabled || phase !== "playing" ? "" : " dab--waiting"}`}
      data-testid={`dab-${seat}`}
      data-turn={view.turn}
      data-drawn={view.drawn}
      data-enabled={enabled ? "true" : "false"}
    >
      <div class="dab__status" style={{ top: `${layout.statusTop}px`, height: "28px" }}>
        <TurnPrompt class="duo-hud--inline dab__say" data-testid={`dab-status-${seat}`}>
          {statusText(props)}
        </TurnPrompt>
        <span class="duo-hud duo-hud--inline dab__score">
          <span class="duo-hud__label">{text.boxes}</span>
          {[seat, ...SEATS.filter((s) => s !== seat)].map((s) => (
            <span
              key={s}
              class={`dab__tally dab__tally--${s}`}
              data-testid={`dab-score-${seat}-${s}`}
            >
              <span class="dab__chip" aria-hidden="true" />
              {view.score[s]}
            </span>
          ))}
        </span>
      </div>
      <DotsBoard
        view={view}
        layout={layout}
        seat={seat}
        preview={preview}
        animate={!reducedMotion}
      />
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      <div class="dab__lines">
        {enabled
          ? open.map((line) => {
              const [a, b] = lineEnds(layout, line);
              const wide = isHorizontal(line);
              return (
                <button
                  key={line}
                  type="button"
                  class="dab__pick"
                  data-testid={`dab-pick-${seat}-${line}`}
                  aria-label={fill(text.drawLine, { line: line + 1, total: LINE_COUNT })}
                  style={{
                    left: `${Math.min(a.x, b.x) - (wide ? 0 : 14)}px`,
                    top: `${Math.min(a.y, b.y) - (wide ? 14 : 0)}px`,
                    width: `${wide ? layout.spacing : 28}px`,
                    height: `${wide ? 28 : layout.spacing}px`,
                  }}
                  onClick={() => submit({ line })}
                />
              );
            })
          : null}
      </div>
    </div>
  );
}
