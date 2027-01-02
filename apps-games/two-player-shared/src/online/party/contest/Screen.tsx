import { colors, Board as Ludo, mark } from "../../../games/117-ludo/Board";
import { fill } from "../../../i18n";
import { lazy } from "../../../i18n/lazy";
import { effectiveReducedMotion, useServices } from "../../../shell/services";
import { playerName } from "../Bars";
import type { Session } from "../session";
import { Bowl } from "./Bowl";
import { Darts } from "./Darts";
import { Dice } from "./Dice";
import { detail, type PlayProps, points, recent } from "./display";
import { screenText } from "./messages/screen";
import "./contest.css";

const Sketch = lazy(() =>
  import("../../../games/121-sketch-guess/Phone").then((m) => ({ default: m.Phone })),
);
const Impostor = lazy(() =>
  import("../../../games/125-impostor/Phone").then((m) => ({ default: m.Phone })),
);
const Charades = lazy(() =>
  import("../../../games/126-charades/Phone").then((m) => ({ default: m.Phone })),
);
const Quiz = lazy(() =>
  import("../../../games/120-quiz-night/Phone").then((m) => ({ default: m.Phone })),
);
const Eights = lazy(() =>
  import("../../../games/119-crazy-eights/Phone").then((m) => ({ default: m.Phone })),
);
const Phone = lazy(() =>
  import("../../../games/118-housie/Phone").then((m) => ({ default: m.Phone })),
);
export function Screen({ session: s, view: v, seq }: PlayProps & { session: Session }) {
  const services = useServices();
  const actor = s.players.find((m) => m.seat === v.turn);
  const mine = actor?.id === s.roster?.you;
  const name = (seat: number) =>
    seat === s.me?.seat
      ? screenText.you
      : (playerName({
          seat,
          profile: s.group.summary.cards.find((c) => c.seat === seat)?.profile,
        }) ?? fill(screenText.playerNumber, { n: seat }));
  if (v.game === "impostor")
    return (
      <Impostor
        key={s.roster?.generation + "-" + v.round}
        view={v}
        name={name}
        seat={s.me?.seat}
        send={
          !s.watching && !s.retrying && !s.error && s.roster?.phase === "playing"
            ? (action) => s.move(action)
            : undefined
        }
      />
    );
  if (v.game === "charades")
    return (
      <Charades
        key={s.roster?.generation + "-" + v.number}
        view={v}
        name={name}
        seat={s.me?.seat}
        send={
          !s.watching && !s.retrying && !s.error && s.roster?.phase === "playing"
            ? (action) => s.move(action)
            : undefined
        }
      />
    );
  if (v.game === "sketch-guess")
    return (
      <Sketch
        key={s.roster?.generation + "-" + v.round}
        view={v}
        name={name}
        seat={s.me?.seat}
        socket={s.sketchSocket}
        matchId={s.savedRoom?.roster?.matchId ?? ""}
      />
    );
  if (v.game === "quiz-night")
    return (
      <Quiz
        key={s.roster?.generation + "-" + v.question}
        view={v}
        name={name}
        seat={s.me?.seat}
        send={
          !s.watching && !s.retrying && !s.error && s.roster?.phase === "playing"
            ? (choice) => s.move({ type: "answer", question: v.question, choice })
            : undefined
        }
      />
    );
  if (v.game === "housie")
    return (
      <Phone
        view={v}
        name={name}
        seat={s.me?.seat}
        storageKey={"housie." + s.savedRoom?.roster?.matchId + "." + s.roster?.you}
        send={
          !s.retrying && !s.error && s.roster?.phase === "playing"
            ? (prize) => s.move({ type: "claim", prize })
            : undefined
        }
      />
    );
  const can =
    mine && actor?.online === true && !s.retrying && !s.error && s.roster?.phase === "playing";
  const props = { seq, ...(can ? { send: (a: unknown) => s.move(a) } : {}) };
  const message = !actor
    ? screenText.gameOver
    : !actor.online
      ? fill(screenText.waitingFor, { name: name(actor.seat) })
      : mine
        ? screenText.yourTurn
        : fill(screenText.turnOf, { name: name(actor.seat) });
  if (v.game === "crazy-eights")
    return <Eights view={v} name={name} message={message} {...props} />;
  return (
    <div class="online-board contest" data-game={v.game} data-turn={v.turn} data-acting={can}>
      <div class="contest-totals">
        {v.rows.map((r) => (
          <div key={r.seat} data-current={r.seat === v.turn}>
            <span>{name(r.seat)}</span>
            {s.players.some((m) => m.seat === r.seat && !m.online) && (
              <small>{screenText.away}</small>
            )}
            <b>
              {"corner" in r ? (
                <i class="ludo-mark" style={{ background: colors[r.corner] }}>
                  {mark(r.corner)}
                </i>
              ) : null}{" "}
              {points(r)}
            </b>
          </div>
        ))}
      </div>
      <strong role="status">
        <span>{message}</span>
        {v.game === "ludo" && v.last ? " · " + v.last.die : ""} · {detail(v)}
      </strong>
      {v.game === "ludo" ? (
        <Ludo
          view={v}
          {...props}
          reduced={effectiveReducedMotion(services, services.settings.get())}
        />
      ) : v.game === "dice-sheet" ? (
        <Dice view={v} {...props} />
      ) : (
        <>
          {v.game === "dart-board" ? <Darts view={v} {...props} /> : <Bowl view={v} {...props} />}
          {can && <b>{v.game === "dart-board" ? screenText.aimDart : screenText.swipeBowl}</b>}
        </>
      )}
      <small aria-live="polite">{recent(v, name)}</small>
    </div>
  );
}
