import type { GestureSink } from "@web-games/two-player-core";
import type {
  BeatView,
  Flash,
  Lane,
  TapAction,
} from "@web-games/two-player-core/games/109-beat-match";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import type { Feel } from "../../feel";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameScore, TurnPrompt } from "../../layout";
import { opponentName } from "../../shell/seats";
import { playText } from "../messages/play";
import { Backdrop, Dancer, Note, Pad } from "./BeatArt";
import { text } from "./messages";
import {
  beatLabel,
  flashAge,
  latestWord,
  noteY,
  padTone,
  type Stage,
  songProgress,
  stageFrame,
} from "./stage";
import "./beatMatch.css";

/**
 * Sends a tap on the lane under the finger. Every finger counts, so both pads can be hit at once
 * for a double note; a pad that is locked refuses through the core and nothing is shown.
 */
const makeSink = (width: number, submit: (action: TapAction) => boolean): GestureSink => ({
  down: (_id, point) => {
    const lane: Lane = point.x < width / 2 ? 0 : 1;
    submit({ type: "tap", lane });
  },
  move: () => undefined,
  up: () => undefined,
  cancel: () => undefined,
});

/** Plays the sound, buzz and sparks for each new judgement on a pad, once. */
const useJudgementFeel = (
  view: BeatView,
  stage: Stage,
  feel: Feel,
  seat: BeatView["you"],
  quiet: boolean,
): void => {
  const seen = useRef<readonly [Flash | null, Flash | null]>([null, null]);
  const [left, right] = view.lanes;
  useEffect(() => {
    const now = [left.flash, right.flash] as const;
    for (const lane of [0, 1] as const) {
      const flash = now[lane];
      const before = seen.current[lane];
      if (!flash || (before && before.tick === flash.tick && before.judgement === flash.judgement))
        continue;
      if (quiet) continue;
      const at = { seat, x: stage.laneX[lane], y: stage.hitY };
      if (flash.judgement === "perfect") feel.emit("score", at);
      else if (flash.judgement === "good") feel.emit("tap", at);
      else feel.emit("miss", at);
    }
    seen.current = now;
  }, [left.flash, right.flash, stage, feel, seat, quiet]);
};

/**
 * One seat of Beat Match: its own half drawn upright (the shell turns the top copy), notes
 * arriving from the far edge to two big pads at the thumb edge, the seat's own dancer and points.
 */
export function BeatSeat(props: SeatProps<BeatView, TapAction>) {
  const { seat, view, phase, mode, submit, feel, isBot, size, reducedMotion } = props;
  const stage = useMemo(() => stageFrame(size), [size]);
  const rival = seat === "p1" ? "p2" : "p1";

  const sink = useMemo<GestureSink | null>(
    () => (isBot ? null : makeSink(size.width, submit)),
    [isBot, size.width, submit],
  );
  useSeatSink(sink);
  // Sound, buzz and sparks follow the core's verdict on each tap, so they always match the pad flash.
  useJudgementFeel(view, stage, feel, seat, isBot);

  const word = latestWord(view);
  const label = beatLabel(view, phase === "countdown", isBot, mode, seat);
  const own = view.points[seat];
  return (
    <div
      class={`bm bm--${seat}`}
      data-testid={`beat-${seat}`}
      data-tick={view.tick}
      data-reduced={reducedMotion ? "true" : "false"}
      data-over={view.result === null ? "false" : "true"}
    >
      <svg
        class="bm__stage"
        viewBox={`0 0 ${stage.width} ${stage.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(text.stage, { mine: own, theirs: view.points[rival] })}
      >
        <Backdrop seat={seat} stage={stage} points={own} tick={view.tick} still={reducedMotion} />
        <rect class="bm__song" x="14" y="42" width={stage.width - 28} height="4" rx="2" />
        <rect
          class="bm__song-fill"
          x="14"
          y="42"
          width={Math.max(0, (stage.width - 28) * songProgress(view))}
          height="4"
          rx="2"
        />
        <Dancer
          seat={seat}
          x={stage.width / 2}
          y={stage.startY + (stage.hitY - stage.startY) * 0.36}
          streak={view.streak}
          tick={view.tick}
          still={reducedMotion}
          happy={own >= view.points[rival]}
        />
        {view.notes.map((note) => (
          <Note
            key={note.id}
            seat={seat}
            id={note.id}
            lane={note.lane}
            eta={note.eta}
            x={stage.laneX[note.lane]}
            y={noteY(stage, note.eta)}
          />
        ))}
        {([0, 1] as const).map((lane) => {
          const { lockedFor, flash } = view.lanes[lane];
          const burst = flashAge(flash, view.tick);
          return (
            <g key={lane}>
              <Pad
                seat={seat}
                lane={lane}
                stage={stage}
                tone={padTone(lockedFor, flash, view.tick)}
              />
              {burst !== null && flash?.judgement === "perfect" ? (
                <circle
                  class="bm__ring"
                  cx={stage.laneX[lane]}
                  cy={stage.hitY}
                  r={stage.padSize * (0.5 + burst * 0.02)}
                  style={{ opacity: reducedMotion ? 0.6 : 1 - burst / 16 }}
                />
              ) : null}
            </g>
          );
        })}
        {word ? (
          <text
            class={`bm__word bm__word--${word.judgement}`}
            data-testid={`beat-word-${seat}`}
            x={stage.width / 2}
            y={stage.padTop - 14}
            text-anchor="middle"
          >
            {word.text}
          </text>
        ) : null}
      </svg>
      <GameScore label={playText.points} value={own} data-testid={`beat-points-${seat}`} />
      <GameScore
        corner="right"
        label={opponentName(mode, seat)}
        value={view.points[rival]}
        data-testid={`beat-rival-${seat}`}
      />
      <TurnPrompt class="duo-hud--teach" data-testid={`beat-label-${seat}`}>
        {label}
      </TurnPrompt>
    </div>
  );
}
