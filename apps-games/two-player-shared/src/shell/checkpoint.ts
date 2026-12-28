import { createRngFromState } from "@web-games/kit";
import type { Checkpoint, MatchRunner } from "@web-games/two-player-core";
import { useLayoutEffect, useMemo } from "preact/hooks";
import { hidden } from "../online/capabilities";
import type { PlayParams } from "./routes";
export type Save = { version: 1; params: PlayParams; state: Checkpoint<unknown>; time: number };
let db: Promise<IDBDatabase> | undefined;
function open() {
  db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("duo-matches", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("matches");
    req.onsuccess = () => {
      const conn = req.result;
      conn.onversionchange = () => {
        conn.close();
        db = undefined;
      };
      const tx = conn.transaction("matches", "readwrite");
      const cursor = tx.objectStore("matches").openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        if (!Number.isFinite(row.value?.time) || row.value.time < Date.now() - 86400000)
          row.delete();
        row.continue();
      };
      resolve(conn);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error("Storage busy"));
  });
  return db;
}
function key(p: PlayParams) {
  if (import.meta.env.VITE_DUO_MOBILE === "true") return "mobile/" + p.slug + "/" + p.mode;
  let id = sessionStorage.getItem("duo.tab");
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem("duo.tab", id);
  }
  return id + "/" + p.slug + "/" + p.mode;
}
export async function readSave(params: PlayParams): Promise<Save | undefined> {
  if (import.meta.env.VITE_DUO_MOBILE === "true" && hidden.has(params.slug)) return;
  if (!params.recover || typeof indexedDB === "undefined") return;
  const store = (await open()).transaction("matches").objectStore("matches");
  const req = store.get(key(params));
  const row = await new Promise<Save | undefined>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  if (!row) return;
  if (
    row.version !== 1 ||
    row.params.slug !== params.slug ||
    row.params.mode !== params.mode ||
    !Number.isSafeInteger(row.params.seed) ||
    row.time < Date.now() - 86400000
  )
    throw Error("Expired match");
  return row;
}
export function useCheckpoint(
  runner: MatchRunner<unknown, unknown, unknown>,
  params: PlayParams,
  saved?: Save,
) {
  const handle = useMemo(() => {
    if (saved) runner.restore(saved.state, createRngFromState);
    let ended = false,
      disabled =
        typeof indexedDB === "undefined" ||
        (import.meta.env.VITE_DUO_MOBILE === "true" && hidden.has(params.slug));
    let lastTick = -100,
      phase = "",
      game: unknown,
      hold: unknown;
    function write(force = false) {
      if (disabled || ended) return;
      const state = runner.state();
      if (!state.game) return;
      if (
        !force &&
        phase === state.match.phase &&
        hold === state.holdFor &&
        state.tick - lastTick < 60 &&
        (game === state.game || runner.core.kind === "realtime")
      )
        return;
      lastTick = state.tick;
      phase = state.match.phase;
      game = state.game;
      hold = state.holdFor;
      const row: Save = { version: 1, time: Date.now(), params, state: runner.checkpoint() };
      void open()
        .then((database) => {
          if (ended) return;
          const tx = database.transaction("matches", "readwrite");
          tx.onabort = () => {
            disabled = true;
            console.warn("Match save unavailable");
          };
          tx.objectStore("matches").put(row, key(params));
        })
        .catch(() => {
          disabled = true;
          console.warn("Match save unavailable");
        });
    }
    return {
      restored: !!saved,
      write,
      remove() {
        ended = true;
        if (!disabled)
          void open()
            .then((database) =>
              database
                .transaction("matches", "readwrite")
                .objectStore("matches")
                .delete(key(params)),
            )
            .catch(() => console.warn("Could not clear match"));
      },
    };
  }, [runner]);
  useLayoutEffect(() => {
    const save = () => handle.write(true);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
  }, [handle]);
  return handle;
}
