import { Screen, Tabs } from "@web-games/kit";
import { VARIANT_IDS, type VariantId } from "@web-games/solitaire-core";
import { useState } from "preact/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { VARIANT_NAMES } from "../copy";
import { CONTROLS, HOWTO } from "../howto/content";
import { MiniStack } from "../howto/MiniStack";

export function HowToBody({ variant }: { variant: VariantId }) {
  const content = HOWTO[variant];
  return (
    <div class="howto" data-testid={`howto-${variant}`}>
      <p class="howto-goal">
        <strong>Goal.</strong> {content.goal}
      </p>
      <figure class="howto-example">
        <MiniStack cards={content.example} />
        <figcaption>{content.exampleCaption}</figcaption>
      </figure>
      {[...content.sections, ...CONTROLS].map((section) => (
        <section key={section.heading}>
          <h3>{section.heading}</h3>
          <ul>
            {section.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function HowToScreen({ variant }: { variant: VariantId | undefined }) {
  const [selected, setSelected] = useState<VariantId>(variant ?? "klondike");
  return (
    <Screen name="howto" class="page">
      <ScreenHeader title="How to play" />
      <div class="page-body">
        <Tabs
          label="Game"
          selected={selected}
          onChange={(id) => setSelected(id as VariantId)}
          tabs={VARIANT_IDS.map((id) => ({ id, label: VARIANT_NAMES[id] }))}
        >
          <HowToBody variant={selected} />
        </Tabs>
      </div>
    </Screen>
  );
}
