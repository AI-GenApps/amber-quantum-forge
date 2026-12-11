import { type ChapterId, getChapter } from "@web-games/chess-core";
import { Button, Screen, StarRating } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave } from "../app/hooks";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { selectChapterPuzzles, selectChapters } from "../state/selectors";
import { t } from "../strings";
import { chapterBackdrop } from "./ChaptersScreen";

export function PuzzleListScreen({ chapter }: { readonly chapter: ChapterId }) {
  const { router } = useApp();
  const save = useSave();
  const info = getChapter(chapter);
  const view = selectChapters(save).find((entry) => entry.chapter.id === chapter);
  const unlocked = view?.unlocked ?? false;
  const puzzles = selectChapterPuzzles(save, chapter);
  return (
    <Screen name="puzzleList" class="ch-screen">
      <Backdrop slot={chapterBackdrop(info.backdrop)} />
      <ScreenHeader title={info.name} />
      <p class="ch-muted">{info.blurb}</p>
      {unlocked ? (
        <ul class="ch-puzzle-grid">
          {puzzles.map((entry) => (
            <li key={entry.puzzle.id}>
              <button
                type="button"
                class="ch-puzzle-btn"
                data-puzzle={entry.puzzle.id}
                data-stars={entry.stars}
                aria-label={t("list.puzzleLabel", {
                  number: entry.puzzle.index,
                  name: entry.puzzle.title,
                  count: entry.stars,
                })}
                onClick={() => router.push("puzzle", { id: entry.puzzle.id })}
              >
                <span class="ch-puzzle-num">{entry.puzzle.index}</span>
                <StarRating value={entry.stars} class="ch-puzzle-stars" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div class="ch-empty" data-locked-chapter="true">
          <p class="ch-body">{t("list.locked", { count: view?.missingStars ?? 0 })}</p>
          <Button onClick={() => router.pop()}>{t("common.back")}</Button>
        </div>
      )}
    </Screen>
  );
}
