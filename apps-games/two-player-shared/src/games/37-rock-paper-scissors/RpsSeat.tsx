import {
  PICK_TICKS,
  PICKS,
  type Pick,
  type RpsAction,
  type RpsView,
} from "@web-games/two-player-core/games/37-rock-paper-scissors";
import { useEffect } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { TurnPrompt } from "../../layout";
import { sideName, subjectName } from "../../shell/seats";
import { Pictogram } from "./Pictogram";
import "./rps.css";
import { fill } from "../../i18n";
import { sideText } from "../../shell/seats";
import { text } from "./messages";

const BUTTON_MIN = 88;
const BUTTON_MAX = 108;

/** Diameter of a choice button: at least 88 px, bigger on a wide seat. */
const buttonSize = (width: number): number =>
  Math.round(Math.max(BUTTON_MIN, Math.min(BUTTON_MAX, (width - 64) / 3)));

/** The line above a seat's stage. */
const statusText = (
  view: RpsView,
  playing: boolean,
  isBot: boolean,
  mode: SeatProps["mode"],
): string => {
  if (view.phase !== "pick") {
    const result = view.revealed?.result;
    if (!result || result === "tie") return text.again;
    return sideText(mode, result, text.youWinThrow, text.winsThrow);
  }
  if (!playing) return text.getReady;
  if (view.own !== null) return isBot ? text.botLocked : text.locked;
  if (isBot) return text.botChoosing;
  return view.throwNo > 0 ? text.againPick : text.pick;
};

/** One seat of Rock Paper Scissors: the beat, the reveal and three choice buttons on its own edge. */
export function RpsSeat({
  seat,
  view,
  phase,
  mode,
  isBot,
  submit,
  size,
  feel,
  reducedMotion,
}: SeatProps<RpsView, RpsAction>) {
  const playing = phase === "playing";
  const open = playing && view.phase === "pick" && view.own === null && !isBot;
  const diameter = buttonSize(size.width);
  const other = seat === "p1" ? "p2" : "p1";
  const label = { own: sideName(mode, seat), rival: sideName(mode, other) };

  // One tick per beat, played from the bottom seat only so a friend match does not double it.
  const beatKey = playing && view.phase === "pick" ? `${view.throwNo}-${view.beat}` : null;
  useEffect(() => {
    if (seat === "p1" && beatKey !== null) feel.emit("countdown");
  }, [seat, beatKey, feel]);

  const choose = (pick: Pick, index: number): void => {
    if (!submit({ pick })) return;
    feel.emit("tap", {
      seat,
      x: (size.width * (index + 0.5)) / PICKS.length,
      y: size.height - diameter / 2 - 14,
    });
  };

  // Against a bot only the person looks at their own half, so their choice may show. Between two
  // people every lock looks the same, so the rival cannot read it across the table.
  const showPick = mode === "bot" && !isBot;
  const revealed = view.revealed;
  const mineThrow = revealed ? revealed[seat] : null;
  const rivalSeat = seat === "p1" ? "p2" : "p1";
  const rivalThrow = revealed ? revealed[rivalSeat] : null;
  const winner = revealed?.result;

  return (
    <div
      class={`rps-seat rps-seat--${seat}${reducedMotion ? " rps-seat--still" : ""}`}
      data-testid={`rps-seat-${seat}`}
      data-phase={view.phase}
    >
      <TurnPrompt class="duo-hud--inline rps-status" data-testid={`rps-status-${seat}`}>
        {statusText(view, playing, isBot, mode)}
      </TurnPrompt>
      <div class="rps-stage">
        {revealed ? (
          <div
            class="rps-reveal"
            data-testid={`rps-reveal-${seat}`}
            data-ended={playing ? "false" : "true"}
          >
            {(
              [
                ["you", mineThrow, winner === seat, winner === rivalSeat, label.own],
                ["rival", rivalThrow, winner === rivalSeat, winner === seat, label.rival],
              ] as const
            ).map(([who, pick, won, lost, name]) => (
              <div
                key={who}
                class={`rps-throw rps-throw--${who}`}
                data-won={won ? "true" : "false"}
                data-lost={lost ? "true" : "false"}
                data-testid={`rps-${who}-${seat}`}
                data-pick={pick ?? "none"}
              >
                <div class="rps-throw__disc">
                  {pick ? (
                    <Pictogram pick={pick} size={72} />
                  ) : (
                    // english: a dash
                    <span class="rps-throw__none">&mdash;</span>
                  )}
                </div>
                <p class="rps-throw__label">{name}</p>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div
              key={`${view.throwNo}-${view.beat}`}
              class={`rps-beat${playing ? "" : " rps-beat--idle"}`}
              data-testid={`rps-beat-${seat}`}
            >
              {view.beat}
            </div>
            <div class="rps-bar" aria-hidden="true">
              <div
                class="rps-bar__fill"
                style={{ width: `${Math.max(0, 100 - (view.tick / PICK_TICKS) * 100)}%` }}
              />
            </div>
            <p
              class="rps-rival"
              data-testid={`rps-rival-${seat}`}
              data-locked={view.rivalLocked ? "true" : "false"}
            >
              {fill(view.rivalLocked ? text.rivalLocked : text.rivalChoosing, {
                name: subjectName(mode, other),
              })}
            </p>
          </>
        )}
      </div>
      <div class="rps-row">
        {PICKS.map((pick, index) => {
          const dim = view.own !== null || !open;
          return (
            <button
              key={pick}
              type="button"
              class="rps-button"
              style={{ width: `${diameter}px`, height: `${diameter}px` }}
              disabled={!open}
              data-testid={`rps-${pick}-${seat}`}
              data-dim={dim ? "true" : "false"}
              data-picked={showPick && view.own === pick ? "true" : "false"}
              aria-label={text.picks[pick]}
              onPointerDown={() => choose(pick, index)}
              onClick={() => choose(pick, index)}
            >
              <Pictogram pick={pick} size={Math.round(diameter * 0.6)} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
