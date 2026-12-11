export interface WebpInfo {
  readonly width: number;
  readonly height: number;
  readonly alpha: boolean;
}

const tag = (bytes: Uint8Array, at: number): string =>
  String.fromCharCode(bytes[at] ?? 0, bytes[at + 1] ?? 0, bytes[at + 2] ?? 0, bytes[at + 3] ?? 0);

const u24 = (bytes: Uint8Array, at: number): number =>
  (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8) | ((bytes[at + 2] ?? 0) << 16);

const u32 = (bytes: Uint8Array, at: number): number =>
  u24(bytes, at) + (bytes[at + 3] ?? 0) * 2 ** 24;

export const parseWebp = (bytes: Uint8Array): WebpInfo | null => {
  if (bytes.length < 30 || tag(bytes, 0) !== "RIFF" || tag(bytes, 8) !== "WEBP") return null;
  if (u32(bytes, 4) + 8 !== bytes.length) return null;
  const kind = tag(bytes, 12);
  if (kind === "VP8X") {
    return {
      width: u24(bytes, 24) + 1,
      height: u24(bytes, 27) + 1,
      alpha: ((bytes[20] ?? 0) & 0x10) !== 0,
    };
  }
  if (kind === "VP8L" && bytes[20] === 0x2f) {
    const bits = u32(bytes, 21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >>> 14) & 0x3fff) + 1,
      alpha: ((bits >>> 28) & 1) === 1,
    };
  }
  if (kind === "VP8 ") {
    return {
      width: ((bytes[26] ?? 0) | ((bytes[27] ?? 0) << 8)) & 0x3fff,
      height: ((bytes[28] ?? 0) | ((bytes[29] ?? 0) << 8)) & 0x3fff,
      alpha: false,
    };
  }
  return null;
};

const le24 = (value: number): number[] => [value & 255, (value >> 8) & 255, (value >> 16) & 255];

export const makeVp8x = (width: number, height: number, alpha: boolean): Uint8Array => {
  const payload = [alpha ? 0x10 : 0, 0, 0, 0, ...le24(width - 1), ...le24(height - 1)];
  const chunk = [...Array.from("VP8X", (c) => c.charCodeAt(0)), 10, 0, 0, 0, ...payload];
  const body = [...Array.from("WEBP", (c) => c.charCodeAt(0)), ...chunk, 0, 0, 0, 0, 0, 0];
  const size = body.length;
  return Uint8Array.from([
    ...Array.from("RIFF", (c) => c.charCodeAt(0)),
    size & 255,
    (size >> 8) & 255,
    (size >> 16) & 255,
    0,
    ...body,
  ]);
};
