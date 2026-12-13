// biome-ignore-all lint/a11y/useSemanticElements: buttons styled as radio choices
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: aria-checked belongs to the radio role
import { PERSONAS, type PersonaId, type TimeControl } from "@web-games/chess-core";
import { Button, Screen, Toggle } from "@web-games/kit";
import { useEffect, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSave, useSettingsView } from "../app/hooks";
import type { SideChoice } from "../app/routes";
import { ArtImage } from "../art/ArtImage";
import { PORTRAIT_SLOTS } from "../art/slots";
import { Backdrop } from "../components/Backdrop";
import { ScreenHeader } from "../components/ScreenHeader";
import { CrownBadge } from "../game/CrownBadge";
import { bestCrownLabel } from "../game/crowns-ui";
import type { LastGameConfig } from "../save/config-types";
import { t } from "../strings";
import { PlayerNames } from "./passplay/PlayerNames";
import { StartPosition } from "./passplay/StartPosition";
import { usePassSetup } from "./passplay/usePassSetup";
import { singleControlOf } from "./quickstart/config";
import { TimeControlPicker } from "./TimeControlPicker";

const SIDES: readonly SideChoice[] = ["white", "black", "random"];

export interface PlaySetupScreenProps {
  readonly mode?: "ai" | "pass";
  /** The last game config (Quick start's gear): opponent, side, clocks and every Pass and Play option. */
  readonly prefill?: LastGameConfig | undefined;
}

export function PlaySetupScreen({ mode = "ai", prefill }: PlaySetupScreenProps) {
  const { router, services, timing } = useApp();
  const { flipBoard } = useSettingsView();
  const { crowns } = useSave();
  const pass = mode === "pass";
  const last = prefill?.mode === mode ? prefill : undefined;
  const [opponent, setOpponent] = useState<PersonaId>(last?.opponent ?? "pip");
  const [side, setSide] = useState<SideChoice>(last?.side ?? "white");
  const [aiTime, setAiTime] = useState<TimeControl | null>(
    last === undefined ? null : singleControlOf(last.time),
  );
  const passSetup = usePassSetup(timing.nowMs, last);
  // Seating lives in the global "Flip board after each turn" setting: the last game's choice comes back.
  const lastFlip = last?.pass?.flipAfterTurn;
  // biome-ignore lint/correctness/useExhaustiveDependencies: applies the prefill once, on open
  useEffect(() => {
    if (lastFlip !== undefined && lastFlip !== flipBoard) {
      services.state.patchSettings({ flipBoard: lastFlip });
    }
  }, []);
  const start = (): void => {
    if (!pass) {
      services.state.setLastGameConfig({ mode: "ai", opponent, side, time: aiTime });
      router.push("game", { mode: "ai", opponent, side, resume: false, time: aiTime });
      return;
    }
    services.state.setLastGameConfig(passSetup.config(flipBoard));
    const { time, pass: options } = passSetup.routeOptions(flipBoard);
    router.push("game", {
      mode: "pass",
      opponent: null,
      side: "white",
      resume: false,
      time,
      pass: options,
    });
  };
  return (
    <Screen name="setup" class="ch-screen ch-setup">
      <Backdrop slot="backdrop-parlor" />
      <ScreenHeader title={pass ? t("setup.passTitle") : t("setup.title")} />
      {pass ? <p class="ch-muted">{t("setup.passHint")}</p> : null}
      {pass ? null : (
        <>
          <h2 class="ch-eyebrow">{t("setup.opponent")}</h2>
          <div class="ch-carousel" role="radiogroup" aria-label={t("setup.opponent")}>
            {PERSONAS.map((persona) => {
              const selected = persona.id === opponent;
              const best = crowns[persona.id];
              const personaLabel = t("setup.personaLabel", {
                name: persona.name,
                tier: persona.tier,
                strength: persona.strength,
              });
              return (
                <button
                  key={persona.id}
                  type="button"
                  role="radio"
                  class="ch-persona"
                  data-persona={persona.id}
                  aria-checked={selected}
                  aria-label={
                    best ? `${personaLabel}. ${bestCrownLabel(persona.name, best)}` : personaLabel
                  }
                  data-best-crown={best ? best.tier : undefined}
                  onClick={() => setOpponent(persona.id)}
                >
                  <ArtImage slot={PORTRAIT_SLOTS[persona.id]} class="ch-portrait" />
                  <span class="ch-persona-name">{persona.name}</span>
                  <span class="ch-persona-tier">
                    {t("setup.strength", { tier: persona.tier, strength: persona.strength })}
                  </span>
                  <span class="ch-persona-line">{t(`persona.${persona.id}`)}</span>
                  {best ? (
                    <span class="ch-persona-crown" data-persona-crown={persona.id}>
                      <CrownBadge
                        crowns={best}
                        size="small"
                        label={bestCrownLabel(persona.name, best)}
                      />
                    </span>
                  ) : null}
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
        </>
      )}
      {pass ? <PlayerNames setup={passSetup} /> : null}
      <h2 class="ch-eyebrow">{t("setup.time")}</h2>
      {pass ? (
        <TimeControlPicker
          value={passSetup.time}
          onChange={passSetup.setTime}
          clocks={{
            separate: passSetup.separate,
            onSeparate: passSetup.setSeparate,
            black: passSetup.black,
            onBlack: passSetup.setBlack,
            names: passSetup.names,
          }}
        />
      ) : (
        <TimeControlPicker value={aiTime} onChange={setAiTime} />
      )}
      {pass ? (
        <>
          <StartPosition
            names={passSetup.names}
            mode={passSetup.mode}
            onMode={passSetup.setMode}
            removed={passSetup.removed}
            onPreset={passSetup.applyPreset}
            onSquare={passSetup.tapSquare}
            onReset={passSetup.resetRemoved}
            editing={passSetup.editing}
            onEditing={passSetup.setEditing}
            chess960Id={passSetup.chess960Id}
            onShuffle={passSetup.shuffle}
          />
          <h2 class="ch-eyebrow">{t("setup.board")}</h2>
          <div class="ch-group" data-pass-options="true">
            <Toggle
              label={t("passplay.flipAfterTurn")}
              checked={flipBoard}
              onChange={(value) => services.state.patchSettings({ flipBoard: value })}
            />
            <p class="ch-muted ch-help">{t("setup.flipHelp")}</p>
          </div>
        </>
      ) : null}
      <Button variant="primary" size="large" fullWidth onClick={start}>
        {t("setup.start")}
      </Button>
    </Screen>
  );
}
