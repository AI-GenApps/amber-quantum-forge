import { AccountSheet, SyncBadge } from "@web-games/arcade-online";
import { Button, Card, Modal, Screen, Toggle } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useProfile, useSettings } from "../app/hooks";
import { GAME_TITLE } from "../brand";
import { ScreenHeader } from "../components/ScreenHeader";

export function SettingsScreen() {
  const { services, router, feedback, online } = useApp();
  const settings = useSettings();
  const profile = useProfile();
  const [confirm, setConfirm] = useState(false);
  const [account, setAccount] = useState(false);
  const tap = () => feedback.emit({ type: "button" });
  return (
    <Screen name="settings" class="mt-screen">
      <ScreenHeader title="Settings" />
      <Card title="Sound and touch">
        <Toggle
          label="Sound effects"
          checked={settings.sound}
          onChange={(sound) => void services.settings.set({ sound })}
        />
        <Toggle
          label="Haptics"
          checked={settings.haptics}
          onChange={(haptics) => void services.settings.set({ haptics })}
        />
      </Card>
      <Card title="Display">
        <Toggle
          label="Reduce motion"
          checked={settings.reducedMotion}
          onChange={(reducedMotion) => void services.settings.set({ reducedMotion })}
        />
        <Toggle
          label="High contrast"
          checked={settings.highContrast}
          onChange={(highContrast) => void services.settings.set({ highContrast })}
        />
        <Toggle
          label="Colour-blind friendly tiles"
          checked={profile.colourBlind}
          onChange={(colourBlind) => services.update((current) => ({ ...current, colourBlind }))}
        />
      </Card>
      {online.configured ? (
        <Card title="Account">
          <p class="mt-muted">Sign in to keep your progress on every device.</p>
          <div class="mt-stack">
            <SyncBadge online={online} />
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                tap();
                setAccount(true);
              }}
            >
              Account
            </Button>
          </div>
          <AccountSheet online={online} open={account} onClose={() => setAccount(false)} />
        </Card>
      ) : null}
      <Card title="About">
        <div class="mt-stack">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              tap();
              router.push("howto");
            }}
          >
            How to play
          </Button>
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              tap();
              router.push("credits");
            }}
          >
            Credits
          </Button>
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              tap();
              setConfirm(true);
            }}
          >
            Reset progress
          </Button>
        </div>
      </Card>
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Reset all progress?">
        <p>
          Every star, score and the run in progress on this device will be erased from {GAME_TITLE}.
          This cannot be undone.
        </p>
        <div class="mt-stack">
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              setConfirm(false);
              void online.sync.resetLocal(() => services.reset()).then(() => router.reset("home"));
            }}
          >
            Erase everything
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setConfirm(false)}>
            Keep my progress
          </Button>
        </div>
      </Modal>
    </Screen>
  );
}
