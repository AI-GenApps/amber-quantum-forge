// biome-ignore-all lint/a11y/useSemanticElements: buttons styled as radio choices
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: aria-checked belongs to the radio role
import { PERSONAS, type PersonaId } from "@web-games/chess-core";
import { Button, Screen } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import type { SideChoice } from "../app/routes";
import { ArtImage } from "../art/ArtImage";
import { PORTRAIT_SLOTS } from "../art/slots";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { t } from "../strings";

const SIDES: readonly SideChoice[] = ["white", "black", "random"];

export function PlaySetupScreen() {
  const { router } = useApp();
  const [opponent, setOpponent] = useState<PersonaId>("pip");
  const [side, setSide] = useState<SideChoice>("white");
  return (
    <Screen name="setup" class="ch-screen ch-setup">
      <Backdrop slot="backdrop-parlor" />
      <ScreenHeader title={t("setup.title")} />
      <h2 class="ch-eyebrow">{t("setup.opponent")}</h2>
      <div class="ch-carousel" role="radiogroup" aria-label={t("setup.opponent")}>
        {PERSONAS.map((persona) => {
          const selected = persona.id === opponent;
          return (
            <button
              key={persona.id}
              type="button"
              role="radio"
              class="ch-persona"
              data-persona={persona.id}
              aria-checked={selected}
              aria-label={t("setup.personaLabel", {
                name: persona.name,
                tier: persona.tier,
                strength: persona.strength,
              })}
              onClick={() => setOpponent(persona.id)}
            >
              <ArtImage slot={PORTRAIT_SLOTS[persona.id]} class="ch-portrait" />
              <span class="ch-persona-name">{persona.name}</span>
              <span class="ch-persona-tier">
                {t("setup.strength", { tier: persona.tier, strength: persona.strength })}
              </span>
              <span class="ch-persona-line">{t(`persona.${persona.id}`)}</span>
            </button>
          );
        })}
      </div>
      <h2 class="ch-eyebrow">{t("setup.side")}</h2>
      <div class="ch-sides" role="radiogroup" aria-label={t("setup.side")}>
        {SIDES.map((choice) => (
          <button
            key={choice}
            type="button"
            role="radio"
            class="ch-side"
            data-side={choice}
            aria-checked={side === choice}
            onClick={() => setSide(choice)}
          >
            {t(`side.${choice}`)}
          </button>
        ))}
      </div>
      <Button
        variant="primary"
        size="large"
        fullWidth
        onClick={() => router.push("game", { mode: "ai", opponent, side, resume: false })}
      >
        {t("setup.start")}
      </Button>
    </Screen>
  );
}
