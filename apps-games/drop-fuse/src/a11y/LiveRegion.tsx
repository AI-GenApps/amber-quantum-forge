import { useSignalValue } from "../app/hooks";
import type { Announcer } from "./announcer";

/** Polite live region: moves, fuses and results are spoken here without moving focus. */
export function LiveRegion({ announcer }: { readonly announcer: Announcer }) {
  const message = useSignalValue(announcer.message);
  return (
    <div class="df-sr" role="status" aria-live="polite" aria-atomic="true" data-live-region="true">
      {message}
    </div>
  );
}
