import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { SCENE_SLOTS, type SceneSlotId, sceneArtUrl } from "./slots";

export interface ArtImageProps {
  readonly slot: SceneSlotId;
  /** Accessible name; empty for decorative art. */
  readonly alt?: string;
  readonly class?: string;
  /** Shown while the slot has no file or its file fails to load (the code-drawn or plain-CSS version). */
  readonly fallback?: ComponentChildren;
  /** Delivered files by name; tests inject it, the app uses the bundled set. */
  readonly files?: ReadonlyMap<string, string>;
}

/** A scene image (key art, board backdrop, daily medallion) with a code-drawn fallback. */
export function ArtImage({
  slot,
  alt = "",
  class: className,
  fallback = null,
  files,
}: ArtImageProps) {
  const url = sceneArtUrl(slot, files);
  const [failed, setFailed] = useState(false);
  if (url === null || failed) return <>{fallback}</>;
  const { width, height } = SCENE_SLOTS[slot];
  return (
    <img
      class={className}
      src={url}
      alt={alt}
      draggable={false}
      onError={() => setFailed(true)}
      {...(width > 0 ? { width, height } : {})}
    />
  );
}
