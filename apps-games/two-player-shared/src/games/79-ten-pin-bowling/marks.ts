import { PIN_COUNT } from "@web-games/two-player-core/games/79-ten-pin-bowling";

const glyph = (pins: number): string => (pins === 0 ? "-" : String(pins));

/**
 * The marks of a frame's rolls as a scorecard prints them: "X" for a strike, "/" for a spare, "-"
 * for no pins. A rack reset (after a strike or a spare in the last frame) starts the count again.
 */
export const rollMarks = (rolls: readonly number[]): string[] => {
  let standing = PIN_COUNT;
  let fresh = true;
  return rolls.map((pins) => {
    if (pins >= standing) {
      const mark = fresh ? "X" : "/";
      standing = PIN_COUNT;
      fresh = true;
      return mark;
    }
    standing -= pins;
    fresh = false;
    return glyph(pins);
  });
};
