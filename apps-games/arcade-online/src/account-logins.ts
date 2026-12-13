import type { SocialProvider } from "@web-games/arcade-contract";
import type { AccountKind, ProviderEmail } from "./account-types";

/** Firebase refuses to link a credential that already belongs to another account. */
export const CONFLICT_CODES: ReadonlySet<string> = new Set([
  "auth/credential-already-in-use",
  "auth/email-already-in-use",
  "auth/account-exists-with-different-credential",
]);

export const PROVIDERS: readonly SocialProvider[] = ["apple", "google"];

/** The signed-in provider first, so "Saved with Google and Apple" names where the player came in. */
export const orderProviders = (
  providers: readonly SocialProvider[],
  kind: AccountKind | null,
): SocialProvider[] => {
  const unique = PROVIDERS.filter((provider) => providers.includes(provider));
  return [...unique].sort((a, b) => Number(b === kind) - Number(a === kind));
};

/** Reads a stored JSON list leniently: anything unexpected is dropped, never thrown. */
export const parseList = <T>(raw: string | null, pick: (entry: unknown) => T | null): T[] => {
  try {
    const parsed: unknown = raw === null ? [] : JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.flatMap((entry) => pick(entry) ?? []) : [];
  } catch {
    return [];
  }
};

export const asProvider = (value: unknown): SocialProvider | null =>
  PROVIDERS.find((provider) => provider === value) ?? null;

export const asProviderEmail = (entry: unknown): ProviderEmail | null => {
  const { provider, email } = (entry ?? {}) as { provider?: unknown; email?: unknown };
  const known = asProvider(provider);
  return known !== null && typeof email === "string" && email !== ""
    ? { provider: known, email }
    : null;
};

/** The account kind the server profile implies: no logins is a guest. */
export const kindOf = (providers: readonly SocialProvider[]): AccountKind => {
  const [first] = providers;
  return first ?? "guest";
};

/** The logins kept on the device for a stored account kind; a guest has none. */
export const storedLogins = (
  kind: AccountKind,
  providers: string | null | undefined,
  emails: string | null | undefined,
): { providers: SocialProvider[]; emails: ProviderEmail[] } => {
  if (kind === "guest") return { providers: [], emails: [] };
  const known = parseList(providers ?? null, asProvider);
  return {
    providers: orderProviders([...known, kind], kind),
    emails: parseList(emails ?? null, asProviderEmail),
  };
};
