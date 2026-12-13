import { useEffect, useState } from "preact/hooks";
import type { Announcer } from "./announcer";

export function LiveRegion({ announcer }: { announcer: Announcer }) {
  const [message, setMessage] = useState("");
  useEffect(() => announcer.subscribe(setMessage), [announcer]);
  return (
    <div class="sol-live" role="status" aria-live="polite" aria-atomic="true" data-testid="live">
      {message}
    </div>
  );
}
