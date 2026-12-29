export function encodeCheckpoint(_key: string, value: unknown) {
  if (value instanceof Uint16Array) return { $uint16: Array.from(value) };
  if (value instanceof Uint8Array) return { $bytes: Array.from(value) };
  if (Object.is(value, -0)) return { $negativeZero: true };
  return value;
}
export function decodeCheckpoint(_key: string, value: unknown) {
  if (value && typeof value === "object") {
    if ("$uint16" in value && Array.isArray(value.$uint16)) return Uint16Array.from(value.$uint16);
    if ("$bytes" in value && Array.isArray(value.$bytes)) return Uint8Array.from(value.$bytes);
    if ("$negativeZero" in value && value.$negativeZero === true) return -0;
  }
  return value;
}
