import { useSignalValue } from "../app/hooks";
import type { Announcer } from "./announcer";

/** One polite live region for the whole app: swipes, merges, tide changes and the end of a run. */
export function LiveRegion({ announcer }: { readonly announcer: Announcer }) {
  const message = useSignalValue(announcer.message);
  return (
    <div class="tt-sr" role="status" aria-live="polite" aria-atomic="true" data-live-region="true">
      {message}
    </div>
  );
}
