import type { Seat } from "@web-games/two-player-core";
import type { HopAction, SpikeView } from "@web-games/two-player-core/games/88-spike-grid";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { frameFor, isStruck, SEAT_COLOUR } from "./floor";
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
  const { seat, view, phase, mode, isBot, submit, size, feel, scores, reducedMotion } = props;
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
    ? "Bot dodges here"
    : phase === "countdown"
      ? "Get ready"
      : ownStruck
        ? "Ouch!"
        : "Swipe to hop";
  const ownName = isBot ? "Bot" : "You";
  const rivalName = mode === "bot" ? (isBot ? "You" : "Bot") : "Rival";
  const leading =
    scores[seat] === scores[rival] ? null : scores[seat] > scores[rival] ? seat : rival;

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
        aria-label={`Spike floor seen by ${seat === "p1" ? "Red" : "Blue"}, ${view.survived} waves survived`}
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
      <div class="spike__hud" aria-hidden="true">
        <span class="spike__chip" data-testid={`spike-chip-own-${seat}`}>
          {leading === seat ? <i class="spike__pip" data-testid={`spike-pip-${seat}`} /> : null}
          {ownName} {scores[seat]}
        </span>
        <span class="spike__waves" data-testid={`spike-waves-${seat}`}>
          Waves {view.survived}
        </span>
        <span class="spike__chip" data-testid={`spike-chip-rival-${seat}`}>
          {rivalName} {scores[rival]}
          {leading === rival ? (
            <i class="spike__pip" data-testid={`spike-pip-rival-${seat}`} />
          ) : null}
        </span>
      </div>
      <p class="spike__label" data-testid={`spike-label-${seat}`}>
        {label}
      </p>
    </div>
  );
}
