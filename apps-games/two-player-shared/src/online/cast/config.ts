export const castId =
  import.meta.env.MODE === "staging"
    ? import.meta.env.VITE_DUO_CAST_STAGING
    : import.meta.env.MODE === "production"
      ? import.meta.env.VITE_DUO_CAST_PRODUCTION
      : "";
