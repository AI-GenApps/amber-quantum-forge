import type { SocialProvider } from "./account-types";
import type { AccountKind } from "./wire";

/** Plain-language strings of the optional online screens. */
export const ONLINE_COPY = {
  unavailable:
    "Online features are not available in this version. The whole game works without them.",
  introTitle: "Play with an account",
  introBody:
    "Everything works without an account. Turn online features on to keep a copy of your progress in the cloud, share it between devices and take part in the daily leaderboards.",
  sendsTitle: "What is sent",
  sendsBody:
    "An anonymous account id, a display name you choose, your game progress (statistics, stars, unlocked items) and, for daily deals, the winning move list with your time. No email, name or contacts are sent to us. You can delete all of it at any time.",
  enable: "Turn on online features",
  restore: "Already have an account on another device?",
  restoreBody: "Sign in to bring your saved progress here.",
  working: "Working...",
  failed: "That did not work.",
  dismiss: "Dismiss",
  guest:
    "You are playing as a guest. Save your progress with Apple or Google so you can get it back on another device.",
  saveTitle: "Save your progress",
  signOut: "Sign out",
  signedOutNote: "Signing out keeps your games on this device.",
  displayName: "Display name",
  changeName: "Change",
  saveName: "Save name",
  cancel: "Cancel",
  syncTitle: "Cloud save",
  syncNow: "Sync now",
  neverSynced: "Not synced yet",
  conflictTitle: "Two unfinished games",
  conflictBody:
    "Your progress was combined. Only the games in progress and the settings differ between this device and your cloud copy. Which should win?",
  keepDevice: "Keep this device",
  keepCloud: "Keep the cloud copy",
  switchTitle: "That account already has progress",
  switchBody:
    "Switch to it to continue there. The progress on this device stays here and is merged the next time you sync.",
  keepGuest: "Stay a guest",
  switchTo: "Switch account",
  takenTitle: "That login belongs to another account",
  takenBody: "Nothing was changed or merged. Use a different login or sign out first.",
  ok: "OK",
  deleteButton: "Delete account",
  deleteTitle: "Delete your online account?",
  deleteBody:
    "This removes your cloud save, display name, leaderboard results and a guest sign-in from our servers. An Apple or Google login is kept for your other W3 Dev games. Your games on this device are kept unless you choose to erase them too.",
  deleteWipe: "Also erase my progress on this device",
  deleteNext: "Continue",
  deleteFinalTitle: "Delete for good?",
  deleteFinalBody: "This cannot be undone.",
  deleteConfirm: "Delete my account",
} as const;

export const providerName = (provider: SocialProvider): string =>
  provider === "apple" ? "Apple" : "Google";

/** "Google" or "Google and Apple": the saved logins, the one signed in with first. */
export const savedWithLabel = (
  kind: AccountKind | null,
  providers: readonly SocialProvider[],
): string | null => {
  if (kind === "other") return "Saved with another login";
  const [first, second] = providers;
  if (first === undefined) return null;
  return second === undefined
    ? `Saved with ${providerName(first)}`
    : `Saved with ${providerName(first)} and ${providerName(second)}`;
};

export const syncLabel = (
  phase: string,
  lastSyncedAt: number | null,
  error: string | null,
): string => {
  if (phase === "syncing") return "Syncing...";
  if (phase === "offline")
    return "Offline. Your progress is safe on this device and syncs when you are back online.";
  if (phase === "error")
    return `Could not sync (${error ?? "error"}). Your progress is safe on this device.`;
  if (phase === "conflict") return "Choose which unfinished games to keep.";
  return lastSyncedAt === null
    ? ONLINE_COPY.neverSynced
    : `Synced ${new Date(lastSyncedAt).toLocaleString()}`;
};
