import { AccountPanel } from "../../online/screens/AccountPanel";
import { t } from "../../strings";
import { useAccountKind } from "./useAccountKind";

export function ProfileSection() {
  useAccountKind();
  return (
    <section class="ch-group" aria-label={t("account.group")}>
      <AccountPanel variant="settings" />
    </section>
  );
}
