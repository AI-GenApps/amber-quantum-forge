import type { Services } from "../services";
import type { AppEnv } from "./AppContext";

/** Reads the saves and the settings; resolves when the app can show its first real screen. */
export const createBoot =
  (services: Services): AppEnv["boot"] =>
  async () => {
    await services.start();
  };
