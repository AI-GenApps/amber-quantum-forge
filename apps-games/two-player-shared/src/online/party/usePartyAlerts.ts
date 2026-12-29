import { manifest } from "@repo/duo-protocol/party";
import { useEffect } from "preact/hooks";
import type { GameEntry } from "../../catalog";
import { dismissNotification, notify } from "../../shell/notifications";
import type { Session } from "./session";

export function usePartyAlerts(s: Session, games: readonly GameEntry[]) {
  const r = s.roster;
  const pendingKey = r?.pending.map((p) => p.id + ":" + p.code).join(",") ?? "";
  const canApprove =
    !!s.host && !!r && r.phase === "lobby" && (!r.selected || r.selected === manifest.game);
  useEffect(() => {
    const ids: string[] = [];
    if (canApprove && r) {
      for (const p of r.pending) {
        const id = "duo-join-" + p.id;
        ids.push(id);
        notify({
          id,
          text: "Friend wants to join",
          detail: "Code " + p.code,
          tone: "info",
          persistent: true,
          actions: [
            {
              label: "Approve",
              primary: true,
              onClick: () => {
                dismissNotification(id);
                s.act("approve", p.id);
              },
            },
            {
              label: "Decline",
              onClick: () => {
                dismissNotification(id);
                s.act("deny", p.id);
              },
            },
          ],
        });
      }
    }
    return () => {
      for (const id of ids) dismissNotification(id);
    };
  }, [canApprove, pendingKey, s]);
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
