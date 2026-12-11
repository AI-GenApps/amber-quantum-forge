import { ProgressBar, Screen } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { GAME_TITLE } from "../brand";
import { clearRoomLink, readRoomLink } from "../online/deeplink";
import { t } from "../strings";

export function BootScreen() {
  const { boot, router, services } = useApp();
  const [fraction, setFraction] = useState(0);
  useEffect(() => {
    let alive = true;
    void boot((value) => {
      if (alive) setFraction(value);
    })
      .catch(() => undefined)
      .then(() => {
        if (!alive) return;
        const done = services.state.save.get().onboardingDone;
        const code = typeof window === "undefined" ? null : readRoomLink(window.location);
        if (typeof window !== "undefined") clearRoomLink(window.location, window.history);
        router.reset(done ? "home" : "onboarding");
        if (done && code !== null) router.push("online", { joinCode: code });
      });
    return () => {
      alive = false;
    };
  }, [boot, router, services]);
  return (
    <Screen name="boot" class="ch-screen ch-boot">
      <h1 class="ch-brand">{GAME_TITLE}</h1>
      <p class="ch-tagline">{t("boot.loading")}</p>
      <ProgressBar value={Math.round(fraction * 100)} label={t("boot.progress")} />
    </Screen>
  );
}
