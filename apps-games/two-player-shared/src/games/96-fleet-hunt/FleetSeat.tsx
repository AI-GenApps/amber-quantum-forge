import type { Seat } from "@web-games/two-player-core";
import type {
  FleetHuntAction,
  FleetHuntView,
  Shot,
} from "@web-games/two-player-core/games/96-fleet-hunt";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { seatText } from "../../shell/messages/seats";
import { opponentName, sideName, sideText } from "../../shell/seats";
import { playText } from "../messages/play";
import { Banner } from "./Banner";
import { BotPanel, Cover, Waiting } from "./Faces";
import { cellName, fleetLayout, onlineFleetLayout } from "./layout";
import { text } from "./messages";
import { Placement } from "./Placement";
import { Shooting } from "./Shooting";
import "./fleetHunt.css";

const NOTICE_MS = 1700;

type Props = SeatProps<FleetHuntView, FleetHuntAction>;

const answer = (shot: Shot): string => text.answers[shot.result];

/** "Blue fired at Row C, column 4: hit", built only from what this seat's view carries. */
const lastShot = (view: FleetHuntView, who: (seat: Seat) => string): string | undefined =>
  view.last
    ? fill(who(view.last.seat) === seatText.you ? text.youFired : text.fired, {
        name: who(view.last.seat),
        cell: cellName(view.last.shot.cell),
        answer: answer(view.last.shot),
      } as never)
    : undefined;

/** What the seat may see: its own half, a cover while the rival plays, or the bot's status. */
type Face = "cover" | "bot" | "place" | "wait" | "shoot";

const faceOf = ({ view, seat, mode, isBot, online }: Props): Face => {
  if (isBot) return "bot";
  if (online !== true && mode === "friend" && view.winner === null && view.turn !== seat)
    return "cover";
  if (view.phase === "placement")
    return view.turn === seat && view.fleet === null ? "place" : "wait";
  return "shoot";
};

const statusOf = (props: Props, face: Face): string => {
  const { view, seat, phase, mode } = props;
  if (phase === "countdown") return playText.getReady;
  if (view.winner !== null)
    return view.winner === seat
      ? text.allSunk
      : sideText(mode, seat, text.yourSunk, text.sunkFleet);
  if (face === "bot") {
    if (view.turn !== seat) return playText.waiting;
    return view.phase === "placement" ? text.botPlacing : text.botFiring;
  }
  if (face === "cover") return text.lookAway;
  if (face === "place") return text.place;
  if (face === "wait") return mode === "bot" ? text.botPlacing : playText.waiting;
  if (view.turn === seat) return seatText.yourShot;
  return mode === "bot"
    ? text.botFiring
    : fill(seatText.shotOf, { name: opponentName(mode, seat) });
};

/** One seat of Fleet Hunt. Nothing of a hidden fleet is drawn unless this seat is the one to move. */
export function FleetSeat(props: Props) {
  const { seat, view, phase, isBot, submit, feel, size, reducedMotion, mode } = props;
  const layout = useMemo(
    () => (props.online === true ? onlineFleetLayout(size) : fleetLayout(size)),
    [size, props.online],
  );
  const face = faceOf(props);
  const mine = view.turn === seat && view.winner === null;
  const enabled = mine && phase === "playing" && !isBot;
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (notice === null) return undefined;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // One seat plays the sound and haptic for every shot: a hit shakes, a sunk ship scores.
  const count = view.shots.length + view.incoming.length;
  const seen = useRef(count);
  useEffect(() => {
    const before = seen.current;
    seen.current = count;
    if (seat !== "p1" || count <= before || view.last === null) return;
    const result = view.last.shot.result;
    feel.emit(result === "miss" ? "miss" : result === "sunk" ? "score" : "hit");
  }, [seat, count, view, feel]);

  const who = (s: Seat): string => sideName(mode, s);
  const detail =
    face === "cover" || face === "bot"
      ? undefined
      : (notice ?? (face === "place" ? text.drag : lastShot(view, who)));
  return (
    <div
      class={`fh fh--${seat}${reducedMotion ? " fh--still" : ""}${enabled || phase !== "playing" ? "" : " fh--waiting"}`}
      data-testid={`fh-${seat}`}
      data-face={face}
      data-phase={view.phase}
      data-turn={view.turn}
      data-enabled={enabled ? "true" : "false"}
    >
      {props.online === true ? (
        <div class="fh__banner" style={{ top: `${layout.bannerTop}px`, left: "8px", right: "8px" }}>
          <p class="fh__detail" role="status">
            {detail ??
              (face === "wait"
                ? view.fleet
                  ? text.fleetReady
                  : text.fleetSetup
                : text.rivalWaters)}
          </p>
        </div>
      ) : (
        <Banner
          layout={layout}
          seat={seat}
          name={who(seat)}
          say={statusOf(props, face)}
          {...(detail === undefined ? {} : { detail })}
          notice={notice !== null}
        />
      )}
      {face === "place" ? (
        <Placement
          seat={seat}
          layout={layout}
          enabled={enabled}
          animate={!reducedMotion}
          feel={feel}
          submit={submit}
          onSay={setNotice}
        />
      ) : null}
      {face === "shoot" ? (
        <Shooting
          seat={seat}
          view={view}
          layout={layout}
          opponent={opponentName(mode, seat)}
          enabled={enabled && view.phase === "shooting"}
          animate={!reducedMotion}
          submit={submit}
        />
      ) : null}
      {face === "wait" ? <Waiting seat={seat} view={view} layout={layout} /> : null}
      {face === "cover" ? <Cover seat={seat} layout={layout} name={who(view.turn)} /> : null}
      {face === "bot" ? <BotPanel layout={layout} view={view} seat={seat} /> : null}
    </div>
  );
}
