import type { AccountKind } from "./wire";

export type SocialProvider = "apple" | "google";

/** The sign-in email of one linked provider (Apple's relay address when the player hides theirs). */
export interface ProviderEmail {
  readonly provider: SocialProvider;
  readonly email: string;
}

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

/** The logins kept on the device for a stored account kind; a guest has none. */
export const storedLogins = (
  kind: AccountKind,
  providers: string | null | undefined,
  emails: string | null | undefined,
  legacyEmail: string | null | undefined,
): { providers: SocialProvider[]; emails: ProviderEmail[] } => {
  if (kind === "guest") return { providers: [], emails: [] };
  const social = kind === "apple" || kind === "google" ? kind : null;
  const known = parseList(providers ?? null, asProvider);
  let stash = parseList(emails ?? null, asProviderEmail);
  // A device that stored the single email before two logins existed.
  if (stash.length === 0 && social !== null && legacyEmail) {
    stash = [{ provider: social, email: legacyEmail }];
  }
  return {
    providers: orderProviders(social === null ? known : [...known, social], kind),
    emails: stash,
  };
};
