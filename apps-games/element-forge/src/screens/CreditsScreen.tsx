import { Screen } from "@web-games/kit";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";

const LINES = [
  "credits.made",
  "credits.art",
  "credits.sound",
  "credits.fonts",
  "credits.privacy",
] as const;

export function CreditsScreen() {
  return (
    <Screen name="credits">
      <div class="ef-col">
        <ScreenHeader title={t("credits.title")} />
        <section class="ef-section">
          {LINES.map((line) => (
            <p key={line}>{t(line)}</p>
          ))}
        </section>
      </div>
    </Screen>
  );
}
