import type { StorageAdapter } from "@web-games/kit";
import { readOnlineConfig } from "../../src/online/config";
import { createOnline, type OnlineServices } from "../../src/online/service";

/** Online services of a build without a backend: any use of the network would throw. */
export const unconfiguredOnline = (storage: StorageAdapter, now: () => number): OnlineServices =>
  createOnline({
    config: readOnlineConfig({}),
    storage,
    fetch: () => Promise.reject(new Error("offline test: no network")),
    socket: () => {
      throw new Error("offline test: no sockets");
    },
    now,
    newId: () => "test-id-000000",
  });
