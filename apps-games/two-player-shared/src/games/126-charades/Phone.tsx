import type { ContestView } from "@repo/duo-protocol/table";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { HoldCard } from "../../online/party/HoldCard";
import { useAwake } from "../../online/party/useAwake";
import { useLeft } from "../../online/party/useLeft";
import { useSettled } from "../../online/party/useSettled";
import { useServices } from "../../shell/services";
import { text } from "./messages";
import "./charades.css";

export type CharadesView = Extract<ContestView, { game: "charades" }>;
type Action =
  | { type: "begin" | "got" | "resume" }
  | { type: "skip"; skips: number }
  | { type: "credit"; seat: number | null };

export function Phone({
  view: v,
  name,
  seat,
  send,
}: {
  view: CharadesView;
  name: (n: number) => string;
  seat: number | undefined;
  send: ((action: Action & { number: number }) => boolean) | undefined;
}) {
  const { feel } = useServices();
  useAwake();
  const playing = v.rows.some((r) => r.seat === seat);
  const acting = v.actor === seat;
  const [sending, wait] = useState(false);
  const timer = useRef(0);
  useEffect(() => {
    clearTimeout(timer.current);
    wait(false);
    return () => clearTimeout(timer.current);
  }, [v, !send]);
  function act(action: Action) {
    if (!send?.({ ...action, number: v.number })) return;
    feel.emit("tap");
    wait(true);
    timer.current = window.setTimeout(() => wait(false), 3000);
  }
  const can = playing && !!send && !sending;
  const left = useLeft(v);
  // "Someone got it!" takes the place of Start.
  const settled = useSettled(v.phase);
  // Every phone sounds the same when the acting time runs out.
  const before = useRef(v.phase);
  useEffect(() => {
    if (before.current === "act" && v.phase === "reveal") feel.emit("miss");
    before.current = v.phase;
  }, [v.phase]);
  const actor = name(v.actor);
  const outcome =
    v.outcome === "guessed"
      ? v.guesser === seat
        ? text.youGot
        : fill(text.gotIt, { name: name(v.guesser!) })
      : v.outcome === "missed"
        ? text.noneGot
        : acting
          ? text.youAway
          : fill(text.absent, { name: actor });
  const title =
    v.phase === "waiting"
      ? text.waiting
      : v.phase === "ready"
        ? acting
          ? text.yourTurn
          : fill(text.gettingReady, { name: actor })
        : v.phase === "act"
          ? acting
            ? text.actNow
            : fill(text.acting, { name: actor })
          : v.phase === "credit"
            ? acting
              ? text.who
              : fill(text.choosing, { name: actor })
            : v.phase === "reveal"
              ? outcome
              : text.final;
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    // A held card keeps its focus: moving it would hide the word.
    if (!document.activeElement?.closest(".hold-card"))
      heading.current?.focus({ preventScroll: true });
  }, [v.phase]);
  const late = v.phase === "act" && v.duration > 10000 && left > 0 && left <= 10;
  const fresh = v.skips > 0 && (v.phase === "ready" || v.phase === "act");
  const spoken = late
    ? text.tenLeft
    : [
        fresh && `${text.changed}. ${text.categories[v.category]}.`,
        v.phase === "reveal" && v.word && fill(text.word, { word: v.word }) + ".",
        title,
        !!v.duration && fill(text.seconds, { n: Math.round(v.duration / 1000) }),
      ]
        .filter(Boolean)
        .join(" ");
  const card = v.card && (
    <HoldCard
      key={v.phase + v.skips}
      label={text.categories[v.category]}
      line={v.card.word}
      note={text.secret}
      small={v.phase !== "ready"}
    />
  );
  const skip = acting && (v.phase === "ready" || v.phase === "act") && (
    <button
      type="button"
      class="duo-button cha-skip"
      disabled={!can || v.skips >= 2}
      onClick={() => act({ type: "skip", skips: v.skips })}
    >
      {plural(text.change, 2 - v.skips)}
    </button>
  );
  const clock = (
    <div
      class="cha-clock"
      data-late={late}
      aria-hidden="true"
      style={{ "--left": v.duration ? (left * 1000) / v.duration : 0 }}
    >
      <b>{left}</b>
    </div>
  );
  const over = v.phase === "result";
  const standings = [...v.rows].sort((a, b) => b.points - a.points);
  const picking = acting && (v.phase === "credit" || (v.phase === "reveal" && !!v.word));
  return (
    <div
      class="online-board contest charades"
      data-game={v.game}
      data-phase={v.phase}
      data-number={v.number}
      data-actor={acting}
    >
      {!over && (
        <>
          <div class="contest-totals">
            {v.rows.map((r) => (
              <div key={r.seat} data-current={r.seat === v.actor}>
                <p class="sr-only">{plural(text.points, r.points, { name: name(r.seat) })}</p>
                <span aria-hidden="true">{name(r.seat)}</span>
                <b aria-hidden="true">{r.points}</b>
              </div>
            ))}
          </div>
          <div class="cha-line">
            <span>
              {fill(text.turn, { n: v.number, total: v.turns })} ·{" "}
              <b>{text.categories[v.category]}</b>
            </span>
            {!!v.duration && <b role="timer">{fill(text.left, { n: left })}</b>}
          </div>
        </>
      )}
      <div class="cha-main">
        {fresh && (
          <p key={v.skips} class="cha-new">
            {text.changed}
          </p>
        )}
        {v.phase === "reveal" && v.word && (
          <div class="cha-word">
            <span>{text.theWord}</span>
            <strong>{v.word}</strong>
          </div>
        )}
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {v.phase === "ready" &&
          (acting ? (
            <>
              {card}
              <p class="cha-how">{text.rules}</p>
              {skip}
            </>
          ) : (
            clock
          ))}
        {v.phase === "act" && (
          <>
            {clock}
            {acting ? (
              <>
                {card}
                {skip}
              </>
            ) : (
              <p class="cha-aloud">{text.aloud}</p>
            )}
          </>
        )}
        {picking && (
          <>
            <div class="cha-names">
              {v.rows
                .filter((r) => r.seat !== seat)
                .map((r) => (
                  <button
                    key={r.seat}
                    type="button"
                    class="duo-button"
                    aria-label={fill(text.gotIt, { name: name(r.seat) })}
                    aria-pressed={v.guesser === r.seat}
                    disabled={!can}
                    onClick={() => v.guesser !== r.seat && act({ type: "credit", seat: r.seat })}
                  >
                    {name(r.seat)}
                  </button>
                ))}
              {v.phase === "reveal" && (
                <button
                  type="button"
                  class="duo-button"
                  aria-pressed={v.outcome === "missed"}
                  disabled={!can}
                  onClick={() => v.outcome !== "missed" && act({ type: "credit", seat: null })}
                >
                  {text.nobody}
                </button>
              )}
            </div>
            {v.phase === "credit" && (
              <button
                type="button"
                class="duo-button cha-resume"
                disabled={!can}
                onClick={() => act({ type: "resume" })}
              >
                {text.resume}
              </button>
            )}
          </>
        )}
        {v.phase === "reveal" && (
          <>
            {v.rows.some((r) => r.gain) && (
              <div class="cha-gains">
                <span>{text.gain}</span>
                {v.rows
                  .filter((r) => r.gain)
                  .sort((a, b) => b.gain - a.gain)
                  .map((r) => (
                    <p key={r.seat}>
                      <bdi>{name(r.seat)}</bdi>
                      <b>+{r.gain}</b>
                    </p>
                  ))}
              </div>
            )}
            {v.next !== null && <p class="cha-next">{fill(text.next, { name: name(v.next) })}</p>}
          </>
        )}
        {over && (
          <ol class="cha-final">
            {standings.map((r) => (
              <li key={r.seat} data-first={r.points === standings[0]!.points}>
                <bdi>{name(r.seat)}</bdi>
                <b>{r.points}</b>
              </li>
            ))}
          </ol>
        )}
      </div>
      {!playing && <p class="cha-watching">{text.watching}</p>}
      {acting && (v.phase === "ready" || v.phase === "act") && (
        <button
          type="button"
          class="duo-button duo-button--primary cha-action"
          disabled={!can || (v.phase === "act" && !settled)}
          onClick={() => act({ type: v.phase === "ready" ? "begin" : "got" })}
        >
          {v.phase === "ready" ? text.start : text.got}
        </button>
      )}
      <p class="sr-only" role="status">
        {spoken}
      </p>
    </div>
  );
}
