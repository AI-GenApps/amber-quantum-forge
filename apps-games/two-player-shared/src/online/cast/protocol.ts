import { tvCode } from "@repo/duo-protocol/tv";

export const namespace = "urn:x-cast:app.w3dev.thumbfoolery.tv";
export function request(value: unknown) {
  if (
    !value ||
    typeof value !== "object" ||
    Object.keys(value).length !== 1 ||
    !("request" in value)
  )
    return;
  if (
    typeof value.request === "string" &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value.request)
  )
    return value.request;
}

export function response(raw: string, id: string, now: number) {
  if (raw.length > 200) return;
  try {
    const value = JSON.parse(raw);
    if (request(value) === id) return null;
    if (
      value?.request === id &&
      Object.keys(value).length === 3 &&
      Number.isSafeInteger(value.until) &&
      value.until > now &&
      value.until <= now + 180000 &&
      tvCode.safeParse(value.code).success
    )
      return String(value.code);
  } catch {
    return;
  }
}
