import { lazy as later } from "preact/compat";
import { ready } from ".";

/** `lazy` that also waits for the translations of the code it loads. Use it for every screen. */
export const lazy: typeof later = (load) =>
  later(() =>
    load().then(async (module) => {
      await ready();
      return module;
    }),
  );
