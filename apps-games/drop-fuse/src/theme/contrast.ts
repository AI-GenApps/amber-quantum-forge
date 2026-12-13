const channel = (value: number): number => {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

/** Parses `#rrggbb` into 0..255 channels; anything else is treated as black. */
export const parseHex = (hex: string): readonly [number, number, number] => {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return [0, 0, 0];
  const n = Number.parseInt(match[1] as string, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const luminance = (hex: string): number => {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};

/** WCAG contrast ratio between two `#rrggbb` colours (1 to 21). */
export const contrastRatio = (a: string, b: string): number => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

const DARK_LABEL = "#1A0B33";
const LIGHT_LABEL = "#FFFFFF";

/** The label colour (near-black or white) with the higher contrast on `background`. */
export const labelColor = (background: string): string =>
  contrastRatio(background, DARK_LABEL) >= contrastRatio(background, LIGHT_LABEL)
    ? DARK_LABEL
    : LIGHT_LABEL;
