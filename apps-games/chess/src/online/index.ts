import type { StorageAdapter } from "@web-games/kit";
import { readOnlineConfig } from "./config";
import type { SocketPort } from "./net/connection";
import { createOnline, type OnlineServices } from "./service";

export { type OnlineConfig, readOnlineConfig } from "./config";
export { createOnline, type OnlineDeps, type OnlineServices } from "./service";

const randomId = (): string => {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return `m-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
};

/** The real wiring: browser `fetch` and `WebSocket`, `VITE_*` config. Touches no network until used. */
export const createDefaultOnline = (
  storage: StorageAdapter,
  now: () => number,
  env: Readonly<Record<string, string | boolean | undefined>> = import.meta.env,
): OnlineServices => {
  const origin = globalThis.location?.protocol.startsWith("http")
    ? globalThis.location.origin
    : null;
  return createOnline({
    config: readOnlineConfig(env),
    storage,
    fetch: (input, init) => globalThis.fetch(input, init),
    socket: (url, protocols) => new WebSocket(url, protocols) as SocketPort,
    now,
    newId: randomId,
    inviteOrigin: origin,
  });
};
