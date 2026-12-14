import type { StorageAdapter } from "../save";
import type { Fields, Stream } from "./stream";

export function createConsent(game: string, storage: StorageAdapter, stream: Stream) {
  const key = `${game}.usage.v1`;
  let allowed = false;
  let revision = 0;
  let busy = true;
  let failed = false;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };

  const ready = storage
    .get(key)
    .then((value) => {
      if (revision === 0 && value === "allow") {
        stream.enable();
        allowed = true;
      }
    })
    .catch((error: unknown) => {
      console.warn("Could not restore usage preference", error);
      failed = true;
    })
    .finally(() => {
      busy = false;
      notify();
    });

  return {
    game,
    ready,
    snapshot: () => ({ allowed, busy, failed }),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    onStorage(event: Pick<StorageEvent, "key" | "newValue">) {
      if (event.key !== null && event.key !== key) return;
      if (event.newValue === "allow") return;
      revision++;
      allowed = false;
      stream.disable();
      notify();
    },
    async choose(accept: boolean) {
      if (busy) return;
      const current = revision;
      busy = true;
      failed = false;
      allowed = false;
      stream.disable();
      notify();
      try {
        if (accept) {
          await storage.set(key, "allow");
          if (current !== revision) return;
          stream.enable();
          allowed = true;
        } else {
          await storage.remove(key);
        }
      } catch (error) {
        console.warn("Could not change usage preference", error);
        failed = true;
      } finally {
        busy = false;
        notify();
      }
    },
    record(name: string, fields: Fields) {
      if (!allowed || busy) return;
      try {
        stream.send(name, { ...fields, game_slug: game, design_version: "v1" });
      } catch (error) {
        console.warn("Gameplay statistics unavailable", error);
      }
    },
  };
}
