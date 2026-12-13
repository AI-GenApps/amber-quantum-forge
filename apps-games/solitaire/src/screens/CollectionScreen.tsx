import { Screen } from "@web-games/kit";
import {
  CARD_BACKS,
  CARD_FACES,
  type Cosmetic,
  nextUnlock,
  type SaveSettings,
  TABLE_THEMES,
  totalStars,
} from "@web-games/solitaire-core";
import { useEnv } from "../app/AppContext";
import { artUrl, tableSlot } from "../art/slots";
import { CardBackArt } from "../cards/CardBack";
import { CardFaceArt } from "../cards/CardFace";
import { Icon } from "../components/icons";
import { ScreenHeader } from "../components/ScreenHeader";
import { useProfile } from "../state/profile";
import { tableThemeById } from "../theme/themes";

type Key = "tableTheme" | "cardBack" | "cardFace";

interface SectionProps {
  readonly title: string;
  readonly settingKey: Key;
  readonly items: readonly Cosmetic[];
  readonly selected: string;
  readonly stars: number;
  readonly onPick: (key: Key, id: string) => void;
  readonly preview: (item: Cosmetic) => preact.ComponentChildren;
}

function Section(props: SectionProps) {
  return (
    <section class="panel" aria-label={props.title}>
      <h2>{props.title}</h2>
      <ul class="cosmetics">
        {props.items.map((item) => {
          const locked = item.stars > props.stars;
          const on = props.selected === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                class={`cosmetic${on ? " cosmetic--on" : ""}${locked ? " cosmetic--locked" : ""}`}
                disabled={locked}
                aria-pressed={on}
                data-testid={`cosmetic-${item.id}`}
                aria-label={`${item.name}${locked ? `, locked, ${item.stars - props.stars} more stars needed` : on ? ", selected" : ""}`}
                onClick={() => props.onPick(props.settingKey, item.id)}
              >
                <span class="cosmetic-preview">{props.preview(item)}</span>
                <span class="cosmetic-name">{item.name}</span>
                <span class="cosmetic-state">
                  {locked ? (
                    <>
                      <Icon name="lock" size={16} /> {item.stars - props.stars} more ★
                    </>
                  ) : on ? (
                    <>
                      <Icon name="check" size={16} /> In use
                    </>
                  ) : (
                    "Use"
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CollectionScreen() {
  const env = useEnv();
  const profile = useProfile(env.profile);
  const stars = totalStars(profile.stars);
  const next = nextUnlock(stars);
  const s = profile.settings;
  const pick = (key: Key, id: string): void => {
    env.profile.update((save) => ({
      ...save,
      settings: { ...save.settings, [key]: id } as SaveSettings,
    }));
    env.feedback.fire("button");
  };
  return (
    <Screen name="collection" class="page">
      <ScreenHeader title="Collection" />
      <div class="page-body">
        <p class="muted" data-testid="collection-stars">
          {stars} stars collected.{" "}
          {next ? `${next.remaining} more to unlock ${next.name}.` : "Everything is unlocked."}
        </p>
        <Section
          title="Table themes"
          settingKey="tableTheme"
          items={TABLE_THEMES}
          selected={s.tableTheme}
          stars={stars}
          onPick={pick}
          preview={(item) => {
            const theme = tableThemeById(item.id);
            const url = artUrl(tableSlot(item.id));
            return (
              <span
                class="swatch"
                style={{
                  background: `${url ? `url(${url}) center/cover, ` : ""}linear-gradient(160deg, ${theme.raised}, ${theme.base})`,
                }}
              />
            );
          }}
        />
        <Section
          title="Card backs"
          settingKey="cardBack"
          items={CARD_BACKS}
          selected={s.cardBack}
          stars={stars}
          onPick={pick}
          preview={(item) => (
            <span class="mini-card">
              <CardBackArt design={item.id} />
            </span>
          )}
        />
        <Section
          title="Card faces"
          settingKey="cardFace"
          items={CARD_FACES}
          selected={s.cardFace}
          stars={stars}
          onPick={pick}
          preview={(item) => (
            <span class="mini-fan" data-face={item.id}>
              <span class="mini-card">
                <CardFaceArt card={12 + 13} largeIndex={false} />
              </span>
              <span class="mini-card">
                <CardFaceArt card={13 * 2 + 6} largeIndex={false} />
              </span>
              <span class="mini-card">
                <CardFaceArt card={13 * 3 + 0} largeIndex={false} />
              </span>
              <span class="mini-card">
                <CardFaceArt card={13 + 10} largeIndex={false} />
              </span>
            </span>
          )}
        />
      </div>
    </Screen>
  );
}
