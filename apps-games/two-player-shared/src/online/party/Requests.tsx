import { isContest } from "@repo/duo-protocol/games";
import { manifest, type Roster } from "@repo/duo-protocol/party";
import { useEffect, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { rich } from "../../i18n/rich";
import { dismissNotification, notify } from "../../shell/notifications";
import { shownName } from "../messages/seats";
import { palette } from "../Options";
import { hasMatch } from "./matchExists";
import { partyText } from "./messages/party";
import { useModal } from "./Sheet";
import type { Session } from "./session";
import "./requests.css";

type Pending = Roster["pending"][number];
export function Requests({ session: s, menu }: { session: Session; menu?: boolean }) {
  const r = s.roster;
  const request = r?.pending[0];
  const count = r?.pending.length ?? 0;
  const canWatch =
    !!s.savedRoom &&
    !!r?.selected &&
    r.selected !== manifest.game &&
    (r.selected === "sketch-guess" || r.selected === "quiz-night" || !isContest(r.selected)) &&
    r.selected !== "poker";
  const ready = canWatch || (r?.phase === "lobby" && (!r.selected || r.selected === manifest.game));
  const review =
    (canWatch && (menu || s.browsing || s.watching)) ||
    (r?.phase === "lobby" && !hasMatch(s)) ||
    r?.phase === "result" ||
    !!s.group.pair?.result ||
    !!r?.ended;
  const [later, defer] = useState("");
  useEffect(() => {
    if (!count || review) return;
    const id = "duo-waiting";
    notify({ id, text: plural(canWatch ? partyText.toWatch : partyText.forNextGame, count) });
    return () => dismissNotification(id);
  }, [count, review, canWatch]);
  useEffect(() => {
    if (!menu || !review) defer("");
  }, [menu, review]);
  if (!request || !review || s.error || s.retrying) return null;
  if (later === request.id && menu) return null;
  if (later === request.id)
    return (
      <button type="button" class="duo-button request-review" onClick={() => defer("")}>
        {fill(partyText.review, { count })}
      </button>
    );
  const Dialog =
    menu && (r?.selected === "sketch-guess" || r?.selected === "quiz-night")
      ? JoinBody
      : JoinDialog;
  return (
    <Dialog
      key={request.id}
      request={request}
      later={() => defer(request.id)}
      decide={(accept) => {
        if (accept && !ready) s.act("reset");
        s.act(accept ? "approve" : "deny", request.id);
      }}
    />
  );
}
function JoinDialog(props: Parameters<typeof JoinBody>[0]) {
  const ref = useModal();
  return (
    <dialog
      ref={ref}
      class="game-sheet request-sheet"
      aria-labelledby="request-title"
      aria-describedby="request-check"
      onCancel={(e) => {
        e.preventDefault();
        props.later();
      }}
    >
      <JoinBody {...props} />
    </dialog>
  );
}
function JoinBody({
  request: { profile, code },
  later,
  decide,
}: {
  request: Pending;
  later: () => void;
  decide: (accept: boolean) => void;
}) {
  return (
    <div class="request-body">
      <span
        aria-hidden="true"
        style={{ background: profile ? palette[profile.color] : "var(--duo-butter)" }}
      >
        {profile?.avatar ?? "?"}
      </span>
      <h2 id="request-title" aria-live="polite">
        {rich(partyText.wantsJoin, {
          name: <bdi>{profile ? shownName(profile.name) : partyText.someone}</bdi>,
        })}
      </h2>
      <div id="request-check">
        {partyText.checkNumber}
        <strong>{code}</strong>
      </div>
      <button type="button" class="duo-button duo-button--primary" onClick={() => decide(true)}>
        {partyText.letIn}
      </button>
      <button type="button" class="duo-button duo-button--quiet" onClick={() => decide(false)}>
        {partyText.decline}
      </button>
    </div>
  );
}
