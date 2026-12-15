import { useEffect, useRef, useState } from "preact/hooks";
import { type ArenaHandle, type MountArena, mountPixiArena } from "./pixiArena";

export interface ArenaViewProps {
  readonly mount?: MountArena;
}

/** Hosts the Pixi arena. `data-arena` is "loading", "ready" or "failed" so tests can wait on it. */
export function ArenaView({ mount = mountPixiArena }: ArenaViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let handle: ArenaHandle | null = null;
    let cancelled = false;
    mount(element).then(
      (mounted) => {
        if (cancelled) mounted.destroy();
        else {
          handle = mounted;
          setStatus("ready");
        }
      },
      () => {
        if (!cancelled) setStatus("failed");
      },
    );
    return () => {
      cancelled = true;
      handle?.destroy();
    };
  }, [mount]);

  return (
    <div class="cc-arena" data-arena={status} ref={host}>
      {status === "failed" ? (
        <p role="alert">The arena could not start (WebGL is needed).</p>
      ) : null}
    </div>
  );
}
