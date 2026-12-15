import { useEffect, useRef, useState } from "preact/hooks";
import { mountPixiArena } from "./pixiArena";
import { type ArenaConfig, type ArenaHandle, DEFAULT_ARENA_CONFIG, type MountArena } from "./types";

export interface ArenaViewProps {
  readonly mount?: MountArena;
  readonly config?: ArenaConfig;
  /** Called once the renderer is ready (and with null when it goes away). */
  readonly onHandle?: (handle: ArenaHandle | null) => void;
}

/** Hosts the Pixi arena. `data-arena` is "loading", "ready" or "failed" so tests can wait on it. */
export function ArenaView({
  mount = mountPixiArena,
  config = DEFAULT_ARENA_CONFIG,
  onHandle,
}: ArenaViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const configRef = useRef(config);
  const handleRef = useRef<ArenaHandle | null>(null);
  configRef.current = config;

  // biome-ignore lint/correctness/useExhaustiveDependencies: the arena is mounted once; later config changes go through `configure`
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let cancelled = false;
    mount(element, configRef.current).then(
      (mounted) => {
        if (cancelled) mounted.destroy();
        else {
          handleRef.current = mounted;
          onHandle?.(mounted);
          setStatus("ready");
        }
      },
      () => {
        if (!cancelled) setStatus("failed");
      },
    );
    return () => {
      cancelled = true;
      onHandle?.(null);
      handleRef.current?.destroy();
      handleRef.current = null;
    };
  }, [mount]);

  useEffect(() => {
    handleRef.current?.configure(config);
  }, [config]);

  return (
    <div class="cc-arena" data-arena={status} ref={host}>
      {status === "failed" ? (
        <p role="alert" class="cc-arena__error">
          The arena could not start (WebGL is needed).
        </p>
      ) : null}
    </div>
  );
}
