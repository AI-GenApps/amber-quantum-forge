import {
  type ShutAction,
  type ShutView,
  subsetsSumming,
  sumOf,
} from "@web-games/two-player-core/games/92-shut-the-box";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { TurnPrompt } from "../../layout";
import { sideName, sideText, turnText } from "../../shell/seats";
import { playText } from "../messages/play";
import { Die } from "./Dice";
import { text } from "./messages";
import { useOneFinger } from "./oneFinger";
import { MiniRail, Rail } from "./Rails";
import { useRollFx } from "./useRollFx";
import "./shutTheBox.css";

type Props = SeatProps<ShutView, ShutAction>;

const rollOf = (view: ShutView): number | null =>
  view.dice === null ? null : view.dice[0] + view.dice[1];

/** The line above the rails; it says whose go it is and what to do. */
const statusText = (props: Props, held: boolean): string => {
  const { seat, view, phase, isBot, mode } = props;
  const rival = sideName(mode, seat === "p1" ? "p2" : "p1");
  if (view.winner !== null) {
    if (view.winner === "draw") return text.draw;
    return sideText(mode, view.winner, text.youRound, text.round);
  }
  if (phase !== "playing") return playText.getReady;
  if (view.stuck && held) {
    return view.turn === seat ? fill(text.theyStuck, { name: rival }) : text.youStuck;
  }
  const bot = view.phase === "roll" ? text.botRolling : text.botShutting;
  if (isBot) return bot;
  if (view.turn !== seat) {
    return mode === "bot" ? bot : turnText(mode, seat, view.turn);
  }
  if (view.phase === "roll") return text.roll;
  return fill(text.shutUp, { total: rollOf(view) as number });
};

/** One seat of Shut the Box: your rail large, the rival's small, two dice and the buttons. */
export function ShutSeat(props: Props) {
  const { seat, view, phase, isBot, submit, size, feel, reducedMotion, mode } = props;
  const rival = seat === "p1" ? "p2" : "p1";
  const finger = useOneFinger();
  const { tumbling, held } = useRollFx(view, reducedMotion);
  const [picked, setPicked] = useState<readonly number[]>([]);

  const mine = phase === "playing" && view.winner === null && view.turn === seat && !isBot;
  const target = rollOf(view);
  const open = view.open[seat];
  const shutting = mine && view.phase === "shut" && target !== null;
  const total = sumOf(picked);
  const playable = useMemo(
    () =>
      view.phase === "shut" && view.turn === seat && target !== null
        ? new Set(subsetsSumming(open, target).flat())
        : null,
    [view.phase, view.turn, seat, target, open],
  );

  // A new roll, a shut or a change of turn starts a fresh pick.
  const pickKey = `${view.turn}|${view.phase}|${open.join(",")}|${view.dice?.join("+") ?? ""}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: pickKey is the trigger
  useEffect(() => {
    setPicked((now) => (now.length === 0 ? now : []));
  }, [pickKey]);

  // One seat plays the roll sound for both; each seat plays the flip for its own rail.
  const seen = useRef({ dice: view.dice, shut: open.length });
  useEffect(() => {
    const before = seen.current;
    seen.current = { dice: view.dice, shut: open.length };
    if (seat === "p1" && view.dice !== null && view.dice !== before.dice) {
      feel.emit(view.stuck ? "miss" : "tap");
    }
    if (open.length < before.shut) {
      feel.emit("score", { seat, x: size.width / 2, y: size.height * 0.4 });
    }
  }, [seat, view.dice, view.stuck, open.length, feel, size.width, size.height]);

  const onTile = (tile: number): void => {
    if (finger.ignore() || !shutting) return;
    setPicked((now) =>
      now.includes(tile) ? now.filter((t) => t !== tile) : [...now, tile].sort((a, b) => a - b),
    );
    feel.emit("tap", { seat, x: size.width / 2, y: size.height * 0.4 });
  };
  const onRoll = (): void => {
    if (finger.ignore() || !mine || view.phase !== "roll" || held) return;
    submit({ type: "roll" });
  };
  const canShut = shutting && total === target;
  const onShut = (): void => {
    if (finger.ignore() || !canShut) return;
    submit({ type: "shut", tiles: picked });
  };

  // A short half gets smaller tiles and buttons so Roll and Shut stay on screen.
  const short = size.height < 340;
  const tileW = Math.max(36, Math.min(short ? 40 : 52, Math.floor((size.width - 40) / 6) - 6));
  const note =
    view.stuck && view.dice !== null
      ? fill(text.cannot, { total: rollOf(view) as number })
      : view.target !== null && view.winner === null
        ? fill(text.toBeat, { score: view.target })
        : "";
  const status = statusText(props, held);
  return (
    <div
      class={`sb${short ? " sb--short" : ""}${reducedMotion ? " sb--still" : ""}${mine ? "" : " sb--waiting"}`}
      data-testid={`sb-${seat}`}
      data-turn={view.turn}
      data-mine={mine ? "true" : "false"}
      data-phase={view.phase}
      style={{ "--sb-tile-w": `${tileW}px` }}
      onPointerDown={finger.onPointerDown}
    >
      <TurnPrompt
        class="duo-hud--inline sb__status"
        data-testid={`sb-status-${seat}`}
        data-active={mine ? "true" : "false"}
      >
        {status}
      </TurnPrompt>
      <MiniRail
        seat={rival}
        name={sideName(mode, rival)}
        open={view.open[rival]}
        total={sumOf(view.open[rival])}
      />
      <Rail
        seat={seat}
        open={open}
        selected={new Set(picked)}
        playable={playable}
        active={shutting}
        onTile={onTile}
      />
      <p
        class="sb__sum duo-hud duo-hud--inline"
        data-testid={`sb-sum-${seat}`}
        data-note={note ? "true" : "false"}
      >
        {shutting ? `${total} / ${target}` : note || fill(text.open, { sum: sumOf(open) })}
      </p>
      <div class="sb__controls">
        <div class="sb__dice">
          <Die
            value={view.dice?.[0] ?? null}
            size={44}
            tumbling={tumbling}
            testId={`die-${seat}-0`}
          />
          <Die
            value={view.dice?.[1] ?? null}
            size={44}
            tumbling={tumbling}
            testId={`die-${seat}-1`}
          />
        </div>
        <button
          type="button"
          class="sb__button sb__button--roll"
          data-testid={`roll-${seat}`}
          disabled={!mine || view.phase !== "roll" || held}
          onClick={onRoll}
        >
          {text.rollButton}
        </button>
        <button
          type="button"
          class="sb__button sb__button--shut"
          data-testid={`shut-${seat}`}
          disabled={!canShut}
          onClick={onShut}
        >
          {text.shutButton}
        </button>
      </div>
    </div>
  );
}
