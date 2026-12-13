/**
 * Compact move strings. A core maps each move to a non-negative integer; the integers are written
 * with a variable-length code: one URL-safe character per 5 bits, the sixth bit says "more follows".
 * Values below 32 (every swipe or column drop) cost exactly one character.
 */
export const MAX_ENCODED_LENGTH = 20_000;

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export const encodeInts = (values: readonly number[]): string => {
  let out = "";
  for (const value of values) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`move codes are non-negative integers, got ${value}`);
    }
    let rest = value;
    for (;;) {
      const chunk = rest % 32;
      rest = Math.floor(rest / 32);
      out += ALPHABET[rest > 0 ? chunk + 32 : chunk];
      if (rest === 0) break;
    }
  }
  return out;
};

/** The integers of an encoded string, or null when it has a foreign character, is cut short or too long. */
export const decodeInts = (encoded: string): number[] | null => {
  if (typeof encoded !== "string" || encoded.length > MAX_ENCODED_LENGTH) return null;
  const values: number[] = [];
  let value = 0;
  let scale = 1;
  let open = false;
  for (const char of encoded) {
    const code = ALPHABET.indexOf(char);
    if (code < 0) return null;
    // A closing chunk of 0 after a continuation is a longer spelling of a shorter number.
    if (open && code === 0) return null;
    value += (code % 32) * scale;
    if (!Number.isSafeInteger(value)) return null;
    if (code >= 32) {
      scale *= 32;
      open = true;
    } else {
      values.push(value);
      value = 0;
      scale = 1;
      open = false;
    }
  }
  return open ? null : values;
};
