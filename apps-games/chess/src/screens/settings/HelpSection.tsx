import { Button } from "@web-games/kit";
import pkg from "../../../package.json";
import { useApp } from "../../app/AppContext";
import { t } from "../../strings";

export function HelpSection() {
  const { router } = useApp();
  return (
    <section class="ch-group" aria-label={t("settings.section.help")}>
      <Button variant="secondary" fullWidth onClick={() => router.push("onboarding")}>
        {t("settings.replayIntro")}
      </Button>
      <Button variant="secondary" fullWidth onClick={() => router.push("about")}>
        {t("home.about")}
      </Button>
      <p class="ch-muted ch-settings-version">{t("about.version", { version: pkg.version })}</p>
    </section>
  );
}
