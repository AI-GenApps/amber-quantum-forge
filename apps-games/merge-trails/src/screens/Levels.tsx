import { Screen, StarRating } from "@web-games/kit";
import {
  CHAPTER_NAMES,
  isLevelUnlocked,
  LEVEL_COUNT,
  LEVELS_PER_CHAPTER,
  levelDef,
  totalStars,
} from "@web-games/merge-trails-core";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { LockIcon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { goalText } from "../copy/text";

export function LevelsScreen() {
  const { router, feedback } = useApp();
  const { progress } = useProfile();
  return (
    <Screen name="levels" class="mt-screen">
      <ScreenHeader title="Level map" />
      <p class="mt-muted">
        {totalStars(progress)} of {LEVEL_COUNT * 3} stars. Clear a level to open the next one.
      </p>
      {CHAPTER_NAMES.map((name, chapter) => (
        <section key={name} class="mt-chapter" aria-label={`Chapter ${chapter + 1}, ${name}`}>
          <h2 class="mt-chapter__title">
            {chapter + 1}. {name}
          </h2>
          <div class="mt-trail">
            {Array.from({ length: LEVELS_PER_CHAPTER }, (_, i) => {
              const id = chapter * LEVELS_PER_CHAPTER + i + 1;
              const record = progress.levels[id - 1];
              const open = isLevelUnlocked(progress, id);
              const def = levelDef(id);
              const stars = record?.stars ?? 0;
              const label = open
                ? `Level ${id}, ${def.name}. ${goalText(def.goal)}. ${stars} of 3 stars.`
                : `Level ${id}, locked. Clear level ${id - 1} first.`;
              return (
                <button
                  key={id}
                  type="button"
                  class={`mt-level${open ? "" : " mt-level--locked"}${stars > 0 ? " mt-level--done" : ""}`}
                  aria-label={label}
                  aria-disabled={!open}
                  data-level={id}
                  onClick={() => {
                    if (!open) return;
                    feedback.emit({ type: "button" });
                    router.push("game", { kind: "level", level: id });
                  }}
                >
                  <span class="mt-level__num" aria-hidden="true">
                    {open ? id : <LockIcon />}
                  </span>
                  <span class="mt-level__stars" aria-hidden="true">
                    <StarRating value={stars} label="" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </Screen>
  );
}
