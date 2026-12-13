import { GAME_TITLE } from "../brand";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";

const LIBRARIES = ["Preact", "Capacitor", "Vite"] as const;

export function CreditsScreen() {
  return (
    <main class="tt-screen tt-credits" data-screen="credits">
      <ScreenHeader title={t("screen.credits.title")} />
      <article class="tt-article">
        <h2 class="tt-subtitle">{GAME_TITLE}</h2>
        <p class="tt-body">{t("screen.credits.made")}</p>
        <p class="tt-body">{t("screen.credits.art")}</p>
        <p class="tt-body">{t("screen.credits.sound")}</p>
        <h2 class="tt-subtitle">{t("screen.credits.built")}</h2>
        <ul class="tt-list">
          {LIBRARIES.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
        <p class="tt-muted">{t("screen.credits.privacy")}</p>
      </article>
    </main>
  );
}
