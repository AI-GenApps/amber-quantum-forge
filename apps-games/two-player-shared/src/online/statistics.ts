export const environment = import.meta.env.MODE;
export const available =
  import.meta.env.VITE_DUO_MOBILE !== "true" &&
  Boolean(import.meta.env.VITE_DUO_GAMES) &&
  (environment === "staging" || environment === "production");
