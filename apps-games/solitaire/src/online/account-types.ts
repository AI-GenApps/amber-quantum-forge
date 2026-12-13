import type { StorageAdapter } from "@web-games/kit";
import type { ProviderEmail, SocialProvider } from "./account-logins";
import type { SolitaireApi } from "./net/api";
import type { Auth } from "./net/auth";
import type { Signal } from "./signal";
import type { AccountKind, WireProfile } from "./wire";

export type { ProviderEmail, SocialProvider } from "./account-logins";

export type LinkOutcome =
  | { readonly status: "linked" }
  | { readonly status: "cancelled" }
  /** The credential already belongs to another account; `switchToSaved` signs in with it. */
  | { readonly status: "conflict"; readonly switchToSaved: () => Promise<void> };

export type SignInOutcome = { readonly status: "signedIn" } | { readonly status: "cancelled" };

/** What the identity provider (Firebase and the native Apple and Google sheets) must offer. */
export interface AccountLinker {
  /**
   * Links Apple or Google to the current Firebase user (a guest, or a saved profile that adds its
   * other login), so the uid and everything on it stay.
   */
  link(provider: SocialProvider): Promise<LinkOutcome>;
  /** Signs in to a saved profile, replacing the current guest. */
  signIn(provider: SocialProvider): Promise<SignInOutcome>;
  signOut(): Promise<void>;
  /** The Apple and Google logins Firebase lists on the signed-in user (also the fallback while the server still says guest). */
  currentProviders(): Promise<SocialProvider[]>;
  /**
   * The emails of the linked Apple and Google logins, one per provider that has one. Read on the
   * device only: they are never sent to us.
   */
  currentEmails(): Promise<ProviderEmail[]>;
}

export type AccountAction =
  | "enable"
  | "link"
  | "addLogin"
  | "signIn"
  | "switch"
  | "signOut"
  | "delete";

export interface AccountState {
  /**
   * `conflict`: the credential has a saved profile; `switchToSaved` or `keepGuest` resolves it.
   * `taken`: the login to add belongs to another profile and cannot be added here.
   */
  readonly phase: "idle" | "working" | "conflict" | "taken" | "failed";
  readonly action: AccountAction | null;
  readonly provider: SocialProvider | null;
  /** Known after a profile loaded, or from the last one stored on this device; null before. */
  readonly kind: AccountKind | null;
  /** The display name last loaded or stored on this device, so offline Settings can show it. */
  readonly displayName: string | null;
  /** The Apple and Google logins of this profile, the one it was signed in with first; kept on this device. */
  readonly providers: readonly SocialProvider[];
  /** Emails of those logins, kept on this device only; empty if none. */
  readonly emails: readonly ProviderEmail[];
  readonly errorCode: string | null;
}

export interface AccountService {
  readonly state: Signal<AccountState>;
  /** Whether Apple and Google sign-in is available in this build. */
  readonly canSignIn: boolean;
  /** Reads the stored account kind; touches no network (Settings is an offline screen). */
  hydrate(): Promise<void>;
  /** The profile that was just loaded tells which account is in use. */
  noteProfile(profile: WireProfile): void;
  /** Turns online features on: signs in a Firebase guest and loads its profile. */
  enable(): Promise<void>;
  /** Guest: save the profile by linking Apple or Google. */
  save(provider: SocialProvider): Promise<void>;
  /** Saved profile: also link the other login. A login of another profile ends in `taken`; no merge. */
  addLogin(provider: SocialProvider): Promise<void>;
  /** Fresh install: sign in to a saved account. */
  signIn(provider: SocialProvider): Promise<void>;
  /** After a conflict: sign in with the credential that already has a profile. */
  switchToSaved(): Promise<void>;
  keepGuest(): void;
  signOut(): Promise<void>;
  /** Deletes the online account (server data, Firebase user) and forgets it on this device; offline progress stays. */
  deleteAccount(): Promise<void>;
  /** Closes the "already has its own account" message. */
  dismissTaken(): void;
  dismissError(): void;
}

export interface AccountDeps {
  readonly linker: AccountLinker | null;
  readonly auth: Auth;
  readonly api: SolitaireApi;
  readonly storage: StorageAdapter;
  /** Loads the profile into the profile signal; null when that failed. */
  readonly loadProfile: () => Promise<WireProfile | null>;
  /** Forgets the loaded profile, so the next online use signs in a fresh guest. */
  readonly resetProfile: () => void;
  /** The signed-in user changed (enabled, linked, signed in): sync and flush queued results. */
  readonly onSessionChanged: () => void;
  /** The device left the account (sign out or deletion): drop its sync state and queued results. */
  readonly onLeft: () => Promise<void>;
}
