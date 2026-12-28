export const environment = import.meta.env.MODE;
export const available =
  Boolean(import.meta.env.VITE_DUO_GAMES) &&
  (environment === "staging" || environment === "production") &&
  import.meta.env.VITE_DUO_ANALYTICS === environment;
const key = "duo.multiplayer.stats.v1." + environment;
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
