import { useEffect, useState } from "preact/hooks";
import type { Announcer } from "./announcer";

/** The polite live region every move and result is read from. */
export function LiveRegion({ announcer }: { readonly announcer: Announcer }) {
  const [text, setText] = useState(announcer.message.get());
  useEffect(() => {
    setText(announcer.message.get());
    return announcer.message.subscribe(setText);
  }, [announcer]);
  return (
    <div class="mt-sr" role="status" aria-live="polite" aria-atomic="true" data-live-region="true">
      {text}
    </div>
  );
}
