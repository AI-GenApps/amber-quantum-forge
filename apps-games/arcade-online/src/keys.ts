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
    dailyQueue: `${base}.daily-queue`,
  } as const;
};

export type OnlineKeys = ReturnType<typeof onlineKeys>;
