/**
 * QA seed for the training rounds, read from the address (`?tseed=123`). It only exists in dev
 * and test builds, so a production round is always seeded from the clock.
 */
export const qaSeedFrom = (search: string): number | null => {
  const match = /[?&]tseed=(\d{1,9})(?:&|$)/.exec(search);
  return match === null ? null : Number(match[1]);
};

export const qaSeed = (): number | null =>
  import.meta.env.DEV && typeof location !== "undefined" ? qaSeedFrom(location.search) : null;
