import { t } from "../../strings";
import { orderProviders, type SocialProvider } from "../account";
import type { AccountKind } from "../wire";

/** "Google" or "Google and Apple": the saved logins, the one signed in with first. */
export const savedWithLabel = (
  kind: AccountKind | null,
  providers: readonly SocialProvider[] = [],
): string | null => {
  if (kind === "other") return t("account.savedOther");
  const linked = orderProviders(
    kind === "apple" || kind === "google" ? [...providers, kind] : providers,
    kind,
  );
  const name = (provider: SocialProvider) =>
    t(provider === "apple" ? "account.provider.apple" : "account.provider.google");
  const [first, second] = linked;
  if (first === undefined) return null;
  return second === undefined
    ? t("account.savedWith", { provider: name(first) })
    : t("account.savedWithBoth", { first: name(first), second: name(second) });
};
