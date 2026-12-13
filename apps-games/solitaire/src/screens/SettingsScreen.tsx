import { Button, Modal, Screen, Toggle } from "@web-games/kit";
import { HINT_LEVELS, type HintLevel, type SaveSettings } from "@web-games/solitaire-core";
import { useState } from "preact/hooks";
import { useEnv } from "../app/AppContext";
import { ScreenHeader } from "../components/ScreenHeader";
import { Segmented } from "../components/Segmented";
import { useDevicePrefs } from "../state/device";
import { useProfile } from "../state/profile";

type BooleanKey = {
  [K in keyof SaveSettings]: SaveSettings[K] extends boolean ? K : never;
}[keyof SaveSettings];

const HINT_LABELS: Readonly<Record<HintLevel, string>> = {
  off: "Off",
  nudge: "Nudge",
  full: "Full",
};

export function SettingsScreen() {
  const env = useEnv();
  const profile = useProfile(env.profile);
  const s = profile.settings;
  const { muted } = useDevicePrefs(env.device);
  const [reset, setReset] = useState(false);
  const set = (patch: Partial<SaveSettings>): void => {
    env.profile.update((save) => ({ ...save, settings: { ...save.settings, ...patch } }));
  };
  const toggle = (label: string, key: BooleanKey) => (
    <Toggle label={label} checked={s[key]} onChange={(checked) => set({ [key]: checked })} />
  );
  return (
    <Screen name="settings" class="page">
      <ScreenHeader title="Settings" />
      <div class="page-body">
        <section class="panel" aria-label="Sound and touch">
          <h2>Sound and touch</h2>
          <Toggle
            label="Mute all sound"
            checked={muted}
            onChange={(checked) => env.device.update({ muted: checked })}
          />
          {muted ? (
            <p class="muted">
              Sound is muted on this device. Your effects and music choices below come back when you
              unmute.
            </p>
          ) : null}
          {toggle("Sound effects", "sound")}
          {toggle("Music", "music")}
          {toggle("Haptics", "haptics")}
        </section>
        <section class="panel" aria-label="Play">
          <h2>Play</h2>
          {toggle("Auto-move safe cards to the foundations", "autoMove")}
          {toggle("Auto-complete when the deal is solved", "autoComplete")}
          {toggle("Show timer", "showTimer")}
          {toggle("Show score", "showScore")}
          <p class="muted">Hints</p>
          <Segmented
            label="Hint level"
            value={s.hintLevel}
            onChange={(hintLevel) => set({ hintLevel })}
            options={HINT_LEVELS.map((id) => ({ id, label: HINT_LABELS[id] }))}
          />
          <p class="muted">Klondike draw</p>
          <Segmented
            label="Klondike draw default"
            value={s.klondikeDraw}
            onChange={(klondikeDraw) => set({ klondikeDraw })}
            options={[
              { id: 1, label: "Draw 1" },
              { id: 3, label: "Draw 3" },
            ]}
          />
          <p class="muted">Spider suits</p>
          <Segmented
            label="Spider suits default"
            value={s.spiderSuits}
            onChange={(spiderSuits) => set({ spiderSuits })}
            options={[
              { id: 1, label: "1 suit" },
              { id: 2, label: "2 suits" },
              { id: 4, label: "4 suits" },
            ]}
          />
        </section>
        <section class="panel" aria-label="Accessibility and layout">
          <h2>Accessibility and layout</h2>
          {toggle("Left-handed layout", "leftHanded")}
          {toggle("Large card indices", "largeIndex")}
          <Toggle
            label="Four-colour deck"
            checked={s.cardFace === "four-colour"}
            onChange={(checked) => set({ cardFace: checked ? "four-colour" : "parchment" })}
          />
          {toggle("High contrast", "highContrast")}
          {toggle("Reduce motion", "reducedMotion")}
        </section>
        {env.online.configured ? (
          <section class="panel" aria-label="Online">
            <h2>Online</h2>
            <p class="muted">
              Optional: cloud save, daily leaderboards and an account. The game works fully without
              it.
            </p>
            <Button variant="secondary" fullWidth onClick={() => env.router.push("account")}>
              Online account and cloud save
            </Button>
          </section>
        ) : null}
        <section class="panel" aria-label="About">
          <h2>About</h2>
          <div class="stack">
            <Button variant="secondary" fullWidth onClick={() => env.router.push("howto")}>
              How to play
            </Button>
            <Button variant="secondary" fullWidth onClick={() => env.router.push("credits")}>
              Credits
            </Button>
            <Button variant="secondary" fullWidth onClick={() => env.router.push("onboarding")}>
              Replay the introduction
            </Button>
            <Button variant="danger" fullWidth onClick={() => setReset(true)}>
              Erase all progress
            </Button>
          </div>
        </section>
      </div>
      <Modal open={reset} onClose={() => setReset(false)} title="Erase all progress?">
        <p>
          Statistics, stars, daily streaks, unlocked items and saved games on this device are
          removed.
          {env.online.enabled() ? " Your cloud copy is replaced too the next time you sync." : ""}
        </p>
        <div class="menu-actions">
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              setReset(false);
              void env.profile.reset().then(() => env.online.sync.sync("erase"));
            }}
          >
            Erase everything
          </Button>
          <Button variant="ghost" fullWidth onClick={() => setReset(false)}>
            Cancel
          </Button>
        </div>
      </Modal>
    </Screen>
  );
}
