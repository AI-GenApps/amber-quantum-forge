import type { Seat } from "@web-games/two-player-core";
import type {
  BackgammonAction,
  BackgammonView,
} from "@web-games/two-player-core/games/26-backgammon";
import { useEffect, useMemo, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { turnText } from "../../shell/seats";
import { BoardArt } from "./BoardArt";
import { DiceStrip } from "./DiceStrip";
import { bgLayout, centreOf, pointBox, relOf, type Spot, spotBox } from "./geometry";
import { diceShown, type Option } from "./moves";
import { useBackgammonInput } from "./useBackgammonInput";
import "./backgammon.css";
import { fill } from "../../i18n";
import { resultText } from "../../kits/messages/result";
import { sideText, winText } from "../../shell/seats";
import { text } from "./messages";

type Props = SeatProps<BackgammonView, BackgammonAction>;

const playLine = (remaining: readonly number[]): string => {
  const [first, second] = remaining;
  if (first === undefined) return "";
  return second !== undefined && second !== first
    ? fill(text.playTwo, { first, second })
    : fill(text.playSame, { die: first, count: remaining.length });
};

/** The line beside the dice. */
export const statusText = (
  props: Pick<Props, "seat" | "view" | "phase" | "isBot" | "mode" | "online">,
  lifted = false,
): string => {
  const { seat, view, phase, isBot, mode } = props;
  if (view.winner !== null) {
    if (view.winner === "draw") return text.drawOnPips;
    const mine = view.winner === seat;
    if (view.capped)
      return mine
        ? sideText(mode, view.winner, text.youWinPipsBang, text.winsPipsBang)
        : sideText(mode, view.winner, text.youWinPips, text.winsPips);
    return mine
      ? sideText(mode, view.winner, resultText.youWin, resultText.wins)
      : winText(mode, view.winner);
  }
  if (phase !== "playing") return text.getReady;
  if (view.turn === seat) {
    if (isBot) return view.phase === "roll" ? text.botRolling : text.botMoving;
    if (view.phase === "roll") return props.online === true ? "" : text.yourRoll;
    return lifted ? text.tapSpot : playLine(view.remaining);
  }
  if (view.roll?.blocked && view.roll.seat === seat) return text.noMove;
  return props.online === true ? "" : turnText(mode, seat, view.turn);
};

const keyLabel = (view: BackgammonView, seat: Seat, spot: Spot): string => {
  if (spot === "off") return text.bearOff;
  if (spot === "bar") return fill(text.bar, { count: view.bar[seat] });
  return fill(text.point, { n: relOf(seat, spot) + 1 });
};

const total = (view: BackgammonView): { bar: number; off: number } => ({
  bar: view.bar.p1 + view.bar.p2,
  off: view.off.p1 + view.off.p2,
});

/** One seat of Backgammon: the whole board upright from this seat's side, its dice and ROLL below. */
export function BackgammonSeat(props: Props) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion } = props;
  const layout = useMemo(() => bgLayout(size, props.online === true), [size, props.online]);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;

  const input = useBackgammonInput({
    view,
    seat,
    layout,
    enabled,
    submit,
    onMoved: (option: Option) => {
      const at = option.to === "off" ? "off" : option.to;
      const c = centreOf(at === "off" ? spotBox(layout, seat, "off") : pointBox(layout, seat, at));
      feel.emit(option.to === "off" ? "score" : "tap", { seat, x: c.x, y: c.y });
    },
  });

  // One seat plays the sound and sparks for every roll and move, whoever made it.
  const seen = useRef({ moves: view.moves, roll: view.roll, ...total(view) });
  useEffect(() => {
    const before = seen.current;
    seen.current = { moves: view.moves, roll: view.roll, ...total(view) };
    if (seat !== "p1") return;
    const now = total(view);
    const at = { seat: "p1" as const, x: layout.width / 2, y: layout.boardTop + layout.boardH / 2 };
    if (view.roll !== before.roll) {
      feel.emit(view.roll?.blocked ? "miss" : "tap", at);
    } else if (view.moves > before.moves) {
      if (now.bar > before.bar) feel.emit("hit", at);
      else if (now.off > before.off) feel.emit("score", at);
      else feel.emit("tap", at);
    }
  }, [seat, view, layout, feel]);

  const dice = diceShown(view, seat);
  const canRoll = enabled && view.phase === "roll";
  const keys: readonly Spot[] = !enabled
    ? []
    : input.selected === null
      ? input.movable
      : [input.selected, ...input.targets.keys()];
  const waiting = !enabled && phase === "playing" && view.winner === null;

  return (
    <div
      data-online={props.online === true || undefined}
      class={`bg bg--${seat}${waiting ? " bg--waiting" : ""}${reducedMotion ? " bg--still" : ""}`}
      data-testid={`bg-${seat}`}
      data-turn={view.turn}
      data-phase={view.phase}
      data-moves={view.moves}
      data-enabled={enabled ? "true" : "false"}
      data-selected={input.selected === null ? undefined : String(input.selected)}
      data-movable={input.movable.join(",")}
    >
      <BoardArt
        layout={layout}
        seat={seat}
        view={view}
        selected={input.selected}
        targets={input.targets}
        movable={input.movable}
        drag={input.drag}
      />
      {/* Touch goes through the seat zone; these buttons are the keyboard and screen reader route. */}
      <div class="bg__keys">
        {keys.map((spot) => {
          const box = spotBox(layout, seat, spot);
          return (
            <button
              key={String(spot)}
              type="button"
              class="bg__key"
              data-testid={`bg-key-${seat}-${spot}`}
              aria-label={fill(input.selected === null ? text.pickUp : text.moveTo, {
                spot: keyLabel(view, seat, spot),
              })}
              style={{
                left: `${box.x}px`,
                top: `${box.y}px`,
                width: `${box.w}px`,
                height: `${box.h}px`,
              }}
              onClick={() => input.tapSpot(spot)}
            />
          );
        })}
      </div>
      <DiceStrip
        layout={layout}
        seat={seat}
        dice={dice}
        canRoll={canRoll}
        canSwap={enabled && input.dieChoice}
        say={statusText(props, input.selected !== null)}
        onSwap={input.swapDie}
        submit={submit}
      />
    </div>
  );
}
