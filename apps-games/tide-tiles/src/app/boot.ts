import type { ArcadeOnline } from "@web-games/arcade-online";
import { startOnline } from "../online/online";
import type { Services } from "../services";
import type { AppEnv } from "./AppContext";

/** Reads the saves and the settings; resolves when the app can show its first real screen. */
export const createBoot =
  (services: Services, online: ArcadeOnline): AppEnv["boot"] =>
  async () => {
    await services.start();
    // After the local state is loaded, and never awaited: play does not wait for the network.
    startOnline(online);
  };
