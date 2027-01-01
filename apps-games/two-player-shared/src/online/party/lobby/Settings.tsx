import { Suspense } from "preact/compat";
import { lazy } from "../../../i18n/lazy";
import type { Session } from "../session";
import { lobbyText } from "./messages/lobby";

export type SettingsProps = { session: Session; leave: () => void; close: () => void };
const Page = lazy(() => import("./RoomSettings").then((m) => ({ default: m.RoomSettings })));
export function Settings(props: SettingsProps) {
  return (
    <Suspense fallback={<p role="status">{lobbyText.openingSettings}</p>}>
      <Page {...props} />
    </Suspense>
  );
}
