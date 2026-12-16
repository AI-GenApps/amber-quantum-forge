import {
  FIRE_INTERVALS,
  MAX_TRACK_LEVEL,
  SKIN_GEMS,
  TRACKS,
  type TrackId,
  trackCost,
} from "@web-games/crowd-cannon-core";
import { Button, Card, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useProfile } from "../app/hooks";
import { Sprite } from "../art/Sprite";
import { ScreenHeader } from "../components/ScreenHeader";
import { SKIN_FRAMES, SKIN_NAMES, TRACK_COPY } from "../copy/text";
import { chooseSkin, type Outcome, unlockSkin, upgradeTrack } from "../save/actions";
import type { Profile } from "../save/profile";

const effectOf = (track: TrackId, level: number): string => {
  switch (track) {
    case "fire":
      return `${(600 / (FIRE_INTERVALS[level] ?? 100)).toFixed(1)} glims per second`;
    case "hp":
      return `${10 + 2 * level} glim health`;
    case "crowd":
      return `${6 + 2 * level} starting glims`;
    case "charge":
      return `${100 + 8 * level}% charge gain`;
  }
};

/** Upgrades: the four cannon tracks (coins) and the cannon skins (gems). */
export function ShopScreen() {
  const { services, feedback, announcer } = useApp();
  const profile = useProfile();
  const { progress } = profile;
  const [message, setMessage] = useState("");
  const apply = (change: (p: Profile) => Outcome, done: string): void => {
    const result = change(services.profile.get());
    if (result.ok) {
      services.update(() => result.profile);
      feedback.emit("buy");
      setMessage(done);
      announcer.say(done);
    } else {
      feedback.emit("error");
      setMessage(result.error);
      announcer.say(result.error);
    }
  };
  return (
    <Screen name="shop" class="cc-page">
      <ScreenHeader title="Upgrades" />
      <p class="cc-message" role="status">
        {message}
      </p>
      <div class="cc-grid">
        {TRACKS.map((track) => {
          const level = progress.tracks[track];
          const maxed = level >= MAX_TRACK_LEVEL;
          const cost = maxed ? 0 : trackCost(track, level);
          const copy = TRACK_COPY[track];
          return (
            <Card key={track} title={copy.name} class="cc-upgrade">
              <p class="cc-muted">{copy.blurb}</p>
              <p data-testid={`track-${track}-level`} class="cc-level-line">
                Level {level} of {MAX_TRACK_LEVEL} · {effectOf(track, level)}
              </p>
              {!maxed ? <p class="cc-muted">Next: {effectOf(track, level + 1)}</p> : null}
              <div class="cc-pips" aria-hidden="true">
                {Array.from({ length: MAX_TRACK_LEVEL }, (_, i) => (
                  <span key={i} class={i < level ? "cc-pip cc-pip--on" : "cc-pip"} />
                ))}
              </div>
              <Button
                fullWidth
                disabled={maxed || progress.coins < cost}
                onClick={() =>
                  apply(
                    (p) => upgradeTrack(p, track),
                    `${copy.name} upgraded to level ${level + 1}.`,
                  )
                }
              >
                {maxed ? "Maxed" : `Upgrade · ${cost} coins`}
              </Button>
            </Card>
          );
        })}
      </div>
      <h2 class="cc-section">Cannon skins</h2>
      <div class="cc-grid cc-grid--three">
        {SKIN_NAMES.map((name, skin) => {
          const owned = progress.skins[skin] === true;
          const equipped = progress.skin === skin;
          const gems = SKIN_GEMS[skin] ?? 0;
          return (
            <Card key={name} class="cc-skin">
              <Sprite
                frame={SKIN_FRAMES[skin] ?? ""}
                height={84}
                color="#C89B3C"
                label={`${name} cannon`}
              />
              <strong>{name}</strong>
              <Button
                fullWidth
                variant={equipped ? "secondary" : "primary"}
                disabled={equipped || (!owned && progress.gems < gems)}
                onClick={() =>
                  owned
                    ? apply((p) => chooseSkin(p, skin), `${name} equipped.`)
                    : apply((p) => unlockSkin(p, skin), `${name} unlocked.`)
                }
              >
                {equipped ? "Equipped" : owned ? "Equip" : `${gems} gems`}
              </Button>
            </Card>
          );
        })}
      </div>
    </Screen>
  );
}
