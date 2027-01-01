import { messages } from "../i18n";

export const accountText = messages("messages/account", {
  label: "Player account",
  yourProfile: "Your player profile",
  devices: "Play across devices",
  signedIn: "Signed in as {name}",
  synced: "Your profile, favourites and last 12 games sync across devices.",
  recent: "Recently played",
  refresh: "Refresh",
  signOut: "Sign out",
  deleteWarning:
    "Delete your synced profile, favourites and recent games on every device? This can’t be undone. Verify with your passkey to continue. Remove the saved passkey separately in your password manager.",
  verifyDelete: "Verify and delete",
  cancel: "Cancel",
  deleteAccount: "Delete account",
  loadFailed: "Couldn’t load your account. You’re playing as a guest on this device.",
  retry: "Retry",
  create:
    "Create a passkey to copy your profile and favourites and sync your last 12 games. Use the same passkey on another device to sign in. Guest data stays on this device.",
  signIn: "Sign in with passkey",
  createPasskey: "Create passkey",
  keep: "Keep access to your passkey. There’s no password or email recovery.",
  privacy: "Privacy",
  unsupported: "Passkeys aren’t available in this browser. You can still play as a guest.",
  wait: "Please wait…",
  errors: {
    cancelled: "Cancelled. Your profile hasn’t changed.",
    wait: "Please wait a minute and try again.",
    cookies: "Allow cookies and sign in with your new passkey.",
    signOut: "Couldn’t sign out. Reconnect and try again.",
    verify: "Couldn’t verify your passkey. Check your connection and try again.",
    changed: "Your profile changed elsewhere. Refresh before editing.",
    sync: "Couldn’t sync. Check your connection and try again.",
  },
});
