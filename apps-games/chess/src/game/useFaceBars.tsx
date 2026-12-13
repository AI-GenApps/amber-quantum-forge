import { type Color, opposite, WHITE } from "@web-games/chess-core";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import type { PlayerNames } from "../save/types";
import { t } from "../strings";
import { nameOfColor } from "./names";
import { type DrawPrompt, PlayerBar } from "./PlayerBar";
import type { GameController, GameView } from "./view-types";

export interface FaceBarsInput {
  readonly controller: GameController;
  readonly view: GameView;
  readonly names: PlayerNames;
  readonly onResign: (color: Color) => void;
}

/**
 * The two per-player action bars of a face to face game. A draw offer made on one bar is answered on
 * the other; it lapses as soon as a move is played or taken back, like an offer across a real board.
 */
export const useFaceBars = ({ controller, view, names, onResign }: FaceBarsInput) => {
  const { announcer } = useApp();
  const [offer, setOffer] = useState<{ by: Color; ply: number } | null>(null);
  const ply = view.sans.length;
  const offeredBy = offer !== null && offer.ply === ply ? offer.by : null;
  const finished = view.finished !== null;
  const promptFor = (color: Color): DrawPrompt =>
    offeredBy === null || finished ? "none" : offeredBy === color ? "sent" : "incoming";
  const answer = (accept: boolean): void => {
    setOffer(null);
    if (accept) controller.offerDraw();
    else
      announcer.say(t("draw.declined", { name: nameOfColor(names, opposite(offeredBy ?? WHITE)) }));
  };
  return (position: "top" | "bottom", color: Color) => (
    <PlayerBar
      position={position}
      color={color}
      name={nameOfColor(names, color)}
      rivalName={nameOfColor(names, opposite(color))}
      canUndo={view.canUndo}
      finished={finished}
      draw={promptFor(color)}
      onUndo={() => controller.undo()}
      onPause={() => controller.pause()}
      onDraw={() => setOffer({ by: color, ply })}
      onResign={() => onResign(color)}
      onAccept={() => answer(true)}
      onDecline={() => answer(false)}
      onWithdraw={() => setOffer(null)}
    />
  );
};
