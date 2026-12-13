import { useSignal } from "../state/signal";
import type { Announcer } from "./announcer";

/** Screen-reader announcements of moves, merges and results. Visually hidden. */
export function LiveRegion({ announcer }: { readonly announcer: Announcer }) {
  const message = useSignal(announcer.message);
  return (
    <div class="hh-sr" role="status" aria-live="polite" aria-atomic="true" data-live-region="true">
      {message}
    </div>
  );
}
