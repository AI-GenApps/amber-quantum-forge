import { useEffect, useState } from "preact/hooks";
import type { Announcer } from "./announcer";

/** A visually hidden polite live region that reads out what the announcer says. */
export function LiveRegion({ announcer }: { announcer: Announcer }) {
  const [text, setText] = useState(announcer.message.get());
  useEffect(() => announcer.message.subscribe(setText), [announcer]);
  return (
    <div class="cc-live" role="status" aria-live="polite" aria-atomic="true">
      {text}
    </div>
  );
}
