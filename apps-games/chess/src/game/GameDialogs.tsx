import type { Color } from "@web-games/chess-core";
import { useApp } from "../app/AppContext";
import { t } from "../strings";
import { ConfirmSheet, PauseSheet } from "./GameSheets";
import type { GameController } from "./view-types";

export type Pending = "pause" | "resign" | "restart" | "draw" | null;

export interface GameDialogsProps {
  readonly pending: Pending;
  readonly controller: GameController;
  /** Face to face: the player who asked to resign; the dialog turns to face them. */
  readonly resigning: Color | null;
  readonly turned: boolean;
  readonly onClose: () => void;
  readonly onRestartAsk: () => void;
  readonly onRematch: () => void;
}

/** The pause menu and the confirm dialogs of an offline game. */
export function GameDialogs(props: GameDialogsProps) {
  const { router } = useApp();
  const { pending, controller, onClose } = props;
  return (
    <>
      <PauseSheet
        open={pending === "pause"}
        onResume={onClose}
        onRestart={props.onRestartAsk}
        onHowTo={() => {
          onClose();
          router.push("howto", { page: "board" });
        }}
        onSettings={() => {
          onClose();
          router.push("settings");
        }}
        onQuit={() => router.reset("home")}
      />
      <ConfirmSheet
        open={pending === "resign"}
        title={t("resign.title")}
        body={t("resign.body")}
        confirmLabel={t("game.resign")}
        danger
        {...(props.turned ? { class: "ch-sheet-rotated" } : {})}
        onConfirm={() => {
          onClose();
          controller.resign(props.resigning ?? undefined);
        }}
        onCancel={onClose}
      />
      <ConfirmSheet
        open={pending === "restart"}
        title={t("restart.title")}
        body={t("restart.body")}
        confirmLabel={t("pause.restart")}
        danger
        onConfirm={props.onRematch}
        onCancel={onClose}
      />
      <ConfirmSheet
        open={pending === "draw"}
        title={t("draw.title")}
        body={t("draw.body")}
        confirmLabel={t("draw.agree")}
        onConfirm={() => {
          onClose();
          controller.offerDraw();
        }}
        onCancel={onClose}
      />
    </>
  );
}
