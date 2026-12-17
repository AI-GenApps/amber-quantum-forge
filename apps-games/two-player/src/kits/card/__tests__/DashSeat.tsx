import {
  DASH_ROW_NAMES,
  DASH_ROWS,
  type DashAction,
  type DashView,
  dashScore,
  dashTotal,
} from "@web-games/two-player-core/kits/card";
import { CardBack } from "../CardFace";
import { DiceTray } from "../DiceTray";
import { Scoresheet } from "../Scoresheet";

export interface DashSeatProps {
  seat: "p1" | "p2";
  view: DashView;
  enabled: boolean;
  submit(action: DashAction): boolean;
}

const ROWS = DASH_ROWS.map((key) => ({ key, label: DASH_ROW_NAMES[key] }));

/** A seat view for the kit's demo game: dice tray, scoresheet and the face-down deck. */
export function DashSeat({ seat, view, enabled, submit }: DashSeatProps) {
  const mine = enabled && view.turn === seat;
  const rolled = view.hand.values.every((v) => v > 0);
  return (
    <div data-testid={`dash-${seat}`}>
      <DiceTray
        hand={view.hand}
        canHold={mine}
        canRoll={mine}
        onToggle={(index) => submit({ type: "hold", index })}
        onRoll={() => submit({ type: "roll" })}
      />
      <Scoresheet
        seat={seat}
        rows={ROWS}
        sheets={view.sheets}
        totals={{ p1: dashTotal({ ...view }, "p1"), p2: dashTotal({ ...view }, "p2") }}
        canPick={mine && rolled}
        preview={(row) => dashScore(row, view.hand.values)}
        onPick={(row) => submit({ type: "score", row })}
      />
      <CardBack width={36} label={`Deck, ${view.cardsLeft} cards`} />
    </div>
  );
}
