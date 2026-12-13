import { AccountSheet, type ArcadeOnline, SyncBadge } from "@web-games/arcade-online";
import { Button } from "@web-games/kit";
import { useState } from "preact/hooks";
import { t } from "../strings";

/** The settings card for the account: sign-in, cloud save state, sign out and account deletion. */
export function AccountEntry({ online }: { readonly online: ArcadeOnline }) {
  const [open, setOpen] = useState(false);
  return (
    <div class="ef-account" data-account-entry="true">
      <p class="ef-note">{t("account.intro")}</p>
      <SyncBadge online={online} />
      <Button variant="secondary" fullWidth onClick={() => setOpen(true)}>
        {t("account.open")}
      </Button>
      <AccountSheet online={online} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
