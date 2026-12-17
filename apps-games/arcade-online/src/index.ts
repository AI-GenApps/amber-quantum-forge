/**
 * `@web-games/arcade-online`: the online client every arcade game shares. It is generic over the
 * game id and the game's save adapter, talks to `/api/games/arcade/:gameId/...` (see
 * `@web-games/arcade-contract`), and does nothing (never throws) when it is not configured.
 */
export const version = "0.1.0";
export const PACKAGE_NAME = "@web-games/arcade-online";

export { createAccount, errorLabel } from "./account";
export { CONFLICT_CODES, kindOf, orderProviders } from "./account-logins";
export type {
  AccountAction,
  AccountDeps,
  AccountKind,
  AccountLinker,
  AccountService,
  AccountState,
  DeleteAccountOptions,
  LinkOutcome,
  ProviderEmail,
  SignInOutcome,
  SocialProvider,
} from "./account-types";
export type { ArcadeApi } from "./api";
export { createArcadeApi } from "./api";
export type { Auth, AuthDeps, GuestIdentity } from "./auth";
export { CLOUD_OFF, createAuth, jwtSubject } from "./auth";
export type { FirebaseWebConfig, OnlineConfig } from "./config";
export { isOnlineConfigured, readOnlineConfig } from "./config";
export type {
  DailyDeps,
  DailyOutcome,
  DailyQueueEntry,
  DailyService,
  DailyState,
} from "./daily-queue";
export { BACKOFF_BASE_MS, BACKOFF_MAX_MS, backoffMs, createDailyQueue } from "./daily-queue";
export type { FirebaseIdentity } from "./firebase-identity";
export { createFakeGuest, createFirebaseIdentity } from "./firebase-identity";
export type { FetchLike, Http, HttpDeps } from "./http";
export { ApiError, createHttp } from "./http";
export type { OnlineKeys } from "./keys";
export { onlineKeys } from "./keys";
export type { LeaderboardResult, LeaderboardService } from "./leaderboard";
export { createLeaderboard } from "./leaderboard";
export type { ArcadeOnline, ArcadeOnlineDeps, ProfileState } from "./online";
export { createArcadeOnline } from "./online";
export type { Signal } from "./signal";
export { createSignal } from "./signal";
export { onlineStrings } from "./strings";
export type {
  SyncConflict,
  SyncDeps,
  SyncService,
  SyncState,
  SyncStatus,
} from "./sync";
export { createSync } from "./sync";
export type { MergeResult, SaveMerge, SyncAdapter, Written } from "./sync-merge";
export { defaultMerge, mergeOf, saveDigest } from "./sync-merge";
export { AccountSheet } from "./ui/AccountSheet";
export { useSignalValue } from "./ui/hooks";
export { LeaderboardView } from "./ui/LeaderboardView";
export { ProviderButtons } from "./ui/ProviderButtons";
export { SyncBadge } from "./ui/SyncBadge";
export { injectOnlineStyles, ONLINE_STYLE_ID, onlineCss } from "./ui/styles";
