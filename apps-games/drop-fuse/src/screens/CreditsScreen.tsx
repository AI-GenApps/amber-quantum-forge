import { Card, Screen } from "@web-games/kit";
import { useApp } from "../app/env";
import { GAME_TITLE } from "../brand";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";

export function CreditsScreen() {
  const { version, playgama } = useApp();
  return (
    <Screen name="credits" class="df-screen">
      <ScreenHeader title={t("credits.title")} />
      <div class="df-scroll">
        <Card tone="raised" title={GAME_TITLE}>
          <p class="df-body">{t("credits.made")}</p>
          <p class="df-body">{t("credits.art")}</p>
          <p class="df-body">{t("credits.fonts")}</p>
          <p class="df-body">{t(playgama ? "credits.privacyPlaygama" : "credits.privacy")}</p>
          <p class="df-muted">{t("credits.version", { version })}</p>
        </Card>
      </div>
    </Screen>
  );
}
