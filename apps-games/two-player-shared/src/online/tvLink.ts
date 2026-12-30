import { publicOrigin } from "./origin";

export function tvLink(text: string) {
  const prefix = publicOrigin() + "/join#tv=";
  const value = text.trim();
  return value.startsWith(prefix) && /^[2-9A-HJKMNP-Z]{6}$/.test(value.slice(prefix.length))
    ? value.slice(prefix.length)
    : null;
}
