import type { SavedEvent } from "@repo/duo-protocol/party";
import type { SavedRoom } from "../savedRoom";

type Limited = Extract<SavedEvent, { type: "readLimited" }>;
type State = "loading" | "ready" | "retry" | "limited";
const cooldown = new WeakMap<SavedRoom, number>();

export function cacheReads<T extends object>() {
  const rooms = new WeakMap<SavedRoom, { version: string; values: Map<string, T> }>();
  return (
    room: SavedRoom,
    version: string,
    key: string,
    load: (accept: (response: T | Limited) => void) => void,
    receive: (response: T) => void,
    status: (state: State) => void,
  ) => {
    let cache = rooms.get(room);
    if (!cache || cache.version !== version) {
      cache = { version, values: new Map() };
      rooms.set(room, cache);
    }
    const { values } = cache;
    const hit = values.get(key);
    if (hit) {
      receive(hit);
      status("ready");
      return;
    }
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const delay = (cooldown.get(room) ?? 0) - Date.now();
      status(delay > 0 ? "limited" : "loading");
      timer = setTimeout(read, Math.max(250, delay));
    }
    function read() {
      if ((cooldown.get(room) ?? 0) > Date.now()) return schedule();
      timer = setTimeout(() => status("retry"), 9000);
      load((response) => {
        if (!active) return;
        clearTimeout(timer);
        if ("retryMs" in response) {
          cooldown.set(room, Date.now() + Math.max(1000, response.retryMs));
          schedule();
          return;
        }
        if (values.size >= 128) values.delete(values.keys().next().value!);
        values.set(key, response);
        receive(response);
        status("ready");
      });
    }
    schedule();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  };
}
