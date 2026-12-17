import { ProgressBar, Screen } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { Backdrop } from "../components/Backdrop";
import { t } from "../strings";

export function BootScreen() {
  const env = useApp();
  const [fraction, setFraction] = useState(0);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    let live = true;
    const run = async (): Promise<void> => {
      try {
        env.playables?.firstFrameReady();
        await env.playables?.adapter.ready();
      } catch {
        if (live && env.playables) setSaveError(true);
        return;
      }
      try {
        await env.boot((value) => live && setFraction(value));
      } catch {
        if (env.playables) {
          if (live) setSaveError(true);
          return;
        }
      }
      if (!live) return;
      setFraction(1);
      const done = env.services.progression.current().onboardingDone;
      env.router.reset(done ? "home" : "onboarding");
      void env.playgama?.markGameReady();
    };
    void run();
    return () => {
      live = false;
    };
  }, [env]);

  if (saveError) {
    return (
      <Screen name="boot" class="ll-screen ll-boot">
        <p class="ll-body" role="alert">
          {t("boot.saveFailed")}
        </p>
      </Screen>
    );
  }

  return (
    <Screen name="boot" class="ll-screen ll-boot">
      <Backdrop chapter="key-art" />
      <div class="ll-boot-center">
        <h1 class="ll-brand">{t("app.title")}</h1>
        <p class="ll-tagline">{t("boot.loading")}</p>
        <ProgressBar value={fraction} max={1} label={t("boot.progress")} />
      </div>
    </Screen>
  );
}
