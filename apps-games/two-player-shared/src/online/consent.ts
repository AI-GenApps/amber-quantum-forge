export const environment = import.meta.env.MODE;
export const available =
  import.meta.env.VITE_DUO_MOBILE !== "true" &&
  Boolean(import.meta.env.VITE_DUO_GAMES) &&
  (environment === "staging" || environment === "production");
const key = "duo.multiplayer.stats.v2." + environment;
let revoked = false;
export function permitted() {
  try {
    return available && !revoked && localStorage.getItem(key) === "allow";
  } catch {
    return false;
  }
}
export function choose(allow: boolean) {
  try {
    revoked = true;
    if (allow) {
      localStorage.setItem(key, "allow");
      revoked = false;
    } else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
