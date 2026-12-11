import { MAX_STARS } from "@web-games/chess-core";
import { Card, ProgressBar, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import type { SlotId } from "../art/slots";
import { Backdrop } from "../components/Backdrop";
import { Icon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { selectChapters, selectNextUnlock, selectTotalStars } from "../state/selectors";
import { t } from "../strings";

export function ChaptersScreen() {
  const { router } = useApp();
  const save = useSave();
  const chapters = selectChapters(save);
  const next = selectNextUnlock(save);
  return (
    <Screen name="chapters" class="ch-screen">
      <Backdrop slot="backdrop-library" />
      <ScreenHeader title={t("chapters.title")} />
      <p class="ch-muted" data-total-stars={selectTotalStars(save)}>
        {t("chapters.total", { count: selectTotalStars(save), max: MAX_STARS })}
        {next ? ` ${t("chapters.next", { count: next.remaining, name: next.name })}` : ""}
      </p>
      <ul class="ch-list">
        {chapters.map((view) => {
          const { chapter } = view;
          const open = (): void => router.push("puzzleList", { chapter: chapter.id });
          const label = view.unlocked
            ? t("chapters.openLabel", {
                name: chapter.name,
                solved: view.solved,
                total: view.total,
              })
            : t("chapters.lockedLabel", { name: chapter.name, count: view.missingStars });
          return (
            <li key={chapter.id}>
              <button
                type="button"
                class="ch-chapter"
                data-chapter={chapter.id}
                data-locked={view.unlocked ? "false" : "true"}
                aria-label={label}
                aria-disabled={!view.unlocked}
                disabled={!view.unlocked}
                onClick={open}
              >
                <Card tone="raised">
                  <span class="ch-chapter-head">
                    <span class="ch-chapter-name">{chapter.name}</span>
                    {view.unlocked ? null : (
                      <span class="ch-locked">
                        <Icon name="lock" size={18} />
                        {t("chapters.toGo", { count: view.missingStars })}
                      </span>
                    )}
                  </span>
                  <span class="ch-chapter-blurb">{chapter.blurb}</span>
                  <span class="ch-chapter-meta">
                    {t("chapters.progress", {
                      solved: view.solved,
                      total: view.total,
                      stars: view.stars,
                      max: view.maxStars,
                    })}
                  </span>
                  <ProgressBar
                    value={view.stars}
                    max={view.maxStars}
                    label={t("chapters.starsBar", { name: chapter.name })}
                  />
                </Card>
              </button>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}

export const chapterBackdrop = (backdrop: string): SlotId =>
  backdrop === "backdrop-tournament" ? "backdrop-tournament" : "backdrop-library";
