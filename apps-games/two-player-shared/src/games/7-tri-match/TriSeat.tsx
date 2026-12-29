import type { Seat } from "@web-games/two-player-core";
import {
  CLAIM_TICKS,
  POINTS_TO_WIN,
  type TriAction,
  type TriView,
} from "@web-games/two-player-core/games/7-tri-match";
import { useEffect, useRef } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { TurnPrompt } from "../../layout";
import { opponentName, sideName, sideSays } from "../../shell/seats";
import { tableLayout } from "./layout";
import { StripeDefs } from "./shapes";
import { TriCard } from "./TriCard";
import { useResultFlash } from "./useResultFlash";
import { useSinglePointer } from "./useSinglePointer";
import "./triMatch.css";

type Phase = SeatProps["phase"];

/** What the line above the table says to this seat. */
const statusText = (
  view: TriView,
  seat: Seat,
  phase: Phase,
  mode: SeatProps["mode"],
  flash: TriView["lastResult"],
): string => {
  if (view.winner !== null) {
    if (view.winner === "draw") return "Level on points";
    return `${sideSays(mode, view.winner, "win", "wins")} the race`;
  }
  if (phase !== "playing") return "Get ready";
  const claim = view.claim;
  if (claim !== null) {
    if (claim.seat === seat) return `Pick three cards (${claim.picks.length}/3)`;
    return `${sideName(mode, claim.seat)} claimed`;
  }
  if (flash !== null) {
    const who = sideName(mode, flash.seat);
    return flash.ok ? `${who} found a trio, +1` : `${who} missed, -1`;
  }
  return view.cooldown > 0 ? "Not a trio, wait" : "Press Claim first";
};

const claimLabel = (view: TriView, seat: Seat, mode: SeatProps["mode"]): string => {
  if (view.claim !== null) {
    return view.claim.seat === seat ? "Pick 3" : `${opponentName(mode, seat)}'s claim`;
  }
  return view.cooldown > 0 ? "Wait" : "Claim";
};

/** One seat of Tri-Match: its own copy of the table and its own Claim button. */
export function TriSeat({
  seat,
  view,
  phase,
  mode,
  isBot,
  submit,
  size,
  feel,
  online,
  reducedMotion,
}: SeatProps<TriView, TriAction>) {
  const guard = useSinglePointer();
  const flash = useResultFlash(view);
  const rival: Seat = seat === "p1" ? "p2" : "p1";
  const playing = phase === "playing" && view.winner === null;
  const claim = view.claim;
  const holding = claim?.seat === seat;
  const open = playing && !isBot && claim === null && view.cooldown === 0 && !view.over;
  const dock = online === true && size.width >= 640 && size.height < 400;
  const layout = tableLayout(
    view.table.length,
    size.width - (dock ? 240 : 0),
    size.height,
    dock ? "dock" : online === true ? "stack" : "local",
  );

  // One seat plays the sound and sparks for each ended claim.
  const seen = useRef(view.lastResult);
  useEffect(() => {
    if (seat !== "p1" || view.lastResult === seen.current) return;
    seen.current = view.lastResult;
    const result = view.lastResult;
    if (result === null) return;
    if (result.ok) feel.emit("score", { seat, x: size.width / 2, y: size.height / 2 });
    else feel.emit("miss");
  }, [seat, view.lastResult, feel, size]);

  const press = (): void => {
    if (open && submit({ type: "claim" }))
      feel.emit("tap", { seat, x: size.width / 2, y: size.height - 40 });
  };
  const pick = (index: number): void => {
    if (!playing || isBot || !holding || !claim) return;
    const action: TriAction = claim.picks.includes(index)
      ? { type: "unpick", card: index }
      : { type: "pick", card: index };
    if (submit(action)) feel.emit("tap");
  };

  const share = claim === null ? 0 : claim.left / CLAIM_TICKS;
  const mine = view.scores[seat];
  const theirs = view.scores[rival];
  return (
    <div
      data-docked={dock || undefined}
      class={`tm tm--${seat}${reducedMotion ? " tm--still" : ""}`}
      data-testid={`tm-${seat}`}
      data-claim={claim?.seat ?? "none"}
      data-cards={view.table.length}
    >
      <StripeDefs scope={seat} />
      <div class="tm-head">
        <b
          class="tm-score duo-hud duo-hud--score duo-hud--inline"
          data-testid={`tm-score-${seat}`}
          data-mine={mine}
          data-rival={theirs}
        >
          <span class="duo-hud__label">Points</span>
          <span class="tm-score__mine">{mine}</span>
          <span class="tm-score__dash"> : </span>
          <span class="tm-score__rival">{theirs}</span>
          <span class="tm-goal duo-hud__label">to {POINTS_TO_WIN}</span>
        </b>
        <TurnPrompt
          class={`duo-hud--inline tm-status${flash ? (flash.ok ? " tm-status--ok" : " tm-status--bad") : ""}`}
          data-testid={`tm-status-${seat}`}
        >
          {statusText(view, seat, phase, mode, flash)}
        </TurnPrompt>
      </div>
      <div
        class="tm-table"
        data-testid={`tm-table-${seat}`}
        style={{
          gridTemplateColumns: `repeat(${layout.cols}, ${layout.cardW}px)`,
          gridAutoRows: `${layout.cardH}px`,
        }}
      >
        {view.table.map((card, index) => (
          <TriCard
            key={card}
            index={index}
            card={card}
            seat={seat}
            pickedBy={claim?.picks.includes(index) ? claim.seat : null}
            disabled={!(playing && !isBot && holding)}
            dim={claim !== null && !holding}
            width={layout.cardW}
            height={layout.cardH}
            onPress={(event) => {
              if (!event || guard(event)) pick(index);
            }}
          />
        ))}
      </div>
      <button
        type="button"
        class={`tm-claim tm-claim--${seat}${claim !== null && !holding ? " tm-claim--locked" : ""}`}
        data-testid={`tm-claim-${seat}`}
        data-state={claim === null ? (open ? "open" : "closed") : holding ? "mine" : "theirs"}
        disabled={!open}
        onPointerDown={(event: PointerEvent) => {
          event.preventDefault();
          if (guard(event)) press();
        }}
        onClick={(event: MouseEvent) => {
          if (event.detail === 0) press();
        }}
      >
        <span
          class="tm-ring"
          aria-hidden="true"
          data-testid={`tm-ring-${seat}`}
          data-left={claim?.left ?? 0}
          style={{ clipPath: `inset(0 ${Math.round((1 - share) * 100)}% 0 0)` }}
        />
        <span class="tm-claim__label">{claimLabel(view, seat, mode)}</span>
      </button>
    </div>
  );
}
