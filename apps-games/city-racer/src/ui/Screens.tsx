import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { GAME_TITLE } from "../brand";
import type { Screen } from "../game/session";
import type { Saved } from "../game/storage";
import { Credits, MapCredit } from "./Credits";

export interface Actions {
  drive(): void;
  resume(): void;
  restart(): void;
  back(): void;
  skipIntro(): void;
  togglePause(): void;
  open(screen: "settings" | "credits"): void;
  set(change: Partial<Pick<Saved, "quality" | "autoGas">>): void;
}

interface Props {
  screen: Screen;
  actions: Actions;
  saved: Pick<Saved, "quality" | "autoGas">;
  mapUrl: string;
}

/** A menu panel. Its first button takes the focus, for keyboard and gamepad. */
function Panel({ title, children }: { title: string; children: ComponentChildren }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.querySelector("button")?.focus();
  }, []);
  return (
    <div class="panel" ref={panel} role="dialog" aria-label={title}>
      {children}
    </div>
  );
}

const QUALITY = ["auto", "high", "low"] as const;

export function Screens({ screen, actions, saved, mapUrl }: Props) {
  if (screen === "race") return null;
  if (screen === "intro")
    return (
      <button type="button" class="intro-skip" onClick={actions.skipIntro}>
        <span>Press to skip</span>
      </button>
    );
  const more = (
    <>
      <button type="button" onClick={() => actions.open("settings")}>
        Settings
      </button>
      <button type="button" onClick={() => actions.open("credits")}>
        Credits
      </button>
    </>
  );
  if (screen === "title")
    return (
      <Panel key="title" title="Title">
        <h1>{GAME_TITLE}</h1>
        <p>One lap of Lower Manhattan at sunset.</p>
        <button type="button" class="primary" onClick={actions.drive}>
          Drive
        </button>
        {more}
        <p class="keys">Arrows or WASD drive, Space drifts, R resets, Esc pauses.</p>
        <MapCredit />
      </Panel>
    );
  if (screen === "pause")
    return (
      <Panel key="pause" title="Paused">
        <h2>Paused</h2>
        <button type="button" class="primary" onClick={actions.resume}>
          Resume
        </button>
        <button type="button" onClick={actions.restart}>
          Restart
        </button>
        {more}
        <MapCredit />
      </Panel>
    );
  if (screen === "settings")
    return (
      <Panel key="settings" title="Settings">
        <h2>Settings</h2>
        <fieldset>
          <legend>Picture quality</legend>
          {QUALITY.map((q) => (
            <button
              type="button"
              key={q}
              aria-pressed={saved.quality === q}
              onClick={() => actions.set({ quality: q })}
            >
              {q === "auto" ? "Auto" : q === "high" ? "High" : "Low"}
            </button>
          ))}
        </fieldset>
        <button
          type="button"
          aria-pressed={saved.autoGas}
          onClick={() => actions.set({ autoGas: !saved.autoGas })}
        >
          Automatic gas on touch: {saved.autoGas ? "on" : "off"}
        </button>
        <button type="button" class="primary" onClick={actions.back}>
          Back
        </button>
      </Panel>
    );
  return (
    <Panel key="credits" title="Credits">
      <h2>Credits</h2>
      <Credits mapUrl={mapUrl} />
      <button type="button" class="primary" onClick={actions.back}>
        Back
      </button>
    </Panel>
  );
}
