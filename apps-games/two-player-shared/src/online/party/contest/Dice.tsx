import type { ContestView } from "@repo/duo-protocol/table";
import {
  bonusSubtotal,
  CLASSIC_SHEET,
  scoreRow,
} from "@web-games/two-player-core/games/10-dice-sheet";
import { useRef, useState } from "preact/hooks";
import { text as sheetText } from "../../../games/10-dice-sheet/messages";
import { fill } from "../../../i18n";
import { DieFace } from "../../../kits/card/DieFace";
import type { PlayProps } from "./display";
import { screenText } from "./messages/screen";

type View = Extract<ContestView, { game: "dice-sheet" }>;
export function Dice({ view: v, send, tv = false }: PlayProps<View> & { tv?: boolean }) {
  const { hand: h, choice } = v;
  const [submitted, set] = useState<View | null>(null);
  const pending = submitted === v;
  const roll =
    v.rows.reduce((n, r) => n + r.entries.filter((x) => x !== null).length, 0) * 4 +
    3 -
    h.rollsLeft;
  const initial = useRef(roll);
  const rolled = h.rollsLeft < 3;
  const show = !rolled && choice ? choice : null;
  const dice = show?.dice ?? h.values,
    held = show?.held ?? h.held;
  const row = v.rows.find((r) => r.seat === (v.turn ?? v.winner)) ?? v.rows.at(-1)!;
  const active = !!send && !pending;
  const tumbling = pending || (rolled && initial.current !== roll);
  const faces = (
    <div class="contest-dice">
      {dice.map((value, i) => {
        const pinned = !!held[i] && !(pending && !rolled);
        const face = <DieFace value={value} held={pinned} />;
        const key = (pending ? roll + 1 : roll) + "-" + i;
        return tv ? (
          <div key={key} data-held={pinned} data-roll={tumbling && !pinned}>
            {face}
          </div>
        ) : (
          <button
            key={key}
            type="button"
            aria-label={fill(screenText.die, { n: i + 1 })}
            aria-pressed={pinned}
            disabled={!active || !rolled || !h.rollsLeft}
            data-held={pinned}
            data-roll={tumbling && !pinned}
            onClick={() => send?.({ type: "hold", die: i })}
          >
            {face}
          </button>
        );
      })}
    </div>
  );
  if (tv) return faces;
  const upper = bonusSubtotal(CLASSIC_SHEET, row.entries);
  return (
    <>
      {faces}
      <div class="contest-sheet">
        {CLASSIC_SHEET.rows.map(({ key }, i) => {
          const name = sheetText.rows[key as keyof typeof sheetText.rows];
          const filled = row.entries[i] != null;
          return (
            <button
              type="button"
              key={key}
              data-filled={filled}
              disabled={!active || filled || !rolled}
              onClick={() => send?.({ type: "score", row: i })}
            >
              <span>{name}</span>
              <b>{row.entries[i] ?? (rolled ? scoreRow(CLASSIC_SHEET, i, h.values) : "–")}</b>
            </button>
          );
        })}
        <span>{fill(screenText.bonus, { value: upper >= 63 ? "+35" : upper + "/63" })}</span>
      </div>
      <button
        type="button"
        class="duo-button duo-button--primary"
        disabled={!active || h.rollsLeft === 0}
        onClick={() => {
          if (send?.({ type: "roll" })) set(v);
        }}
      >
        {!send ? screenText.watching : h.rollsLeft ? screenText.rollDice : screenText.pickRow}
      </button>
    </>
  );
}
