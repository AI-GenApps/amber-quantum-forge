import { useEffect } from "preact/hooks";
import type { GameEntry } from "../../catalog";
import { fill } from "../../i18n";
import { dismissNotification, notify } from "../../shell/notifications";
import { partyText } from "./messages/party";
import type { Session } from "./session";

export function usePartyAlerts(s: Session, games: readonly GameEntry[]) {
  const r = s.roster;
  const change = s.savedRoom?.change;
  const declined = change?.declined && change.from === r?.you ? change.requestId : null;
  useEffect(() => {
    if (!declined) return;
    const id = "duo-declined";
    notify({ id, text: partyText.keptPlaying });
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
      text: fill(partyText.suggested, { game: title }),
      tone: "info",
      persistent: true,
      actions: [
        {
          label: partyText.playThis,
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
