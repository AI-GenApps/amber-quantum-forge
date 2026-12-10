const channel = (hex: string, offset: number): number => {
  const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

export const luminance = (hex: string): number =>
  0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

export const contrastRatio = (a: string, b: string): number => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const toHex = (value: number): string =>
  Math.round(Math.min(255, Math.max(0, value)))
    .toString(16)
    .padStart(2, "0");

export const blend = (top: string, bottom: string, alpha: number): string => {
  const mix = (offset: number): number =>
    Number.parseInt(top.slice(offset, offset + 2), 16) * alpha +
    Number.parseInt(bottom.slice(offset, offset + 2), 16) * (1 - alpha);
  return `#${toHex(mix(1))}${toHex(mix(3))}${toHex(mix(5))}`.toUpperCase();
};
