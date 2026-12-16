import type { LeaderboardEntry } from "@web-games/arcade-contract";
import { Button, Card } from "@web-games/kit";
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";
import type { LeaderboardResult } from "../leaderboard";
import type { ArcadeOnline } from "../online";
import { onlineStrings as s } from "../strings";
import { injectOnlineStyles } from "./styles";

type View =
  | { readonly kind: "loading" }
  | { readonly kind: "done"; readonly result: LeaderboardResult };

function Row({ entry }: { readonly entry: LeaderboardEntry }) {
  return (
    <li
      class="ao-board-row"
      data-leaderboard-rank={entry.rank}
      data-me={entry.isMe ? "true" : "false"}
    >
      <span class="ao-board-rank">{entry.rank}</span>
      <span>
        {entry.displayName === "" ? s.t("leaderboard.anonymous") : entry.displayName}
        {entry.isMe ? ` (${s.t("leaderboard.you")})` : ""}
      </span>
      <span class="ao-board-score">{entry.score}</span>
    </li>
  );
}

/**
 * The daily board of a UTC date (today on the server when `date` is omitted) with the player's
 * own rank pinned below when it is outside the shown page. Renders nothing without configuration.
 */
export function LeaderboardView({
  online,
  date,
}: {
  readonly online: ArcadeOnline;
  readonly date?: string;
}) {
  const [view, setView] = useState<View>({ kind: "loading" });
  const load = useCallback(async () => {
    setView({ kind: "loading" });
    const result = await online.leaderboard.fetch(date);
    setView({ kind: "done", result });
  }, [online, date]);
  useEffect(() => {
    injectOnlineStyles();
  }, []);
  useEffect(() => {
    if (online.configured) void load();
  }, [online, load]);
  if (!online.configured) return null;

  let body: ComponentChildren;
  if (view.kind === "loading") {
    body = (
      <p class="ao-muted" role="status" data-leaderboard-state="loading">
        {s.t("leaderboard.loading")}
      </p>
    );
  } else if (view.result.status === "ok") {
    const { board } = view.result;
    const me = board.me;
    const meShown =
      me !== null && board.entries.some((entry) => entry.rank === me.rank && entry.isMe);
    body =
      board.entries.length === 0 ? (
        <p class="ao-muted" data-leaderboard-state="empty">
          {s.t("leaderboard.empty")}
        </p>
      ) : (
        <>
          <ol class="ao-board" data-leaderboard-state="ready">
            {board.entries.map((entry) => (
              <Row key={entry.rank} entry={entry} />
            ))}
          </ol>
          {me !== null && !meShown ? (
            <ol class="ao-board" data-leaderboard-me="true">
              <Row entry={{ ...me, isMe: true }} />
            </ol>
          ) : null}
        </>
      );
  } else if (view.result.status === "off") {
    body = (
      <p class="ao-muted" data-leaderboard-state="off">
        {s.t("leaderboard.off")}
      </p>
    );
  } else {
    const offline = view.result.status === "offline";
    body = (
      <div class="ao-stack" data-leaderboard-state={offline ? "offline" : "error"}>
        <p class={offline ? "ao-muted" : "ao-error"} role="alert">
          {s.t(offline ? "leaderboard.offline" : "leaderboard.error")}
        </p>
        <Button variant="secondary" size="small" onClick={() => void load()}>
          {s.t("leaderboard.retry")}
        </Button>
      </div>
    );
  }
  return (
    <Card title={s.t("leaderboard.title")} tone="raised">
      <div class="ao-stack" data-leaderboard="true">
        {body}
      </div>
    </Card>
  );
}
