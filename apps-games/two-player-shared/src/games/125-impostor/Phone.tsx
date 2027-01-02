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
import "./impostor.css";

export type ImpostorView = Extract<ContestView, { game: "impostor" }>;
type Action =
  | { type: "seen" }
  | { type: "said"; step: number }
  | { type: "vote"; seat: number }
  | { type: "name"; option: number };

export function Phone({
  view: v,
  name,
  seat,
  send,
}: {
  view: ImpostorView;
  name: (n: number) => string;
  seat: number | undefined;
  send: ((action: Action & { round: number }) => boolean) | undefined;
}) {
  const { feel } = useServices();
  useAwake();
  const me = v.rows.find((r) => r.seat === seat);
  const players = v.rows.length;
  const [pick, choose] = useState<number>();
  const [sending, wait] = useState(false);
  const timer = useRef(0);
  useEffect(() => {
    clearTimeout(timer.current);
    wait(false);
    return () => clearTimeout(timer.current);
  }, [v, !send]);
  function act(action: Action) {
    if (!send?.({ ...action, round: v.round })) return;
    feel.emit("tap");
    wait(true);
    timer.current = window.setTimeout(() => wait(false), 3000);
  }
  const can = !!me && !!send && !sending;
  const left = useLeft(v);
  // Done takes the place of Ready, and must not skip a first clue.
  const settled = useSettled(`${v.phase} ${v.speaker} ${v.lap}`);
  const guesser = v.impostor === seat;
  const title =
    v.phase === "waiting"
      ? text.waiting
      : v.phase === "look"
        ? me
          ? text.look
          : text.looking
        : v.phase === "clues"
          ? v.speaker === seat
            ? text.yourClue
            : fill(text.speaking, { name: name(v.speaker!) })
          : v.phase === "vote"
            ? text.who
            : v.phase === "guess"
              ? guesser
                ? text.pick
                : fill(text.picking, { name: name(v.impostor!) })
              : guesser
                ? text.wasYou
                : fill(text.was, { name: name(v.impostor!) });
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    // A held card keeps its focus: moving it would hide the word.
    if (!document.activeElement?.closest(".hold-card"))
      heading.current?.focus({ preventScroll: true });
  }, [v.phase, v.speaker]);
  const late = v.duration > 10000 && left > 0 && left <= 10;
  const over = v.phase === "reveal" || v.phase === "result";
  const spoken = late
    ? text.tenLeft
    : [
        title + (over ? "." : ""),
        over && fill(text.word, { word: v.word! }) + ".",
        over && text[v.outcome!],
        !!v.duration && fill(text.seconds, { n: Math.round(v.duration / 1000) }),
      ]
        .filter(Boolean)
        .join(" ");
  const card = v.card && (
    <HoldCard
      key={v.phase}
      label={text.categories[v.category]}
      line={v.card.word ?? text.impostor}
      note={text.secret}
      small={v.phase !== "look"}
    />
  );
  const first = (v.round - 1) % players;
  const standings = over ? [...v.rows].sort((a, b) => b.points - a.points) : v.rows;
  return (
    <div
      class="online-board contest impostor"
      data-game={v.game}
      data-phase={v.phase}
      data-round={v.round}
    >
      <div class="contest-totals">
        {standings.map((r) => {
          const ready = v.phase === "look" && r.seen;
          const voted = v.phase === "vote" && r.voted;
          return (
            <div
              key={r.seat}
              data-current={
                v.phase === "clues"
                  ? r.seat === v.speaker
                  : over
                    ? r.seat === v.impostor
                    : ready || voted
              }
            >
              <p class="sr-only">
                {[
                  plural(text.points, r.points, { name: name(r.seat) }),
                  ready ? text.isReady : voted ? text.hasVoted : "",
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>
              <span aria-hidden="true">{name(r.seat)}</span>
              <b aria-hidden="true">{r.points}</b>
              <i aria-hidden="true">{ready || voted ? "✓" : ""}</i>
            </div>
          );
        })}
      </div>
      <div class="imp-line">
        <span>
          {fill(text.round, { n: v.round, total: v.rounds })} · <b>{text.categories[v.category]}</b>
        </span>
        {!!v.duration && <b role="timer">{fill(text.left, { n: left })}</b>}
      </div>
      <div class="imp-main">
        {over && (
          <div class="imp-word">
            <span>{text.theWord}</span>
            <strong>{v.word}</strong>
          </div>
        )}
        <h2 ref={heading} tabIndex={-1}>
          {title}
        </h2>
        {v.phase === "look" && (
          <>
            {card}
            {v.card && <p class="imp-how">{text.how}</p>}
          </>
        )}
        {v.phase === "clues" && (
          <>
            <p>{fill(text.lap, { n: v.lap! })}</p>
            <ol class="imp-order">
              {v.rows.map((_, i) => {
                const r = v.rows[(first + i) % players]!;
                return (
                  <li key={r.seat} aria-current={r.seat === v.speaker ? "step" : undefined}>
                    {name(r.seat)}
                  </li>
                );
              })}
            </ol>
            {card}
          </>
        )}
        {v.phase === "vote" && (
          <>
            {me && (
              <div class="imp-options">
                {v.rows
                  .filter((r) => r.seat !== seat)
                  .map((r) => (
                    <button
                      key={r.seat}
                      type="button"
                      class="duo-button"
                      aria-label={fill(text.voteFor, { name: name(r.seat) })}
                      aria-pressed={(v.mine ?? pick) === r.seat}
                      disabled={!can || v.mine !== null}
                      onClick={() => choose(r.seat)}
                    >
                      {name(r.seat)}
                    </button>
                  ))}
              </div>
            )}
            <p>{fill(text.voted, { n: v.rows.filter((r) => r.voted).length, total: players })}</p>
            {card}
          </>
        )}
        {v.phase === "guess" && !!v.options.length && (
          <div class="imp-options imp-words">
            {v.options.map((option, i) => (
              <button
                key={option}
                type="button"
                class="duo-button"
                disabled={!can}
                onClick={() => act({ type: "name", option: i })}
              >
                {option}
              </button>
            ))}
          </div>
        )}
        {over && (
          <>
            <p class="imp-outcome">{text[v.outcome!]}</p>
            <table class="imp-votes">
              <thead>
                <tr>
                  <th scope="col">{text.votes}</th>
                  <th scope="col">{text.gain}</th>
                </tr>
              </thead>
              <tbody>
                {v.rows.map((r) => (
                  <tr key={r.seat} data-hit={r.vote === v.impostor}>
                    <td>
                      <bdi>{name(r.seat)}</bdi> <span aria-hidden="true">→</span>{" "}
                      <bdi>{r.vote === null ? text.noVote : name(r.vote)}</bdi>
                    </td>
                    <td>+{r.gain}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
      {!me && <p class="imp-watching">{text.watching}</p>}
      {me && v.phase === "look" && (
        <button
          type="button"
          class="duo-button duo-button--primary imp-action"
          disabled={!can || me.seen}
          onClick={() => act({ type: "seen" })}
        >
          {text.ready}
          {me.seen ? " ✓" : ""}
        </button>
      )}
      {me && v.phase === "clues" && (
        <button
          type="button"
          class="duo-button duo-button--primary imp-action"
          disabled={!can || v.speaker !== seat || !settled}
          onClick={() =>
            act({
              type: "said",
              step:
                (v.lap! - 1) * players +
                ((v.seats.indexOf(v.speaker!) - first + players) % players),
            })
          }
        >
          {v.speaker === seat ? text.done : text.listen}
        </button>
      )}
      {me && v.phase === "vote" && (
        <button
          type="button"
          class="duo-button duo-button--primary imp-action"
          disabled={!can || v.mine !== null || pick === undefined}
          onClick={() => act({ type: "vote", seat: pick! })}
        >
          {text.vote}
          {v.mine !== null ? " ✓" : ""}
        </button>
      )}
      <p class="sr-only" role="status">
        {spoken}
      </p>
    </div>
  );
}
