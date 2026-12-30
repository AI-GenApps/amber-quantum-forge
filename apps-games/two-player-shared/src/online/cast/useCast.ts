import { useEffect, useRef, useState } from "preact/hooks";
import { mobileRooms } from "../origin";
import { castId } from "./config";
import { button, type Device, pairingCode, type Sender } from "./sender";

let showingRoom: string | undefined;

export function useCast(
  room: string | undefined,
  pair: (code: string) => Promise<void>,
  say: (message: string) => void,
) {
  const [device, update] = useState<Device>();
  const [connecting, set] = useState(false);
  const sender = useRef<Sender | undefined>(undefined);
  const pending = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    if (!room || !castId) return;
    const mobile = import.meta.env.VITE_DUO_MOBILE === "true";
    const load = mobile
      ? mobileRooms.cast
      : window.isSecureContext &&
          /Chrome\/|Chromium\//.test(navigator.userAgent) &&
          !/; wv\)/.test(navigator.userAgent)
        ? async () => (await import("./web")).load()
        : undefined;
    if (!load) return;
    let disposed = false;
    let off: (() => void) | undefined;
    void load()
      .then((value) => {
        if (disposed) return;
        sender.current = value;
        off = value.watch((state) => {
          if (!state.name) showingRoom = undefined;
          update(state);
        });
      })
      .catch(() => console.warn("Cast unavailable"));
    return () => {
      disposed = true;
      pending.current?.abort();
      off?.();
    };
  }, [room]);
  async function stop() {
    try {
      await sender.current?.stop();
    } catch {
      say("Couldn’t stop casting. Try again.");
    }
  }
  async function start() {
    const value = sender.current;
    if (!value || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    set(true);
    say("");
    let chosen = false;
    try {
      await value.choose();
      chosen = true;
      const code = await pairingCode(value, controller.signal);
      if (code === null) {
        say("This screen is already showing a room.");
        return;
      }
      await pair(code);
    } catch (error) {
      if (chosen) await stop();
      if (
        !controller.signal.aborted &&
        error !== "cancel" &&
        !(error instanceof Error && error.message === "cancel")
      )
        say("Couldn’t cast. Try again or use a code.");
    } finally {
      pending.current = undefined;
      set(false);
    }
  }
  return {
    label: button(device, connecting),
    name: device?.name,
    showing: !!device?.name && showingRoom === room,
    paired: () => {
      showingRoom = room;
    },
    connecting,
    start,
    stop,
  };
}
