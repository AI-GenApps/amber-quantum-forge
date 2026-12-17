import type { GestureSink } from "@web-games/two-player-core";
import type { FlipAction, FlipView } from "@web-games/two-player-core/games/66-flip-wrestle";
import { useMemo } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { Figure, HopRing, Stage, WindStreaks } from "./Art";
import { useFlipFeel } from "./feel";
import "./flip.css";
import { captionFor, frameFor, pipsOf, SEAT_COLOUR, windStrength } from "./frame";

type Props = SeatProps<FlipView, FlipAction>;

const Pips = ({ wins, colour, testId }: { wins: number; colour: string; testId: string }) => (
  <span class="fw-pips" data-testid={testId} data-wins={wins}>
    {pipsOf(wins).map((on, i) => (
      <i
        key={i}
        class={on ? "fw-pip fw-pip--on" : "fw-pip"}
        style={on ? { background: colour } : undefined}
      />
    ))}
  </span>
);

/** The wind as an arrow in a pill: a dash for none, one head for light, a double head and a thicker line for strong. */
function WindGauge({ wind, testId }: { wind: FlipView["wind"]; testId: string }) {
  const strength = windStrength(wind.level);
  return (
    <span
      class="fw-wind"
      data-testid={testId}
      data-level={wind.level}
      data-dir={strength === 0 ? 0 : wind.dir}
    >
      <span class="fw-wind__label">Wind</span>
      <svg class="fw-wind__arrow" viewBox="0 0 44 14" aria-hidden="true">
        {strength === 0 ? (
          <path class="fw-wind__dash" d="M14 7 H30" />
        ) : (
          <g transform={wind.dir === 1 ? undefined : "translate(44 0) scale(-1 1)"}>
            <path
              d={
                strength === 2
                  ? "M3 7 H39 M30 2 L39 7 L30 12 M22 2 L31 7 L22 12"
                  : "M8 7 H35 M28 3 L35 7 L28 11"
              }
              style={{ strokeWidth: strength === 2 ? 2.8 : 2 }}
            />
          </g>
        )}
      </svg>
    </span>
  );
}

/** One seat of Flip Wrestle: the mat side on, this seat's wrestler on the left facing right. The whole half is the hop button. */
export function FlipSeat(props: Props) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion, scores } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const frame = useMemo(() => frameFor(size), [size]);

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: () => {
              submit({ type: "hop" });
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit],
  );
  useSeatSink(sink);
  useFlipFeel({
    seat,
    view,
    feel,
    frame,
    voiceHop: !isBot,
    reportsHits: seat === "p1",
  });

  const motion = !reducedMotion;
  const caption = captionFor(view, seat, phase, isBot);

  return (
    <div
      class={`fw fw--${seat}`}
      data-testid={`fw-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-result={view.result ?? ""}
      data-wins-mine={scores[seat]}
      data-wins-rival={scores[rival]}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="fw__svg"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Mat seen by ${seat === "p1" ? "Red" : "Blue"}: you ${scores[seat]} rounds, rival ${scores[rival]}, ${view.wind.level} wind`}
      >
        <Stage frame={frame} mat={view.mat} />
        <WindStreaks wind={view.wind} tick={view.tick} drift={motion} />
        <HopRing x={view.me.x} w={view.me} />
        <Figure
          w={view.rival}
          tone={rival}
          facing={-1}
          tick={view.tick}
          motion={motion}
          testId={`fw-fig-rival-${seat}`}
        />
        <Figure
          w={view.me}
          tone={seat}
          facing={1}
          tick={view.tick}
          motion={motion}
          testId={`fw-fig-own-${seat}`}
        />
      </svg>
      <div class="fw__hud" aria-hidden="true">
        <Pips wins={scores[seat]} colour={SEAT_COLOUR[seat]} testId={`fw-pips-mine-${seat}`} />
        <WindGauge wind={view.wind} testId={`fw-wind-${seat}`} />
        <Pips wins={scores[rival]} colour={SEAT_COLOUR[rival]} testId={`fw-pips-rival-${seat}`} />
      </div>
      <p
        class={`fw__caption fw__caption--${caption.tone}`}
        data-testid={`fw-caption-${seat}`}
        role="status"
      >
        {caption.text}
      </p>
    </div>
  );
}
