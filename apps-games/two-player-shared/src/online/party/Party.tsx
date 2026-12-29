import { manifest } from "@repo/duo-protocol/party";
import { lazy, Suspense } from "preact/compat";
import { useContext, useEffect, useReducer, useState } from "preact/hooks";
import type { Routes } from "../../shell/routes";
import { StatusView } from "../../shell/StatusView";
import { useServices } from "../../shell/services";
import { useAddress } from "../address";
import { Owner } from "../Owner";
import { saved } from "./access";
import { RetryConnection } from "./Controls";
import { CreateRoom } from "./CreateRoom";

import { hasMatch } from "./matchExists";

import { Stage } from "./Stage";
import { Session } from "./session";
import { usePartyAlerts } from "./usePartyAlerts";
import "../online.css";
import "./party.css";

const RoomLobby = lazy(() => import("./lobby/RoomLobby").then((m) => ({ default: m.RoomLobby })));
export function Party(props: Routes["party"]) {
  const { invite, snakes, game, resume: restoring } = props;
  const owner = useContext(Owner);
  const { router, games } = useServices();
  const [, redraw] = useReducer((n) => n + 1, 0);
  const host = restoring ? !!saved()?.startsWith("host:") : invite === undefined;
  const [s] = useState(() => new Session(host, () => redraw(null), snakes));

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
    if (props.scanned && invite) void s.begin(invite);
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
  useAddress(!!r, hasMatch(s) ? r?.selected : null);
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
  if (
    r?.selected &&
    games.some((g) => g.slug === r.selected) &&
    (r.members.length > 1 || hasMatch(s) || r.ended)
  )
    return <Stage key={r.selected} session={s} leave={leave} />;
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
