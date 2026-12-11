import { chapterPuzzles, getPuzzle } from "@web-games/chess-core";
import { Button, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import type { SlotId } from "../art/slots";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";
import { PuzzlePlayer } from "./PuzzlePlayer";

export function PuzzleScreen({ id }: { readonly id: string }) {
  const { router, services, feedback } = useApp();
  const puzzle = getPuzzle(id);
  if (puzzle === undefined) {
    return (
      <Screen name="puzzle" class="ch-screen">
        <Backdrop slot="backdrop-library" />
        <ScreenHeader title={t("puzzle.missing")} />
        <Button onClick={() => router.pop()}>{t("common.back")}</Button>
      </Screen>
    );
  }
  const siblings = chapterPuzzles(puzzle.chapter);
  const next = siblings[puzzle.index];
  const chapterBackdrop: SlotId = puzzle.chapter <= 2 ? "backdrop-library" : "backdrop-tournament";
  return (
    <PuzzlePlayer
      key={puzzle.id}
      puzzle={puzzle}
      screen="puzzle"
      title={t("puzzle.title", { number: puzzle.index, name: puzzle.title })}
      backdrop={chapterBackdrop}
      onSolved={(attempt) => {
        const finish = services.state.finishPuzzle(puzzle.id, attempt);
        if (finish.improved) feedback.emit("star");
        return {
          lines: [
            finish.improved
              ? t("puzzle.starsEarned", { count: finish.stars })
              : t("puzzle.starsKept", { count: finish.stars }),
          ],
          unlocks: finish.newUnlocks,
          shareText: null,
        };
      }}
      onNext={() => {
        if (next === undefined) router.pop();
        else router.replace("puzzle", { id: next.id });
      }}
    />
  );
}
