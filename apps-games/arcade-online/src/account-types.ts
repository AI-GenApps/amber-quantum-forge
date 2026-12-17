import type { ArcadeProfile, SocialProvider } from "@web-games/arcade-contract";
import type { StorageAdapter } from "@web-games/kit";
import type { ArcadeApi } from "./api";
import type { Auth } from "./auth";
import type { Signal } from "./signal";

export type { SocialProvider } from "@web-games/arcade-contract";

/** The sign-in email of one linked provider (Apple's relay address when the player hides theirs). */
export interface ProviderEmail {
  readonly provider: SocialProvider;
  readonly email: string;
}

/** A guest, or a profile saved with Apple or Google (the login it was first saved with). */
export type AccountKind = "guest" | "apple" | "google";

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
  /** The Apple and Google logins Firebase lists on the signed-in user. */
  currentProviders(): Promise<SocialProvider[]>;
  /** The emails of the linked logins. Read on the device only: they are never sent to us. */
  currentEmails(): Promise<ProviderEmail[]>;
}

export type AccountAction =
  | "link"
  | "addLogin"
  | "signIn"
  | "switch"
  | "signOut"
  | "delete"
  | "startFresh";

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
  /** The Apple and Google logins of this profile, the one it was first saved with first. */
  readonly providers: readonly SocialProvider[];
  /** Emails of those logins, kept on this device only; empty if none. */
  readonly emails: readonly ProviderEmail[];
  readonly errorCode: string | null;
  /**
   * True after sign out or deletion, until the player starts again (`startFresh`, or signs in):
   * the device keeps its progress but signs in nothing and uploads nothing. Persisted.
   */
  readonly paused: boolean;
}

export interface DeleteAccountOptions {
  /** Also erase the offline progress on this device. Default false: it is kept. */
  readonly wipeLocal?: boolean;
}

export interface AccountService {
  readonly state: Signal<AccountState>;
  /** Whether Apple and Google sign-in is available in this build. */
  readonly canSignIn: boolean;
  /** Reads the stored account kind; touches no network. */
  hydrate(): Promise<void>;
  /** The profile that was just loaded tells which account is in use. */
  noteProfile(profile: ArcadeProfile): void;
  /** Guest: save the profile by linking Apple or Google (same uid). */
  save(provider: SocialProvider): Promise<void>;
  /** Saved profile: also link the other login. A login of another profile ends in `taken`; no merge. */
  addLogin(provider: SocialProvider): Promise<void>;
  /** Fresh install: sign in to a saved profile. */
  signIn(provider: SocialProvider): Promise<void>;
  /** After a conflict: sign in with the credential that already has a profile. */
  switchToSaved(): Promise<void>;
  keepGuest(): void;
  signOut(): Promise<void>;
  /**
   * Deletes the online profile (server, Firebase user). The device stays signed out and uploads
   * nothing until the player calls `startFresh` or signs in.
   */
  deleteAccount(options?: DeleteAccountOptions): Promise<void>;
  /**
   * After sign out or deletion: the player's choice to turn the cloud save on again. Signs in a
   * new guest; this device's progress is then uploaded to it. Failure keeps the pause.
   */
  startFresh(): Promise<void>;
  dismissTaken(): void;
  dismissError(): void;
}

export interface AccountDeps {
  readonly gameId: string;
  /** False without a backend: `startFresh` then does nothing. Default true. */
  readonly configured?: boolean;
  readonly linker: AccountLinker | null;
  readonly auth: Auth;
  readonly api: Pick<ArcadeApi, "deleteAccount">;
  readonly storage: StorageAdapter;
  /** Loads the profile into the profile signal; null when that failed. */
  readonly loadProfile: () => Promise<ArcadeProfile | null>;
  /** Forgets the loaded profile, so the next online use signs in a fresh guest. */
  readonly resetProfile: () => void;
  /**
   * Called when the signed-in profile ends (sign out, deletion): the owner clears everything that
   * belongs to that profile (sync revision, queued daily results). Offline progress stays unless
   * `wipeLocal` is set.
   */
  readonly onLeave?: (options: { readonly wipeLocal: boolean }) => Promise<void> | void;
  /** Called when a new session belongs to another uid than the one before (sign in, switch, new guest). */
  readonly onUidChanged?: () => Promise<void> | void;
  /** Called after the player ended a pause on purpose (new guest or sign in): sync and queue may run. */
  readonly onResumed?: () => void;
}
