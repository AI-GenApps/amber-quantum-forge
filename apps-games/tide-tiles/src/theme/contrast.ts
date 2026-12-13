const channel = (hex: string, offset: number): number => {
  const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

export const luminance = (hex: string): number =>
  0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

/** WCAG contrast ratio of two `#RRGGBB` colours (1 to 21). */
export const contrastRatio = (a: string, b: string): number => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const toHex = (value: number): string =>
  Math.round(Math.min(255, Math.max(0, value)))
    .toString(16)
    .padStart(2, "0");

/** Mixes `from` towards `to` by `amount` (0 to 1). */
export const mix = (from: string, to: string, amount: number): string => {
  const part = (offset: number): number =>
    Number.parseInt(from.slice(offset, offset + 2), 16) * (1 - amount) +
    Number.parseInt(to.slice(offset, offset + 2), 16) * amount;
  return `#${toHex(part(1))}${toHex(part(3))}${toHex(part(5))}`.toUpperCase();
};
