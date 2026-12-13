import { AccountSheet, SyncBadge } from "@web-games/arcade-online";
import { Button, Card } from "@web-games/kit";
import { useState } from "preact/hooks";
import { useApp } from "../app/env";
import { t } from "../strings";

/**
 * The settings entry for sign-in, cloud save and account deletion. Nothing is rendered without
 * online configuration, so a build with no `VITE_*` values shows no online UI at all.
 */
export function AccountCard() {
  const { online, feedback } = useApp();
  const [open, setOpen] = useState(false);
  if (!online.configured) return null;
  return (
    <Card title={t("settings.account")}>
      <div data-testid="account-entry">
        <p class="df-body">{t("settings.accountMeta")}</p>
        <div class="df-actions">
          <SyncBadge online={online} />
          <Button
            variant="secondary"
            onClick={() => {
              feedback.emit("button");
              setOpen(true);
            }}
          >
            {t("online.accountOpen")}
          </Button>
        </div>
      </div>
      <AccountSheet online={online} open={open} onClose={() => setOpen(false)} />
    </Card>
  );
}
