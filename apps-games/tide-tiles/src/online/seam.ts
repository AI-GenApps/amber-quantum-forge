/**
 * The seam for online play (milestone G4): sign-in, cloud save, the daily leaderboard and account
 * deletion. G4 turns `enabled` on only when the online config is present, which adds an Account entry
 * to Settings. Until then the app is fully offline and the entry stays out of the interface.
 */
export interface AccountEntry {
  readonly enabled: boolean;
}

export const accountEntry: AccountEntry = { enabled: false };
