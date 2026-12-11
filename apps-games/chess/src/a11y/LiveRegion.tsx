import { useSignalValue } from "../app/hooks";
import type { Announcer } from "./announcer";

export function LiveRegion({ announcer }: { readonly announcer: Announcer }) {
  const message = useSignalValue(announcer.message);
  return (
    <div class="ch-sr" role="status" aria-live="polite" aria-atomic="true" data-live-region="true">
      {message}
    </div>
  );
}
