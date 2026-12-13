import { Card } from "@web-games/kit";
import { GAME_TITLE } from "../brand";
import { Page } from "../components/Page";
import { t } from "../strings";

export function CreditsScreen() {
  return (
    <Page name="credits" title={t("credits.title")}>
      <Card title={GAME_TITLE}>
        <ul class="hh-list hh-plain">
          <li>{t("credits.made")}</li>
          <li>{t("credits.art")}</li>
          <li>{t("credits.sound")}</li>
          <li>{t("credits.fonts")}</li>
          <li>{t("credits.software")}</li>
        </ul>
      </Card>
    </Page>
  );
}
