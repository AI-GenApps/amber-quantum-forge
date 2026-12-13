import { Toggle } from "@web-games/kit";
import { useApp } from "../../app/AppContext";
import { useSave } from "../../app/hooks";
import { BOARD_THEMES, PIECE_SETS } from "../../board/cosmetics";
import type { SaveSettings } from "../../save/types";
import { t } from "../../strings";
import { Picker } from "./SettingsPickers";

type GameKey =
  | "showLegalMoves"
  | "showCoordinates"
  | "flipBoard"
  | "confirmMoves"
  | "autoQueen"
  | "showEvalBar";

const GAME_ROWS: ReadonlyArray<
  readonly [
    GameKey,
    (
      | "settings.legalMoves"
      | "settings.coordinates"
      | "settings.flip"
      | "settings.confirmMoves"
      | "settings.autoQueen"
      | "engine.evalBar.setting"
    ),
  ]
> = [
  ["showLegalMoves", "settings.legalMoves"],
  ["showCoordinates", "settings.coordinates"],
  ["flipBoard", "settings.flip"],
  ["confirmMoves", "settings.confirmMoves"],
  ["autoQueen", "settings.autoQueen"],
  ["showEvalBar", "engine.evalBar.setting"],
];

export function BoardSection() {
  const { services } = useApp();
  const save = useSave();
  const { settings } = save;
  const setGame = (patch: Partial<SaveSettings>): void => services.state.patchSettings(patch);
  return (
    <>
      <section class="ch-group" aria-label={t("settings.board")}>
        <h2 class="ch-subtitle">{t("settings.boardTheme")}</h2>
        <Picker
          label={t("settings.boardTheme")}
          items={BOARD_THEMES}
          unlocked={save.unlocked.boards}
          selected={settings.boardTheme}
          kind="board"
          onPick={(id) => setGame({ boardTheme: id })}
        />
        <h2 class="ch-subtitle">{t("settings.pieceSet")}</h2>
        <Picker
          label={t("settings.pieceSet")}
          items={PIECE_SETS}
          unlocked={save.unlocked.pieces}
          selected={settings.pieceSet}
          kind="pieces"
          onPick={(id) => setGame({ pieceSet: id })}
        />
      </section>
      <section class="ch-group" aria-label={t("settings.playOptions")}>
        <h2 class="ch-subtitle">{t("settings.playOptions")}</h2>
        {GAME_ROWS.map(([key, label]) => (
          <Toggle
            key={key}
            label={t(label)}
            checked={settings[key]}
            onChange={(value) => setGame({ [key]: value })}
          />
        ))}
      </section>
    </>
  );
}
