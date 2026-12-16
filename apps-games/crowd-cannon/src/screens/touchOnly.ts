/** A phone or tablet with no mouse and no keyboard to speak of: the controls list hides its key rows there. */
export const isTouchOnly = (
  matchMedia: ((query: string) => { matches: boolean }) | undefined = globalThis.matchMedia?.bind(
    globalThis,
  ),
): boolean => {
  if (!matchMedia) return false;
  try {
    return matchMedia("(hover: none) and (pointer: coarse)").matches;
  } catch {
    return false;
  }
};
