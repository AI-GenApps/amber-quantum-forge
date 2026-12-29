import { lazy, Suspense } from "preact/compat";
import type { Session } from "../session";

export type SettingsProps = { session: Session; leave: () => void; close: () => void };
const Page = lazy(() => import("./RoomSettings").then((m) => ({ default: m.RoomSettings })));
export function Settings(props: SettingsProps) {
  return (
    <Suspense fallback={<p role="status">Opening settings…</p>}>
      <Page {...props} />
    </Suspense>
  );
}
