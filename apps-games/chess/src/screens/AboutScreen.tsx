import { Card, Screen } from "@web-games/kit";
import pkg from "../../package.json";
import { GAME_TITLE } from "../brand";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { audioCredits } from "../credits/audio";
import { t } from "../strings";
import { FONT_CREDITS } from "../theme/fonts";

export function AboutScreen() {
  return (
    <Screen name="about" class="ch-screen">
      <Backdrop slot="backdrop-studio" />
      <ScreenHeader title={t("about.title")} />
      <Card tone="raised">
        <p class="ch-subtitle">{GAME_TITLE}</p>
        <p data-version={pkg.version}>{t("about.version", { version: pkg.version })}</p>
        <p class="ch-muted" data-privacy="offline">
          {t("about.privacy")}
        </p>
        <p class="ch-muted" data-privacy="online">
          {t("about.privacyOnline")}
        </p>
        <p class="ch-muted" data-privacy="opponents">
          {t("about.opponents")}
        </p>
      </Card>
      <Card title={t("about.fonts")}>
        <ul class="ch-list">
          {FONT_CREDITS.map((credit) => (
            <li key={credit.family} data-font={credit.family}>
              {t("about.fontLine", {
                family: credit.family,
                role: t(`about.role.${credit.role}`),
                licence: credit.licence,
              })}
            </li>
          ))}
        </ul>
      </Card>
      <Card title={t("about.audio")}>
        <p class="ch-muted">{t("about.audioBody")}</p>
        <ul class="ch-list">
          {audioCredits().map((credit) => (
            <li key={credit.pack.url} data-audio-pack={credit.pack.url}>
              {t("about.audioLine", { pack: credit.pack.name, files: credit.files.join(", ") })}
            </li>
          ))}
        </ul>
      </Card>
    </Screen>
  );
}
