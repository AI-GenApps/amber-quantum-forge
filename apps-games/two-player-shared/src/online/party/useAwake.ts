import { useEffect } from "preact/hooks";

/** Keeps the phone from sleeping while a match is on screen. */
export function useAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let mounted = true;
    const request = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then(
        (next) => {
          if (mounted) lock = next;
          else void next.release();
        },
        (error: Error) => {
          // The device may refuse, for example on a low battery.
          if (error.name !== "NotAllowedError") throw error;
        },
      );
    };
    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      mounted = false;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);
}
