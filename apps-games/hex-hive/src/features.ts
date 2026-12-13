/**
 * Seam for G4 (online): the Account entry in settings stays hidden until the online client is wired.
 * Flip it (or derive it from `isOnlineConfigured()`) in G4; nothing else in the offline client changes.
 */
export const ACCOUNT_ENTRY_ENABLED = false;
