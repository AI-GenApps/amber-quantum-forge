import { AccountSheet, SyncBadge } from "@web-games/arcade-online";
import { useEffect, useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { t } from "../strings";

/**
 * The Account row of Settings with the cloud-save chip and the account sheet (Apple/Google
 * sign-in, sign out, delete account). The caller only renders it when online play is configured.
 */
export function AccountEntry() {
  const { online, router, feedback } = useApp();
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // Android back closes the sheet first, and focus returns to the row afterwards.
  useEffect(() => {
    if (!open) return undefined;
    feedback.emit("sheet");
    return router.pushBackInterceptor(() => {
      setOpen(false);
      return true;
    });
  }, [open, router, feedback]);
  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <>
      <button
        type="button"
        class="tt-row"
        data-account-entry
        ref={opener}
        onClick={() => setOpen(true)}
      >
        {t("screen.settings.accountRow")}
      </button>
      <div class="tt-account-sync">
        <SyncBadge online={online} />
      </div>
      <p class="tt-muted tt-hint">{t("screen.settings.accountHint")}</p>
      <AccountSheet online={online} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
