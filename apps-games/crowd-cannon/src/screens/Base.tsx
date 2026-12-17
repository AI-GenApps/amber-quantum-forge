import {
  BUILDING_INFO,
  BUILDINGS,
  type BuildingId,
  buildingCost,
  highestCleared,
  MAX_BUILDING_LEVEL,
} from "@web-games/crowd-cannon-core";
import { Button, Card, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { imageUrl } from "../art/files";
import { Sprite } from "../art/Sprite";
import { ScreenHeader } from "../components/ScreenHeader";
import { BUILDING_COPY } from "../copy/text";
import { buildBuilding } from "../save/actions";

/** Lantern Isle, the base-building meta: eight buildings with five levels each, paid in coins. */
export function BaseScreen() {
  const { services, feedback, announcer } = useApp();
  const { progress } = useProfile();
  const [message, setMessage] = useState("");
  const cleared = highestCleared(progress);
  const isle = imageUrl("isle-backdrop.webp");
  const build = (id: BuildingId): void => {
    const result = buildBuilding(services.profile.get(), id);
    const name = BUILDING_COPY[id].name;
    const text = result.ok ? `${name} is now level ${progress.buildings[id] + 1}.` : result.error;
    if (result.ok) services.update(() => result.profile);
    feedback.emit(result.ok ? "buy" : "error");
    setMessage(text);
    announcer.say(text);
  };
  return (
    <Screen name="base" class="cc-page cc-isle">
      <ScreenHeader title="Lantern Isle" />
      <div
        class="cc-isle__bg"
        style={isle ? { backgroundImage: `url(${isle})` } : {}}
        aria-hidden="true"
      />
      <p class="cc-message" role="status">
        {message}
      </p>
      <div class="cc-grid">
        {BUILDINGS.map((id) => {
          const level = progress.buildings[id];
          const info = BUILDING_INFO[id];
          const copy = BUILDING_COPY[id];
          const open = cleared >= info.unlock;
          const maxed = level >= MAX_BUILDING_LEVEL;
          const cost = maxed || !open ? 0 : buildingCost(id, level + 1);
          return (
            <Card key={id} class="cc-building" title={copy.name}>
              <div class="cc-building__row" data-testid={`building-${id}`} data-level={level}>
                <Sprite frame={copy.frame} height={84} color="#4A4F9A" label={copy.name} />
                <div>
                  <p class="cc-level-line">
                    Level {level} of {MAX_BUILDING_LEVEL}
                  </p>
                  <p class="cc-muted">
                    {copy.perLevel} per level ({level > 0 ? "now active" : "not built"})
                  </p>
                  <div class="cc-pips" aria-hidden="true">
                    {Array.from({ length: MAX_BUILDING_LEVEL }, (_, i) => (
                      <span key={i} class={i < level ? "cc-pip cc-pip--on" : "cc-pip"} />
                    ))}
                  </div>
                </div>
              </div>
              <Button
                fullWidth
                disabled={!open || maxed || progress.coins < cost}
                onClick={() => build(id)}
              >
                {!open
                  ? `Clear level ${info.unlock} to unlock`
                  : maxed
                    ? "Fully built"
                    : `${level === 0 ? "Build" : "Upgrade"} · ${cost} coins`}
              </Button>
            </Card>
          );
        })}
      </div>
    </Screen>
  );
}
