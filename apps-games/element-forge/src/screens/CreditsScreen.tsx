import { Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";

const LINES = ["credits.made", "credits.art", "credits.sound", "credits.fonts"] as const;

export function CreditsScreen() {
  const { online } = useApp();
  return (
    <Screen name="credits">
      <div class="ef-col">
        <ScreenHeader title={t("credits.title")} />
        <section class="ef-section">
          {LINES.map((line) => (
            <p key={line}>{t(line)}</p>
          ))}
          <p>{t(online?.configured ? "credits.privacyOnline" : "credits.privacy")}</p>
        </section>
      </div>
    </Screen>
  );
}
