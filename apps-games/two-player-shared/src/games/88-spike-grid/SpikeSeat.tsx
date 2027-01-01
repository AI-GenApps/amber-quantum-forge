import type { Seat } from "@web-games/two-player-core";
import type { HopAction, SpikeView } from "@web-games/two-player-core/games/88-spike-grid";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { boardViewer } from "../../shell/seats";
import { playText } from "../messages/play";
import { frameFor, isStruck, SEAT_COLOUR } from "./floor";
import { text } from "./messages";
import { Danger, Floor, Hopper, Stone, Strip, Warning } from "./SpikeArt";
import { makeSwipeSink } from "./swipe";
import "./spikeGrid.css";

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** Sound and buzz for what changed since the last view; the first seat reports for both. */
const useWaveFeel = (
  {
    seat,
    view,
    feel,
    size,
  }: Pick<SeatProps<SpikeView, HopAction>, "seat" | "view" | "feel" | "size">,
  reported: boolean,
): void => {
  const before = useRef<SpikeView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!reported || !last || view.tick < last.tick) return;
    const at = { seat, x: size.width / 2, y: size.height / 2 };
    const struck = isStruck(view.own, view.waves) || isStruck(view.rival, view.waves);
    const wasStruck = isStruck(last.own, last.waves) || isStruck(last.rival, last.waves);
    if (struck && !wasStruck) {
      feel.emit("hit", at);
      return;
    }
    const fresh = view.waves.some(
      (wave) =>
        wave.phase === "thrust" &&
        !last.waves.some((w) => w.id === wave.id && w.phase === "thrust"),
    );
    if (fresh) feel.emit("tap", at);
  }, [seat, view, feel, size, reported]);
};

/** One seat of Spike Grid: the whole floor upright, this seat's hopper at the bottom. */
export function SpikeSeat(props: SeatProps<SpikeView, HopAction>) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion } = props;
  const rival = rivalOf(seat);
  const frame = useMemo(() => frameFor(size), [size]);

  const sink = useMemo(
    () =>
      isBot
        ? null
        : makeSwipeSink((dir) => {
            if (submit({ type: "hop", dir })) {
              feel.emit("tap", { seat, x: size.width / 2, y: size.height * 0.75 });
            }
          }),
    [isBot, submit, feel, seat, size],
  );
  useSeatSink(sink);
  useWaveFeel({ seat, view, feel, size }, seat === "p1");

  const ownStruck = isStruck(view.own, view.waves);
  const rivalStruck = isStruck(view.rival, view.waves);
  const warning = view.waves.some((wave) => wave.phase === "telegraph");
  const label = isBot
    ? text.botDodges
    : phase === "countdown"
      ? playText.getReady
      : ownStruck
        ? text.ouch
        : text.swipe;

  return (
    <div
      class={`spike spike--${seat}`}
      data-testid={`spike-${seat}`}
      data-phase={phase}
      data-warning={warning ? "true" : "false"}
      data-own-struck={ownStruck ? "true" : "false"}
      data-rival-struck={rivalStruck ? "true" : "false"}
      data-survived={view.survived}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="spike__floor"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.floor, {
          viewer: boardViewer(seat, props.online),
          waves: view.survived,
        })}
      >
        <Floor />
        <Danger waves={view.waves} pulse={!reducedMotion} />
        {view.waves.flatMap((wave) =>
          wave.lines.map((line, index) => (
            <Warning
              key={`${wave.id}-w${index}`}
              line={line}
              left={wave.phase === "telegraph" ? wave.left : 0}
              id={wave.id}
            />
          )),
        )}
        {view.stones.map((tile) => (
          <Stone key={`${tile.col}-${tile.row}`} tile={tile} />
        ))}
        <Hopper
          hopper={view.rival}
          colour={SEAT_COLOUR[rival]}
          struck={rivalStruck}
          motion={!reducedMotion}
          testId={`spike-hopper-rival-${seat}`}
        />
        <Hopper
          hopper={view.own}
          colour={SEAT_COLOUR[seat]}
          struck={ownStruck}
          motion={!reducedMotion}
          testId={`spike-hopper-own-${seat}`}
        />
        {view.waves.flatMap((wave) =>
          wave.lines.map((line, index) => (
            <Strip key={`${wave.id}-s${index}`} line={line} wave={wave} stones={view.stones} />
          )),
        )}
      </svg>
      <p class="duo-hud duo-hud--score duo-hud--left" data-testid={`spike-waves-${seat}`}>
        <span class="duo-hud__label">{text.waves}</span>{" "}
        <strong class="duo-hud__value">{view.survived}</strong>
      </p>
      <GameHint data-testid={`spike-label-${seat}`}>{label}</GameHint>
    </div>
  );
}
