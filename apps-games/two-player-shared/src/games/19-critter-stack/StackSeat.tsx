import {
  PIECE_CAP,
  type StackAction,
  type StackEvent,
  type StackView,
  TURN_STEPS,
} from "@web-games/two-player-core/games/19-critter-stack";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { useSeatSink } from "../../input";
import { GameHint, GameScore, TurnPrompt } from "../../layout";
import { sideName } from "../../shell/seats";
import { barHeight, frameFor, neededTop, toPixel } from "./frame";
import { SEAT_COLOUR, type StackLook } from "./look";
import { StackScene } from "./StackScene";
import { makeStackSink } from "./sink";
import "./stack.css";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { text } from "./messages";

export interface StackSeatProps extends SeatProps<StackView, StackAction> {
  look: StackLook;
}

/** The camera only zooms out while a round lasts; it starts over when a new round begins. */
const useCameraTop = (view: StackView): number => {
  const memory = useRef({ tick: 0, top: Number.POSITIVE_INFINITY });
  if (view.tick < memory.current.tick) memory.current = { tick: 0, top: Number.POSITIVE_INFINITY };
  memory.current = {
    tick: view.tick,
    top: Math.min(memory.current.top, neededTop(view)),
  };
  return memory.current.top;
};

/** Sound, buzz and sparks for what just happened; the first seat reports for both. */
const useStackFeel = (
  props: Pick<StackSeatProps, "seat" | "view" | "feel">,
  at: (x: number, y: number) => { x: number; y: number },
): void => {
  const { seat, view, feel } = props;
  const spoken = useRef<readonly StackEvent[] | null>(null);
  useEffect(() => {
    if (seat !== "p1" || view.events === spoken.current) return;
    spoken.current = view.events;
    const last = view.pieces[view.pieces.length - 1];
    for (const event of view.events) {
      if (event === "rotate" && view.hover) {
        feel.emit("tap", { seat, ...at(view.hover.x, view.hover.y) });
      } else if (event === "drop" && last) {
        feel.emit("tap", { seat, ...at(last.x, last.y) });
      } else if (event === "fall") {
        const lost = [...view.pieces].sort((a, b) => b.y - a.y)[0];
        if (lost) feel.emit("hit", { seat, ...at(lost.x, lost.y) });
      } else if (event === "cap") {
        feel.emit("miss");
      }
    }
  }, [seat, view.events, view.hover, view.pieces, feel, at]);
};

/** What the status pill says: whose turn it is, from this seat's point of view. */
const turnLabel = (props: StackSeatProps, mine: boolean): string => {
  const { view, mode, isBot, phase } = props;
  if (view.phase === "done" || phase !== "playing") return "";
  if (view.phase === "settle") return text.settling;
  if (mine) return isBot ? text.botTurn : seatText.yourTurn;
  const name = sideName(mode, view.active);
  return name === seatText.you ? text.waiting : fill(seatText.turnOf, { name });
};

/**
 * One seat of the stack games: the whole tower drawn upright, a slide track, the piece waiting to
 * drop, the next piece, and a DROP button. Only the seat whose turn it is can move the piece.
 */
export function StackSeat(props: StackSeatProps) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion, look } = props;
  const top = useCameraTop(view);
  const frame = useMemo(() => frameFor(size, top), [size, top]);
  const bar = barHeight(size.height);
  const playing = phase === "playing";
  const mine = view.active === seat && view.phase === "turn";
  const live = mine && playing && !isBot;

  const sink = useMemo(
    () => (live ? makeStackSink(size.width, submit) : null),
    [live, size.width, submit],
  );
  useSeatSink(sink);

  const at = useMemo(() => (x: number, y: number) => toPixel(frame, x, y), [frame]);
  useStackFeel({ seat, view, feel }, at);

  const waiting = !props.online && playing && view.phase === "turn" && !mine;
  const scope = `${look.id}-${seat}`;
  const turnColour = SEAT_COLOUR[view.active];
  const label = turnLabel(props, mine);
  const hint = live && view.turn <= 4 ? text.hint : "";

  return (
    <div
      class={`stack stack--${look.id} stack--${seat}`}
      data-testid={`stack-${seat}`}
      data-game={look.id}
      data-phase={phase}
      data-turn={view.phase}
      data-active={view.active}
      data-waiting={waiting ? "true" : "false"}
      data-reduced={reducedMotion ? "true" : "false"}
      data-dim={playing ? "false" : "true"}
      style={`--stack-drop:${look.drop};--stack-drop-text:${look.dropText};--stack-ink:${look.ink};--stack-ground:${look.hills};--stack-seat:${SEAT_COLOUR[seat]};--stack-bar:${bar}px`}
    >
      <StackScene frame={frame} view={view} look={look} scope={scope} turnColour={turnColour} />
      {view.phase === "turn" ? (
        <div class="stack__timer" aria-hidden="true">
          <span
            class="stack__timer-fill"
            data-testid={`timer-${seat}`}
            style={`width:${((view.turnLeft / TURN_STEPS) * 100).toFixed(1)}%;background:${turnColour}`}
          />
        </div>
      ) : null}
      <TurnPrompt
        class="stack__pill"
        data-testid={`status-${seat}`}
        style={{ border: `2px solid ${turnColour}` }}
      >
        {label}
      </TurnPrompt>
      <GameScore
        label={text.pieces}
        value={`${view.pieces.length}/${PIECE_CAP}`}
        data-testid={`count-${seat}`}
      />
      {hint ? <GameHint data-testid={`hint-${seat}`}>{hint}</GameHint> : null}
      {view.phase !== "done" ? (
        <div class="stack__next" data-testid={`next-${seat}`} data-hull={view.next}>
          <span>{text.next}</span>
          <svg viewBox="-10 -11 20 22" aria-hidden="true">
            {look.Defs ? (
              <defs>
                <look.Defs scope={`${scope}-next`} />
              </defs>
            ) : null}
            <look.Art hull={view.next} scope={`${scope}-next`} />
          </svg>
        </div>
      ) : null}
      <div class="stack__bar">
        <button
          type="button"
          class="stack__drop"
          data-testid={`drop-${seat}`}
          disabled={!live}
          aria-label={text.dropLabel}
          onClick={() => {
            if (submit({ type: "drop" }))
              feel.emit("tap", { seat, x: size.width / 2, y: size.height });
          }}
        >
          <span>{isBot ? text.bot : text.drop}</span>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path
              d="M8 2v10M3.5 8l4.5 4.5L12.5 8"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
      {waiting ? (
        <div class="stack__dim" data-testid={`waiting-${seat}`} aria-hidden="true">
          <span>{text.waiting}</span>
        </div>
      ) : null}
    </div>
  );
}
