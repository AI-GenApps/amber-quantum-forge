import type { Seat } from "@web-games/two-player-core";
import {
  type BumperAction,
  type BumperView,
  edgeDistance,
} from "@web-games/two-player-core/games/104-bumper-arena";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { useSeatSink } from "../../input";
import { GameHint } from "../../layout";
import { boardViewer, sideName } from "../../shell/seats";
import { playText } from "../messages/play";
import { Cart, DeckArt, Water } from "./BumperArt";
import { frameFor, headingOf, SEAT_COLOUR, STICK_RADIUS, squeezeNote, toPixel } from "./field";
import { text } from "./messages";
import { type BumperSink, makeBumperSink, type StickDraw } from "./stick";
import "./bumper.css";

/** Closer than this to the deck edge a cart gets its warning ring. */
const EDGE_WARNING = 9;

/** Remembers which way a cart last moved, so a still cart keeps facing where it was going. */
const useHeading = (vx: number, vy: number, start: number): number => {
  const last = useRef(start);
  last.current = headingOf(vx, vy, last.current);
  return last.current;
};

/** Sound, buzz and sparks for this seat's own cart (a hard hit, a fall) and, from seat 1, any bump. */
const useBumperFeel = (
  { seat, view, feel }: Pick<SeatProps<BumperView, BumperAction>, "seat" | "view" | "feel">,
  frame: ReturnType<typeof frameFor>,
): void => {
  const before = useRef<BumperView | null>(null);
  useEffect(() => {
    const last = before.current;
    before.current = view;
    if (!last || view.tick < last.tick) return;
    const at = { seat, ...toPixel(frame, view.own) };
    if (view.own.fallen && !last.own.fallen) feel.emit("miss", at);
    else if (view.own.stun > 0 && last.own.stun === 0) feel.emit("hit", at);
    else if (seat === "p1" && view.events.includes("bump") && view.own.stun === 0) {
      feel.emit("tap", { seat, ...toPixel(frame, view.rival) });
    }
  }, [seat, view, feel, frame]);
};

const rivalOf = (seat: Seat): Seat => (seat === "p1" ? "p2" : "p1");

/** One seat of Bumper Arena: the whole deck upright, this seat's cart starting at the bottom. */
export function BumperSeat(props: SeatProps<BumperView, BumperAction>) {
  const { seat, view, phase, mode, isBot, submit, size, feel, reducedMotion } = props;
  const rival = rivalOf(seat);
  const frame = useMemo(() => frameFor(size), [size]);
  const [draw, setDraw] = useState<StickDraw | null>(null);

  const held = useRef<BumperSink | null>(null);
  const sink = useMemo(() => {
    if (isBot) {
      held.current = null;
      return null;
    }
    const made = makeBumperSink(submit, setDraw);
    held.current = made;
    return made.sink;
  }, [isBot, submit]);
  useSeatSink(sink);
  // A thumb still down when the countdown ends (or the next round starts) keeps steering.
  useEffect(() => {
    if (phase === "playing") held.current?.replay();
  }, [phase]);
  useBumperFeel({ seat, view, feel }, frame);

  const ownHeading = useHeading(view.own.vx, view.own.vy, -Math.PI / 2);
  const rivalHeading = useHeading(view.rival.vx, view.rival.vy, Math.PI / 2);
  const motion = !reducedMotion;
  const danger = (cart: { x: number; y: number; fallen: boolean }): boolean =>
    !cart.fallen && edgeDistance(view.deck, cart.x, cart.y) < EDGE_WARNING;
  const label = isBot
    ? text.botDrives
    : phase === "countdown"
      ? playText.getReady
      : draw
        ? ""
        : fill(text.drag, { name: sideName(mode, rival) });

  return (
    <div
      class={`bumper bumper--${seat}`}
      data-testid={`bumper-${seat}`}
      data-phase={phase}
      data-tick={view.tick}
      data-reduced={reducedMotion ? "true" : "false"}
    >
      <svg
        class="bumper__world"
        width={size.width}
        height={size.height}
        viewBox={frame.viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={fill(view.own.fallen || view.rival.fallen ? text.water : text.deck, {
          viewer: boardViewer(seat, props.online),
          name: sideName(mode, view.own.fallen ? seat : rival),
        } as never)}
      >
        <Water seat={seat} />
        <DeckArt deck={view.deck} seat={seat} />
        <Cart
          cart={view.rival}
          colour={SEAT_COLOUR[rival]}
          heading={rivalHeading}
          testId={`bumper-cart-rival-${seat}`}
          motion={motion}
          danger={false}
        />
        <Cart
          cart={view.own}
          colour={SEAT_COLOUR[seat]}
          heading={ownHeading}
          testId={`bumper-cart-own-${seat}`}
          motion={motion}
          danger={danger(view.own)}
        />
      </svg>
      {draw ? (
        <svg class="bumper__stick" width={size.width} height={size.height} aria-hidden="true">
          <g data-testid={`bumper-stick-${seat}`}>
            <circle
              class="bumper-stick__base"
              cx={draw.origin.x}
              cy={draw.origin.y}
              r={STICK_RADIUS}
            />
            <circle
              class="bumper-stick__knob"
              cx={draw.origin.x + draw.tilt.x * STICK_RADIUS}
              cy={draw.origin.y + draw.tilt.y * STICK_RADIUS}
              r="14"
              style={{ fill: SEAT_COLOUR[seat] }}
            />
          </g>
        </svg>
      ) : null}
      <p class="duo-hud duo-hud--prompt duo-hud--side" data-testid={`bumper-note-${seat}`}>
        {view.ended ? "" : squeezeNote(view.time)}
      </p>
      <GameHint data-testid={`bumper-label-${seat}`}>{label}</GameHint>
    </div>
  );
}
