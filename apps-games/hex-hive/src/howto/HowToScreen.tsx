import { MAX_TIER, TIER_NAMES, UNDO_LIMIT } from "@web-games/hex-hive-core";
import { Card } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { TileFace } from "../board/Tile";
import { Page } from "../components/Page";
import { useSignal } from "../state/signal";
import { t } from "../strings";
import { paletteFor } from "../theme/tokens";
import { DirectionDiagram, MergeDiagram } from "./Diagram";

export function HowToScreen() {
  const { settings } = useApp();
  const palette = paletteFor(useSignal(settings.signal));
  return (
    <Page name="howto" title={t("howto.title")}>
      <Card title={t("howto.goal.title")}>
        <p class="hh-body">{t("howto.goal.body")}</p>
      </Card>
      <Card title={t("howto.move.title")}>
        <DirectionDiagram />
        <p class="hh-body">{t("howto.move.body")}</p>
      </Card>
      <Card title={t("howto.merge.title")}>
        <MergeDiagram />
        <p class="hh-body">{t("howto.merge.body")}</p>
      </Card>
      <Card title={t("howto.spawn.title")}>
        <p class="hh-body">{t("howto.spawn.body")}</p>
      </Card>
      <Card title={t("howto.undo.title")}>
        <p class="hh-body">{t("howto.undo.body", { count: UNDO_LIMIT })}</p>
      </Card>
      <Card title={t("howto.daily.title")}>
        <p class="hh-body">{t("howto.daily.body")}</p>
      </Card>
      <Card title={t("howto.ladder.title")}>
        <ol class="hh-ladder">
          {Array.from({ length: MAX_TIER }, (_, index) => (
            <li key={index}>
              <span class="hh-ladder-tile">
                <TileFace tier={index + 1} palette={palette} />
              </span>
              <span class="hh-ladder-name">{TIER_NAMES[index]}</span>
            </li>
          ))}
        </ol>
      </Card>
    </Page>
  );
}
