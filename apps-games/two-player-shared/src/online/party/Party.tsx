import { isContest } from "@repo/duo-protocol/games";
import { manifest } from "@repo/duo-protocol/party";
import { lazy, Suspense } from "preact/compat";
import { useContext, useEffect, useReducer, useState } from "preact/hooks";
import type { Routes } from "../../shell/routes";
import { StatusView } from "../../shell/StatusView";
import { useServices } from "../../shell/services";
import { useAddress } from "../address";
import { Owner } from "../Owner";
import { release } from "../release";
import { saved } from "./access";
import { RetryConnection } from "./Controls";
import { CreateRoom } from "./CreateRoom";
import { hasMatch } from "./matchExists";
import { recall } from "./remembered";

import { ExitStatus } from "./SavedActions";

import { Stage } from "./Stage";
import { Session } from "./session";
import { usePartyAlerts } from "./usePartyAlerts";
import "../online.css";
import "./party.css";

const Final = lazy(() => import("./Final").then((m) => ({ default: m.Final })));
const Watcher = lazy(() => import("./Watcher").then((m) => ({ default: m.Watcher })));
const RoomLobby = lazy(() => import("./lobby/RoomLobby").then((m) => ({ default: m.RoomLobby })));
export function Party(props: Routes["party"]) {
  const { invite, snakes, game, resume: restoring } = props;
  const owner = useContext(Owner);
  const { router, games } = useServices();
  const [, redraw] = useReducer((n) => n + 1, 0);
  const host = restoring ? !!saved()?.startsWith("host:") : invite === undefined;
  const [s] = useState(() => new Session(host, () => redraw(null), snakes));

  const leave = () => {
    if (s.savedRoom?.exiting) return;
    if (
      !s.savedRoom &&
      s.host &&
      s.roster &&
      !s.error &&
      !confirm("Close the room for everyone? Room scores will be cleared.")
    )
      return;
    if (s.savedRoom && !s.savedRoom.departed) {
      if (
        s.savedRoom.unsaved &&
        !confirm("Result not saved yet. Going back may lose this result. Go back?")
      )
        return;
      if (
        !s.savedRoom.remembered &&
        s.savedRoom.roster &&
        !recall(s.savedRoom.roomId, s.savedRoom.roster.you) &&
        !confirm("This device can’t keep your only room key. Going back will lose access. Go back?")
      )
        return;
    }
    s.leave();
    router.reset("home");
  };
  useEffect(() => {
    if (props.scanned && invite) void s.begin(invite);
    if (restoring) {
      const key = props.roomId ? recall(props.roomId, props.memberId) : null;
      if (props.roomId && !key) s.fail("This room is no longer saved here.");
      else
        void s.begin(
          key ? key.room + "." + key.secret : (saved()?.replace(/^host:/, "") ?? ""),
          true,
        );
    }
    release.current = () => ({
      room: s.tvKey.room,
      browsing: s.browsing,
      result: s.final?.result.matchId,
      screen: s.final?.screen,
      table: s.final?.table,
    });
    const save = () => s.save();
    const warn = (event: BeforeUnloadEvent) => {
      if (
        s.savedRoom &&
        !s.savedRoom.departed &&
        (!s.savedRoom.remembered || s.savedRoom.unsaved)
      ) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", save);
    if (owner) owner.back = () => s.back(leave);
    return () => {
      delete release.current;
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", save);
      if (owner) owner.back = null;
    };
  }, [s]);
  const r = s.roster;
  useAddress(!!r || (!!s.savedRoom && !!s.code), hasMatch(s) ? r?.selected : null);
  useEffect(() => {
    if (
      !r?.selected ||
      isContest(r.selected) ||
      r.selected === "poker" ||
      r.selected === manifest.game
    )
      return;
    void games
      .find((g) => g.slug === r.selected)
      ?.load?.()
      .catch(() => undefined);
  }, [games, r?.selected]);
  usePartyAlerts(s, games);
  useEffect(() => {
    const timer = setInterval(() => {
      if (s.signalled) s.savedRoom?.retry();
      if (!s.roster?.ended && !s.exhausted) s.group.pair?.tick();
      redraw(null);
    }, 500);
    const hidden = () => s.visibility(document.hidden);
    hidden();
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", hidden);
      s.close();
    };
  }, [s]);
  const [preferred, setPreferred] = useState(game);
  useEffect(() => {
    if (r?.selected) setPreferred(undefined);
  }, [r?.selected]);
  if (s.savedRoom?.exiting) return <ExitStatus session={s} />;
  if (s.final && !s.error)
    return (
      <Suspense fallback={<StatusView full label="Opening result…" />}>
        <Final session={s} final={s.final} />
      </Suspense>
    );
  if (
    (!s.browsing || (s.host && s.savedRoom?.change && !s.savedRoom.change.declined)) &&
    r?.selected &&
    games.some((g) => g.slug === r.selected) &&
    (r.members.length > 1 || hasMatch(s) || r.ended)
  )
    return s.watching && !s.savedRoom?.roster?.participants ? (
      <Suspense fallback={<StatusView full label="Opening room…" />}>
        <Watcher session={s} leave={leave} />
      </Suspense>
    ) : (
      <Stage key={r.selected} session={s} leave={leave} />
    );
  if (r && s.savedRoom && !s.savedRoom.current && !s.error)
    return <StatusView full label="Opening room…" />;
  if (r && (!r.selected || games.some((g) => g.slug === r.selected)))
    return (
      <Suspense fallback={<StatusView full label="Opening room…" />}>
        <RoomLobby roster={r} session={s} preferred={preferred} leave={leave} />
      </Suspense>
    );
  return (
    <section class="duo-online party">
      <header>
        <button type="button" class="duo-button duo-button--quiet" onClick={leave}>
          Back
        </button>
        <strong>Multiple Phones</strong>
      </header>
      <main>
        {s.exhausted ? (
          <RetryConnection session={s} />
        ) : s.error ? (
          <p role="alert">{s.error}</p>
        ) : !s.busy ? (
          <CreateRoom session={s} {...props} />
        ) : r ? (
          <p role="status">
            This game is unavailable in this app. Ask the host to choose another game.
          </p>
        ) : s.code ? (
          <StatusView
            label={s.waiting ? "Waiting for the next game" : "Tell the host your number"}
            detail={
              s.waiting
                ? "The host will let you in after this round"
                : "Ask the host to check this number"
            }
            code={s.code}
          />
        ) : (
          <StatusView label="Connecting…" detail="Joining room…" />
        )}
      </main>
    </section>
  );
}
