import { Button } from "@web-games/kit";
import { RestartIcon, UndoIcon } from "../components/icons";
import { type Session, undosLeft } from "../model/session";

export interface ControlsProps {
  readonly session: Session;
  readonly canUndo: boolean;
  readonly canRestart: boolean;
  readonly onUndo: () => void;
  readonly onRestart: () => void;
  readonly onMenu: () => void;
}

/** Undo (with how many are left), restart and the menu, all at least 48px tall. */
export function Controls({
  session,
  canUndo,
  canRestart,
  onUndo,
  onRestart,
  onMenu,
}: ControlsProps) {
  const noUndo = session.options.mode === "daily";
  return (
    <div class="mt-controls">
      <Button variant="secondary" disabled={!canUndo} onClick={onUndo}>
        <UndoIcon /> {noUndo ? "No undo" : `Undo (${undosLeft(session)})`}
      </Button>
      {canRestart ? (
        <Button variant="secondary" onClick={onRestart}>
          <RestartIcon /> Restart
        </Button>
      ) : null}
      <Button variant="secondary" onClick={onMenu}>
        Menu
      </Button>
    </div>
  );
}
