import { CHAMPION_INFO, highestCleared } from "@web-games/crowd-cannon-core";
import { Button, Card, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { Sprite } from "../art/Sprite";
import { ScreenHeader } from "../components/ScreenHeader";
import { CHAMPION_COPY } from "../copy/text";
import { chooseChampion, type Outcome, recruitChampion } from "../save/actions";
import type { Profile } from "../save/profile";

/** The five champions: recruit with coins once their level is cleared, then equip one. */
export function ChampionsScreen() {
  const { services, feedback, announcer } = useApp();
  const { progress } = useProfile();
  const [message, setMessage] = useState("");
  const cleared = highestCleared(progress);
  const apply = (change: (p: Profile) => Outcome, done: string): void => {
    const result = change(services.profile.get());
    const text = result.ok ? done : result.error;
    if (result.ok) services.update(() => result.profile);
    feedback.emit(result.ok ? "buy" : "error");
    setMessage(text);
    announcer.say(text);
  };
  return (
    <Screen name="champions" class="cc-page">
      <ScreenHeader title="Champions" />
      <p class="cc-message" role="status">
        {message}
      </p>
      <div class="cc-grid">
        {CHAMPION_INFO.map((info, i) => {
          const id = i + 1;
          const owned = progress.champions[i] === true;
          const equipped = progress.equippedChampion === id;
          const open = cleared >= info.unlock;
          const copy = CHAMPION_COPY[i];
          return (
            <Card key={info.name} class="cc-champion-card" title={info.name}>
              <div class="cc-champion-card__row" data-testid={`champion-${id}`}>
                <Sprite frame={copy?.frame ?? ""} height={96} color="#FFB84D" label={info.name} />
                <div>
                  <p class="cc-ability">{copy?.ability}</p>
                  <p class="cc-muted">{copy?.blurb}</p>
                </div>
              </div>
              {owned ? (
                <Button
                  fullWidth
                  variant={equipped ? "secondary" : "primary"}
                  disabled={equipped}
                  onClick={() => apply((p) => chooseChampion(p, id), `${info.name} equipped.`)}
                >
                  {equipped ? "Equipped" : "Equip"}
                </Button>
              ) : open ? (
                <Button
                  fullWidth
                  disabled={progress.coins < info.coins}
                  onClick={() => apply((p) => recruitChampion(p, id), `${info.name} recruited.`)}
                >
                  {info.coins === 0 ? "Recruit · free" : `Recruit · ${info.coins} coins`}
                </Button>
              ) : (
                <Button fullWidth disabled>
                  Clear level {info.unlock} to unlock
                </Button>
              )}
            </Card>
          );
        })}
      </div>
    </Screen>
  );
}
