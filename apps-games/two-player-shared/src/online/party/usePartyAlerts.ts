import { useEffect } from "preact/hooks";
import type { GameEntry } from "../../catalog";
import { dismissNotification, notify } from "../../shell/notifications";
import type { Session } from "./session";

export function usePartyAlerts(s: Session, games: readonly GameEntry[]) {
  const r = s.roster;
  const change = s.savedRoom?.change;
  const declined = change?.declined && change.from === r?.you ? change.requestId : null;
  useEffect(() => {
    if (!declined) return;
    const id = "duo-declined";
    notify({ id, text: "The host chose to keep playing." });
    return () => dismissNotification(id);
  }, [declined]);
  const suggested = !r?.selected && s.host ? r?.suggestion : undefined;
  useEffect(() => {
    const id = "duo-suggestion";
    if (!suggested) {
      dismissNotification(id);
      return;
    }
    const title = games.find((g) => g.slug === suggested)?.name ?? suggested;
    notify({
      id,
      text: "Suggested · " + title,
      tone: "info",
      persistent: true,
      actions: [
        {
          label: "Play this",
          primary: true,
          onClick: () => {
            dismissNotification(id);
            s.choose(suggested);
          },
        },
      ],
    });
    return () => dismissNotification(id);
  }, [games, s, suggested]);
}
