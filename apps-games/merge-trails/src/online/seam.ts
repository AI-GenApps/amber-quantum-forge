/**
 * The seam for G4 (sign-in, cloud save, daily leaderboard, account deletion). The "Account" row in
 * Settings and the leaderboard on the daily screen render only when this is true, and G4 turns it
 * on when the online configuration is present. Offline play never depends on it.
 */
export const ACCOUNT_ENTRY_ENABLED = false;
