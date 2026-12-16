import { AccountSheet, SyncBadge, useSignalValue } from "@web-games/arcade-online";
import { Button, Card, Modal, Screen, Toggle } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { useSettings } from "../app/hooks";
import { ScreenHeader } from "../components/ScreenHeader";
import { accountNote } from "../copy/text";
import { type SettingKey, setSetting } from "../save/actions";
import { useGo } from "./nav";

const ROWS: readonly (readonly [SettingKey, string])[] = [
  ["sound", "Sound effects"],
  ["music", "Music"],
  ["haptics", "Haptics (vibration)"],
  ["reducedMotion", "Reduced motion"],
  ["highContrast", "High contrast"],
  ["leftHanded", "Left-handed HUD"],
];

export function SettingsScreen() {
  const { services, router, feedback, online } = useApp();
  const settings = useSettings();
  const go = useGo();
  const [confirm, setConfirm] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const account = useSignalValue(online.account.state);
  return (
    <Screen name="settings" class="cc-page">
      <ScreenHeader title="Settings" wallet={false} />
      <div class="cc-panel">
        {ROWS.map(([key, label]) => (
          <Toggle
            key={key}
            label={label}
            checked={settings[key]}
            onChange={(value) => {
              feedback.emit("button");
              services.update((p) => setSetting(p, key, value));
            }}
          />
        ))}
      </div>
      <div class="cc-stack">
        <Button variant="secondary" fullWidth onClick={() => go.to("howto")}>
          How to play
        </Button>
        <Button variant="secondary" fullWidth onClick={() => go.to("credits")}>
          Credits
        </Button>
        <Button variant="danger" fullWidth onClick={() => setConfirm(true)}>
          Reset progress
        </Button>
      </div>
      {online.configured ? (
        <Card title="Account">
          <p class="cc-muted" data-testid="account-note">
            {accountNote(account.kind, online.account.canSignIn)}
          </p>
          <div class="cc-stack">
            <SyncBadge online={online} />
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                feedback.emit("button");
                setAccountOpen(true);
              }}
            >
              Account
            </Button>
          </div>
          <AccountSheet online={online} open={accountOpen} onClose={() => setAccountOpen(false)} />
        </Card>
      ) : null}
      <Modal open={confirm} title="Reset all progress?" onClose={() => setConfirm(false)}>
        <p>Stars, coins, upgrades, champions and buildings on this device will be erased.</p>
        {online.configured ? (
          <p class="cc-muted">
            A cloud save is kept until you delete your account, so signing in again restores it.
          </p>
        ) : null}
        <div class="cc-stack">
          <Button
            variant="danger"
            fullWidth
            onClick={() => {
              setConfirm(false);
              void services.reset().then(() => router.reset("onboarding"));
            }}
          >
            Erase everything
          </Button>
          <Button variant="secondary" fullWidth onClick={() => setConfirm(false)}>
            Keep playing
          </Button>
        </div>
      </Modal>
    </Screen>
  );
}
