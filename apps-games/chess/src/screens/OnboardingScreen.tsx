import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { GAME_TITLE } from "../brand";
import { Backdrop } from "../components/Backdrop";
import { t } from "../strings";

export function OnboardingScreen() {
  const { router, services } = useApp();
  const finish = (): void => {
    services.state.completeOnboarding();
    if (router.canGoBack) router.pop();
    else router.reset("home");
  };
  return (
    <Screen name="onboarding" class="ch-screen ch-onboarding">
      <Backdrop slot="backdrop-studio" />
      <div class="ch-home-top">
        <h1 class="ch-brand">{GAME_TITLE}</h1>
      </div>
      <Card tone="raised" title={t("onboarding.title")}>
        <p class="ch-body">{t("onboarding.body")}</p>
        <div class="ch-actions">
          <Button variant="secondary" onClick={finish}>
            {t("onboarding.skip")}
          </Button>
          <Button variant="primary" onClick={finish}>
            {t("onboarding.start")}
          </Button>
        </div>
      </Card>
    </Screen>
  );
}
