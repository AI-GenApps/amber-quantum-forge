/** Storage keys of one game's online state; everything is namespaced by the game id. */
export const onlineKeys = (gameId: string) => {
  const base = `arcade.${gameId}.online`;
  return {
    session: `${base}.session`,
    fakeUid: `${base}.fake-uid`,
    accountKind: `${base}.account-kind`,
    accountProviders: `${base}.account-providers`,
    accountEmails: `${base}.account-emails`,
    syncMeta: `${base}.sync-meta`,
    /** Set while the player asked to erase the cloud save too: the next sync uploads the local save as it is. */
    syncForce: `${base}.sync-force`,
    /** Set after sign out or deletion: no automatic sign in or upload until the player starts again. */
    paused: `${base}.paused`,
    dailyQueue: `${base}.daily-queue`,
  } as const;
};

export type OnlineKeys = ReturnType<typeof onlineKeys>;
