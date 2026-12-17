import type { PortalId } from "../types";

/**
 * Stand-ins for each portal's SDK script, served in place of the real URL. Every call is posted to
 * the embedding page as `{ portalLog: "..." }`, so a test reads the exact events the game sent, in order.
 * `window.__sdk` lets a test play the portal: pause, resume, mute.
 */
const PRELUDE = `
const send = (text) => parent.postMessage({ portalLog: text }, "*");
const handlers = {};
const emit = (name, value) => { for (const handler of handlers[name] || []) handler(value); };
const on = (name, handler) => { (handlers[name] ||= []).push(handler); };
window.__sdk = { emit };
`;

const PLAYGAMA = `${PRELUDE}
const store = {};
window.bridge = {
  EVENT_NAME: {},
  initialize: async () => { send("initialize"); },
  platform: {
    isAudioEnabled: true,
    sendMessage: (message, options) => send(options ? message + " " + JSON.stringify(options) : message),
    on: (name, handler) => on(name, handler),
    off: () => undefined,
  },
  game: { visibilityState: "visible", on: (name, handler) => on(name, handler), off: () => undefined },
  storage: {
    get: async (key) => { send("storage.get"); return store[key] ?? null; },
    set: async (key, value) => { send("storage.set"); store[key] = value; },
  },
};
`;

const CRAZYGAMES = `${PRELUDE}
const data = {};
const sdk = {
  environment: "uninitialized",
  init: async () => { send("init"); sdk.environment = "crazygames"; },
  game: {
    settings: { muteAudio: false },
    loadingStart: () => send("loadingStart"),
    loadingStop: () => send("loadingStop"),
    gameplayStart: () => send("gameplayStart"),
    gameplayStop: () => send("gameplayStop"),
    addSettingsChangeListener: (handler) => on("settings", handler),
    removeSettingsChangeListener: () => undefined,
  },
  data: {
    getItem: (key) => { send("data.getItem"); return data[key] ?? null; },
    setItem: (key, value) => { send("data.setItem"); data[key] = value; },
  },
};
window.CrazyGames = { SDK: sdk };
`;

const YOUTUBE = `${PRELUDE}
let saved = "";
window.ytgame = {
  IN_PLAYABLES_ENV: true,
  game: {
    firstFrameReady: () => send("firstFrameReady"),
    gameReady: () => send("gameReady"),
    loadData: async () => { send("loadData"); return saved; },
    saveData: async (text) => { send("saveData"); saved = text; },
  },
  system: {
    isAudioEnabled: () => true,
    onAudioEnabledChange: (handler) => { on("audio", handler); return () => undefined; },
    onPause: (handler) => { on("pause", handler); return () => undefined; },
    onResume: (handler) => { on("resume", handler); return () => undefined; },
  },
};
`;

export const mockSdk = (portal: PortalId): string | null => {
  switch (portal) {
    case "playgama":
      return PLAYGAMA;
    case "crazygames":
      return CRAZYGAMES;
    case "youtube":
      return YOUTUBE;
    case "itch":
      return null;
  }
};
