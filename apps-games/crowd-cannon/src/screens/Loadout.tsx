import { CHAMPION_INFO, levelOf, loadoutOf, startCrowdOf } from "@web-games/crowd-cannon-core";
import { Button, Card, Screen, StarRating } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { Sprite } from "../art/Sprite";
import { ScreenHeader } from "../components/ScreenHeader";
import { CHAMPION_COPY } from "../copy/text";
import { worldName } from "../game/launch";
import { chooseChampion } from "../save/actions";

const ENEMY_NAMES = ["Murklings", "Crawlers", "Hulks", "Wardens"] as const;

/** Pre-level screen: what the level holds and which champion to bring. */
export function LoadoutScreen({ level: id }: { level: number }) {
  const { router, services, feedback } = useApp();
  const profile = useProfile();
  const level = levelOf(id);
  const { progress } = profile;
  const loadout = loadoutOf(progress);
  const counts = [0, 0, 0, 0];
  for (const wave of level.waves) counts[wave.type] = (counts[wave.type] ?? 0) + wave.count;
  const stars = progress.stars[id - 1] ?? 0;
  return (
    <Screen name="loadout" class="cc-page">
      <ScreenHeader title={`Level ${id}`} />
      <div class="cc-columns">
        <Card title={`${worldName(level.world)}${level.boss ? " · Boss" : ""}`}>
          <ul class="cc-facts">
            <li>
              Spire strength <strong>{level.towerHits}</strong>
              {level.shield ? " (shielded)" : ""}
            </li>
            <li>
              Gates <strong>{level.gates.length}</strong>
              {level.tint ? " · Lantern Swap" : ""}
            </li>
            <li>
              Murk{" "}
              <strong>
                {counts
                  .map((n, i) => (n > 0 ? `${n} ${ENEMY_NAMES[i]}` : ""))
                  .filter(Boolean)
                  .join(", ")}
              </strong>
            </li>
            <li>
              Starting crowd <strong>{startCrowdOf(loadout)}</strong>
            </li>
            <li>
              Best <StarRating value={stars} class="cc-inline-stars" />
              {progress.bestScore[id - 1] ? ` · score ${progress.bestScore[id - 1]}` : ""}
            </li>
          </ul>
        </Card>
        <Card title="Champion">
          <div class="cc-pick">
            <button
              type="button"
              class="cc-pick__item"
              aria-pressed={progress.equippedChampion === 0}
              onClick={() => {
                feedback.emit("button");
                services.update((p) => {
                  const r = chooseChampion(p, 0);
                  return r.ok ? r.profile : p;
                });
              }}
            >
              <span class="cc-pick__none">None</span>
              <span>No champion</span>
            </button>
            {CHAMPION_INFO.map((info, i) => {
              const owned = progress.champions[i] === true;
              const copy = CHAMPION_COPY[i];
              return (
                <button
                  type="button"
                  key={info.name}
                  class="cc-pick__item"
                  aria-pressed={progress.equippedChampion === i + 1}
                  disabled={!owned}
                  data-champion={i + 1}
                  onClick={() => {
                    feedback.emit("button");
                    services.update((p) => {
                      const r = chooseChampion(p, i + 1);
                      return r.ok ? r.profile : p;
                    });
                  }}
                >
                  <Sprite frame={copy?.frame ?? ""} height={52} color="#FFB84D" />
                  <span>{owned ? info.name : `${info.name} (locked)`}</span>
                </button>
              );
            })}
          </div>
          {progress.champions.every((owned) => !owned) ? (
            <p class="cc-muted">Clear level 3 to recruit your first champion, the Kiln Golem.</p>
          ) : null}
        </Card>
      </div>
      <div class="cc-actions">
        <Button
          size="large"
          fullWidth
          onClick={() => {
            feedback.emit("button");
            router.push("battle", { kind: "level", level: id });
          }}
        >
          Start
        </Button>
        <Button variant="secondary" fullWidth onClick={() => router.push("shop")}>
          Upgrades
        </Button>
      </div>
    </Screen>
  );
}
