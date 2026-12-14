import type { GestureSink } from "@web-games/two-player-core";
import {
  isHittable,
  type MoleAction,
  type MoleView,
  POINTS_TO_WIN,
} from "@web-games/two-player-core/games/43-mole-pop";
import { useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { fieldLayout, holeAt, holeCentre, molePose } from "./field";
import { EarthField, HoleBack, HoleLip, MoleBody, Puff, StarRing } from "./MoleArt";
import "./molePop.css";

const STAGE = 120;

const label = (props: SeatProps<MoleView, MoleAction>): string => {
  const { view, phase, isBot, seat } = props;
  if (view.winner !== null) return view.winner === seat ? "Pop champion!" : "Beaten to 30";
  if (phase === "countdown") return "Get ready";
  return isBot ? "Bot plays here" : "Pop your colour";
};

/** One seat of Mole Pop: its own 3 by 3 field upright, the colour to hit and both scores. */
export function MoleSeat(props: SeatProps<MoleView, MoleAction>) {
  const { seat, view, submit, feel, isBot, size, reducedMotion } = props;
  const layout = useMemo(() => fieldLayout(size), [size]);
  // The sink reads the newest view and layout through refs, so it is registered once per seat.
  const latest = useRef({ view, layout });
  latest.current = { view, layout };

  const sink = useMemo<GestureSink | null>(
    () =>
      isBot
        ? null
        : {
            down: (_id, point) => {
              const { view: current, layout: field } = latest.current;
              const hole = holeAt(field, point);
              if (hole === null || !submit({ type: "tap", hole })) return;
              const target = current.moles.find(
                (mole) => mole.hole === hole && isHittable(mole, current.tick),
              );
              const at = { seat, x: point.x, y: point.y };
              if (target?.kind === "mine") feel.emit("score", at);
              else if (target) feel.emit("miss", at);
            },
            move: () => undefined,
            up: () => undefined,
            cancel: () => undefined,
          },
    [isBot, submit, feel, seat],
  );
  useSeatSink(sink);

  const rival = seat === "p1" ? "p2" : "p1";
  const own = view.scores[seat];
  const state = view.winner === null ? "open" : view.winner === seat ? "won" : "lost";
  const unit = layout.cell / STAGE;
  return (
    <div
      class={`mole mole--${seat} mole--${state}`}
      data-testid={`mole-${seat}`}
      data-state={state}
    >
      <svg
        class="mole__field"
        width={size.width}
        height={size.height}
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={`Mole field: ${own} of ${POINTS_TO_WIN} points`}
      >
        <defs>
          <clipPath id={`mole-clip-${seat}`}>
            <rect x="-70" y="-110" width="140" height="124" />
          </clipPath>
        </defs>
        <g transform={`translate(${layout.left} ${layout.top})`}>
          <EarthField width={layout.cell * 3} height={layout.cell * 3} />
        </g>
        {Array.from({ length: 9 }, (_, hole) => {
          const centre = holeCentre(layout, hole);
          const mole = view.moles.find((m) => m.hole === hole);
          const pose = mole ? molePose(mole, view.tick) : null;
          return (
            <g
              key={hole}
              data-testid={`mole-hole-${seat}-${hole}`}
              data-mole={mole ? mole.kind : "none"}
              data-hit={pose?.hit ? "true" : "false"}
              data-rise={pose ? pose.rise.toFixed(2) : "0"}
              transform={`translate(${centre.x} ${centre.y}) scale(${unit})`}
            >
              <HoleBack />
              {mole && pose && pose.rise > 0 ? (
                <g clip-path={`url(#mole-clip-${seat})`}>
                  <g transform={`translate(0 ${(1 - pose.rise) * 70})`}>
                    <MoleBody seat={seat} mole={mole} pose={pose} />
                  </g>
                </g>
              ) : null}
              <HoleLip />
              {mole && pose && !reducedMotion && !pose.hit ? <Puff age={pose.age} /> : null}
              {mole && pose?.hit && mole.hitAt !== null && !reducedMotion ? (
                <StarRing since={view.tick - mole.hitAt} />
              ) : null}
            </g>
          );
        })}
      </svg>
      <div class="mole__head">
        <p class="mole__score" data-testid={`mole-score-${seat}`}>
          {own}
          <span class="mole__goal">/{POINTS_TO_WIN}</span>
        </p>
        <p class="mole__label" data-testid={`mole-label-${seat}`}>
          {label(props)}
        </p>
        <p class="mole__rival" data-testid={`mole-rival-${seat}`}>
          {view.scores[rival]}
        </p>
        <svg class="mole__meter" viewBox="0 0 100 4" aria-hidden="true" preserveAspectRatio="none">
          <rect width="100" height="4" rx="2" class="mole__track" />
          <rect width={(own / POINTS_TO_WIN) * 100} height="4" rx="2" class="mole__fill" />
        </svg>
      </div>
    </div>
  );
}
