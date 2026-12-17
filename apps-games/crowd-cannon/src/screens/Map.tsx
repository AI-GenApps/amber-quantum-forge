import {
  isBossLevel,
  isLevelUnlocked,
  LEVEL_COUNT,
  LEVELS_PER_WORLD,
  totalStars,
  WORLD_COUNT,
} from "@web-games/crowd-cannon-core";
import { Screen, StarRating } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { imageUrl, tileFile } from "../art/files";
import { LockIcon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { worldName } from "../game/launch";

/** The campaign map: four worlds of fifteen levels with their stars. */
export function MapScreen() {
  const { router, feedback } = useApp();
  const { progress } = useProfile();
  const worlds = Array.from({ length: WORLD_COUNT }, (_, w) => w + 1);
  return (
    <Screen name="map" class="cc-page">
      <ScreenHeader title="Campaign" />
      <p class="cc-muted cc-center" data-testid="star-total">
        {totalStars(progress)} of {LEVEL_COUNT * 3} stars
      </p>
      <div class="cc-worlds">
        {worlds.map((world) => {
          const first = (world - 1) * LEVELS_PER_WORLD + 1;
          const levels = Array.from({ length: LEVELS_PER_WORLD }, (_, i) => first + i);
          const tile = imageUrl(tileFile(world));
          const stars = levels.reduce((sum, level) => sum + (progress.stars[level - 1] ?? 0), 0);
          return (
            <section class="cc-world" key={world} aria-label={worldName(world)}>
              <header
                class="cc-world__head"
                style={tile ? { backgroundImage: `url(${tile})` } : {}}
              >
                <h2 class="cc-world__name">{worldName(world)}</h2>
                <span class="cc-world__stars">
                  {stars}/{LEVELS_PER_WORLD * 3}
                </span>
              </header>
              <ol class="cc-levels">
                {levels.map((level) => {
                  const open = isLevelUnlocked(progress, level);
                  const got = progress.stars[level - 1] ?? 0;
                  return (
                    <li key={level}>
                      <button
                        type="button"
                        class="cc-node"
                        data-level={level}
                        data-state={!open ? "locked" : got > 0 ? "cleared" : "open"}
                        data-boss={isBossLevel(level)}
                        disabled={!open}
                        aria-label={
                          open
                            ? `Level ${level}${isBossLevel(level) ? ", boss" : ""}, ${got} of 3 stars`
                            : `Level ${level}, locked`
                        }
                        onClick={() => {
                          feedback.emit("button");
                          router.push("loadout", { level });
                        }}
                      >
                        {open ? <span class="cc-node__n">{level}</span> : <LockIcon size={18} />}
                        {open ? <StarRating value={got} class="cc-node__stars" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </Screen>
  );
}
