import { type Action, best, type View } from "@web-games/two-player-core/games/116-poker";
import { useEffect, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog/module";
import { Card } from "./Cards";

export function Controls({
  view: v,
  submit,
  feel,
}: Pick<SeatProps<View, Action>, "view" | "submit" | "feel">) {
  const [peek, setPeek] = useState(false);
  const [amount, raise] = useState(0);
  const o = v.options,
    p = v.players[v.turn];
  useEffect(() => {
    const hide = () => setPeek(false);
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);
  if (!o || !p) return null;
  const act = (a: Action) => {
    if (submit(a)) {
      setPeek(false);
      feel.emit("tap");
    }
  };
  return (
    <>
      <div class="mh-private">
        <button
          type="button"
          class="mh-peek"
          aria-label="Hold to peek"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setPeek(true);
          }}
          onPointerUp={() => setPeek(false)}
          onPointerCancel={() => setPeek(false)}
          onLostPointerCapture={() => setPeek(false)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") setPeek(true);
          }}
          onKeyUp={() => setPeek(false)}
          onBlur={() => setPeek(false)}
        >
          <Card id={peek ? p.cards[0] : undefined} />
          <Card id={peek ? p.cards[1] : undefined} />
        </button>
        <div>
          <small>
            {p.name} · {p.chips}
          </small>
          <strong>
            {peek
              ? v.board.length
                ? best([...p.cards, ...v.board]).label
                : "Your hand"
              : "Hold cards to peek"}
          </strong>
        </div>
      </div>
      {amount > 0 ? (
        <>
          <div class="mh-range">
            <input
              aria-label="Bet amount"
              type="range"
              min={o.min}
              max={o.max}
              value={amount}
              onInput={(e) => raise(Number(e.currentTarget.value))}
            />
            <button type="button" onClick={() => raise(o.max)}>
              All in
            </button>
          </div>
          <div class="mh-buttons">
            <button type="button" onClick={() => raise(0)}>
              Cancel
            </button>
            <button type="button" onClick={() => act(amount)}>
              {amount === o.max ? "All in" : v.price ? "Raise to" : "Bet"} {amount}
            </button>
          </div>
        </>
      ) : (
        <div class="mh-buttons">
          <button type="button" onClick={() => act("fold")}>
            Fold
          </button>
          <button type="button" onClick={() => act("call")}>
            {o.call ? (o.call === p.chips ? "All in " : "Call ") + o.call : "Check"}
          </button>
          {o.canRaise && (
            <button type="button" onClick={() => raise(o.min)}>
              {v.price ? "Raise" : "Bet"} ›
            </button>
          )}
        </div>
      )}
    </>
  );
}
