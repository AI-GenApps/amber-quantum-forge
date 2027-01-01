import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

/** A menu panel. Its main button, or the one marked, takes the focus for keyboard and gamepad. */
export function Panel({ title, children }: { title: string; children: ComponentChildren }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const at = panel.current;
    const first =
      at?.querySelector<HTMLButtonElement>("[data-focus]") ??
      at?.querySelector<HTMLButtonElement>("button.primary") ??
      at?.querySelector("button");
    first?.focus();
  }, []);
  return (
    <div class="panel" ref={panel} role="dialog" aria-label={title}>
      {children}
    </div>
  );
}
