import { isTable } from "@repo/duo-protocol/games";
import { manifest, players } from "@repo/duo-protocol/party";
import { useContext, useEffect, useReducer, useState } from "preact/hooks";
import type { Routes } from "../../shell/routes";
import { StatusView } from "../../shell/StatusView";
import { useServices } from "../../shell/services";
import { useAddress } from "../address";
import { ConnectionNotice } from "../Connection";
import { Owner } from "../Owner";
import { saved } from "./access";
import { Race } from "./Board";
import { Catalog, Pair, PeerWait, Requests, Scores, Seats } from "./Controls";
import { CreateRoom } from "./CreateRoom";
import { InvitePanel } from "./InvitePanel";
import { Session } from "./session";
import { TableScreen } from "./TableScreen";
import { usePartyAlerts } from "./usePartyAlerts";
import "../online.css";
import "./party.css";

const name = (seat: number) => players[seat - 1];
export function Party(props: Routes["party"]) {
  const { invite, snakes, game, resume: restoring } = props;
  const owner = useContext(Owner);
  const { router, games } = useServices();
  const [, redraw] = useReducer((n) => n + 1, 0);
  const host = restoring ? !!saved()?.startsWith("host:") : invite === undefined;
  const [s] = useState(() => new Session(host, () => redraw(null), snakes));
  const [showInvite, setShowInvite] = useState(false);
  const leave = () => {
    if (
      s.host &&
      s.roster &&
      !s.error &&
      !confirm("Close the room for everyone? Room scores will be cleared.")
    )
      return;
    s.leave();
    router.reset("home");
  };
  useEffect(() => {
    if (restoring) void s.begin(saved()?.replace(/^host:/, "") ?? "", true);
    const save = () => s.save();
    window.addEventListener("pagehide", save);
    if (owner) owner.back = () => s.back(leave);
    return () => {
      window.removeEventListener("pagehide", save);
      if (owner) owner.back = null;
    };
  }, [s]);
  const r = s.roster;
  useAddress(
    !!r,
    r?.phase === "playing" || s.group.pair?.status === "playing" ? r?.selected : null,
  );
  useEffect(() => {
    if (r?.selected) setShowInvite(false);
  }, [r?.selected]);
  useEffect(() => {
    if (!r?.selected || r.selected === "poker" || r.selected === manifest.game) return;
    void games
      .find((g) => g.slug === r.selected)
      ?.load()
      .catch(() => undefined);
  }, [games, r?.selected]);
  usePartyAlerts(s, games);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!s.error && s.roster && s.roster.expires <= Date.now()) s.fail("Room ended.");
      s.group.pair?.tick();
      redraw(null);
    }, 500);
    const hidden = () => {
      if (document.hidden) s.group.pair?.pause();
      if (document.hidden && s.roster?.phase === "playing") s.act("pause");
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hidden);
      s.close();
    };
  }, [s]);
  const offline = r?.members.find((m) => !m.online);
  const pair = s.group.pair;
  const [preferred, setPreferred] = useState(game);
  useEffect(() => {
    if (r?.selected) setPreferred(undefined);
  }, [r?.selected]);
  const playing = r?.phase === "playing" || r?.phase === "result";
  return (
    <section class="duo-online party">
      <header>
        <button type="button" class="duo-button duo-button--quiet" onClick={leave}>
          {s.roster && !s.error ? (s.host ? "Close room" : "Leave room") : "Back"}
        </button>
        {!s.error && !s.retrying && r?.phase === "playing" && (
          <button type="button" class="duo-button" onClick={() => s.act("pause")}>
            Pause
          </button>
        )}
        <strong>
          {r
            ? r.members.filter((m) => m.online).length + " / " + r.limit + " players"
            : "Multiple Phones"}
        </strong>
      </header>
      {r &&
        !s.error &&
        !(pair?.room.friend && (pair.status === "pairing" || pair.status === "error")) &&
        (s.retrying || offline) && (
          <ConnectionNotice
            text={
              s.retrying
                ? "Reconnecting to the room…"
                : name(offline?.seat ?? 1) + " is reconnecting…"
            }
          />
        )}
      <main>
        {s.error ? (
          r ? (
            <>
              <Scores session={s} />
              <ConnectionNotice text={s.error} ended />
            </>
          ) : (
            <p role="alert">{s.error}</p>
          )
        ) : !s.busy ? (
          <CreateRoom session={s} {...props} />
        ) : !r ? (
          s.code ? (
            <StatusView
              label={s.waiting ? "Waiting for the next game" : "Tell the host your number"}
              detail={
                s.waiting
                  ? "The host will let you in after this round"
                  : "Ask the host to tap Approve"
              }
              code={s.code}
            />
          ) : (
            <StatusView label="Connecting…" detail="Joining room…" />
          )
        ) : r.selected && !games.some((g) => g.slug === r.selected) ? (
          <p role="status">
            This game is unavailable in this app. Ask the host to choose another game.
          </p>
        ) : r.selected && !isTable(r.selected) && r.selected !== manifest.game ? (
          <Pair session={s} />
        ) : (
          <>
            <strong>You’re {name(s.me?.seat ?? 1)}</strong>
            {!s.canResume && <p>Keep this tab open to stay in the game.</p>}
            {r.phase === "paused" && <strong>Game paused</strong>}
            {r.phase === "starting" && (
              <StatusView inline label="Get ready…" detail="Starting match…" />
            )}
            <Requests session={s} />
            <Seats session={s} />
            {r.phase !== "playing" && <Scores session={s} />}
            {!r.selected &&
              s.host &&
              r.members.length < r.limit &&
              (r.members.length < 2 || showInvite) && <InvitePanel session={s} />}
            {!r.selected &&
              preferred &&
              (preferred === "poker" ||
                preferred === "snakes-ladders" ||
                r.members.length <= 2) && (
                <button
                  type="button"
                  class="duo-button duo-button--primary"
                  disabled={r.members.length < 2 || s.retrying}
                  onClick={() => s.choose(preferred)}
                >
                  Play {games.find((g) => g.slug === preferred)?.name} ·{" "}
                  {r.members.length < 2 ? "Waiting for friends" : r.members.length + " players"}
                </button>
              )}
            {!r.selected && r.members.length >= 2 && (
              <Catalog
                session={s}
                inviteOpen={showInvite}
                toggleInvite={() => setShowInvite((v) => !v)}
              />
            )}
            {r.selected && <strong>{games.find((g) => g.slug === r.selected)?.name}</strong>}
            {r.selected === manifest.game && !playing && (
              <details>
                <summary>How to play</summary>
                <p>
                  Take turns rolling. Climb ladders, slide down snakes and reach square 100 first.
                </p>
              </details>
            )}
            {playing &&
              (r.table ? <TableScreen session={s} table={r.table} /> : <Race session={s} />)}
            {r.selected &&
              r.phase !== "playing" &&
              r.phase !== "starting" &&
              r.members.length > 1 && (
                <>
                  {!s.connected && !isTable(r.selected) ? (
                    <PeerWait session={s} />
                  ) : !s.me?.ready ? (
                    <button
                      type="button"
                      class="duo-button duo-button--primary"
                      disabled={!s.connected}
                      onClick={() => s.act("ready")}
                    >
                      {!s.connected
                        ? "Waiting for players…"
                        : r.phase === "result"
                          ? "Play again"
                          : r.phase === "paused"
                            ? "Resume"
                            : "Ready"}
                    </button>
                  ) : s.host && r.members.every((m) => m.ready) && s.connected ? (
                    <button
                      type="button"
                      class="duo-button duo-button--primary"
                      onClick={() => s.act("start")}
                    >
                      Start game
                    </button>
                  ) : (
                    <StatusView inline label="Waiting for friends…" />
                  )}
                </>
              )}
            {s.host && r.selected && ["paused", "lobby", "result"].includes(r.phase) && (
              <button type="button" class="duo-button" onClick={() => s.act("reset")}>
                Choose game
              </button>
            )}
            {s.host && !r.selected && r.members.length === r.limit && <p>Room full</p>}
            {s.host &&
              r.selected === manifest.game &&
              r.phase !== "starting" &&
              r.phase !== "playing" &&
              r.members.length < r.limit && <InvitePanel session={s} />}
          </>
        )}
      </main>
    </section>
  );
}
