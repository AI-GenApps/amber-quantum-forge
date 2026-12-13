import { Button, Sheet } from "@web-games/kit";
import { t } from "../strings";

export interface GameMenuProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onNewGame: () => void;
  readonly onHome: () => void;
  readonly onHowTo: () => void;
  readonly onSettings: () => void;
}

export function GameMenu({ open, onClose, onNewGame, onHome, onHowTo, onSettings }: GameMenuProps) {
  return (
    <Sheet open={open} onClose={onClose} title={t("game.menu")}>
      <div class="hh-stack">
        <Button onClick={onClose}>{t("game.resume")}</Button>
        <Button variant="secondary" onClick={onHowTo}>
          {t("game.menuHowTo")}
        </Button>
        <Button variant="secondary" onClick={onSettings}>
          {t("game.menuSettings")}
        </Button>
        <Button variant="secondary" onClick={onNewGame}>
          {t("game.menuRestart")}
        </Button>
        <Button variant="ghost" onClick={onHome}>
          {t("game.menuHome")}
        </Button>
      </div>
    </Sheet>
  );
}
