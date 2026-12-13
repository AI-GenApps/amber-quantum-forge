import { useSignal } from "../state/signal";
import type { Announcer } from "./announcer";

/** Polite status region: moves, merges and discoveries are spoken here. */
export function LiveRegion({ announcer }: { readonly announcer: Announcer }) {
  const message = useSignal(announcer.message);
  return (
    <div class="ef-sr" role="status" aria-live="polite" aria-atomic="true" data-live-region="true">
      {message}
    </div>
  );
}
