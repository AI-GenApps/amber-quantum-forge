import type { Seat } from "@web-games/two-player-core";
import {
  envidoStake,
  leader,
  nextStake,
  type TrucoAction,
  type TrucoView,
  type Word,
} from "@web-games/two-player-core/games/127-truco";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { DeckCard } from "../../kits/deck40/DeckCard";
import { cardName } from "../../kits/deck40/names";
import { useSettled } from "../../online/party/useSettled";
import { sideName } from "../../shell/seats";
import { sprite } from "../../themes/sprites";
import { Calls } from "./Calls";
import { text } from "./messages";
import { Order } from "./Order";
import { Summary } from "./Summary";
import "./truco.css";
import { callName, cardLabel, happened, isTop, skinOf } from "./words";

type Props = SeatProps<TrucoView, TrucoAction>;

/** How long a call stays over the other side's cards. */
const BUBBLE = 2000;

const back = () => sprite("127-truco", "back");

/** The three tricks: their card above, yours below, and who took each. */
function Tricks({ view, mode }: { view: TrucoView; mode: Props["mode"] }) {
  const { you, table, tricks, vira } = view;
  const skin = skinOf(view);
  const them: Seat = you === "p1" ? "p2" : "p1";
  const slot = (seat: Seat, i: number) => {
    const id = table[seat][i];
    return (
      <span class="tr-slot" data-seat={seat}>
        {id !== undefined && <DeckCard id={id} skin={skin} top={isTop(view, id)} />}
      </span>
    );
  };
  return (
    <div class="tr-table" data-testid="tr-table" data-vira={vira !== null || undefined}>
      {vira !== null && (
        <div class="tr-vira" role="img" aria-label={`${text.vira}: ${cardName(vira, skin)}`}>
          <span data-testid="tr-vira">
            <DeckCard id={vira} skin={skin} />
          </span>
          <small aria-hidden="true">{text.vira}</small>
        </div>
      )}
      {[0, 1, 2].map((i) => {
        const trick = tricks[i];
        const mine = table[you][i],
          theirs = table[them][i];
        const n = i + 1;
        const values = {
          n,
          mine: mine === undefined ? "" : cardLabel(view, mine),
          theirs: theirs === undefined ? "" : cardLabel(view, theirs),
        };
        const first = mine ?? theirs;
        const label = trick
          ? fill(
              trick === "tie" ? text.trickTie : trick === you ? text.trickWon : text.trickLost,
              values,
            )
          : first === undefined
            ? fill(text.trickEmpty, { n })
            : fill(text.trickOpen, { n, card: cardLabel(view, first) });
        const result = !trick ? "" : trick === "tie" ? "tie" : trick === you ? "won" : "lost";
        // The card that led the trick lies under the one that answered it.
        const led = leader(tricks, view.starter, i);
        return (
          <fieldset
            key={i}
            class="tr-trick"
            data-led={led === you ? "you" : "them"}
            aria-label={label}
            title={`${fill(text.trick, { n })} · ${sideName(mode, led)}`}
          >
            {slot(them, i)}
            <span class="tr-result" data-result={result} aria-hidden="true">
              {result === "won" ? "✓" : result === "lost" ? "✕" : result === "tie" ? "=" : ""}
            </span>
            {slot(you, i)}
          </fieldset>
        );
      })}
    </div>
  );
}

export function TrucoSeat(props: Props) {
  const { view, mode, phase, isBot, submit, feel, online } = props;
  const { you, step, raise, value, last } = view;
  const them: Seat = you === "p1" ? "p2" : "p1";
  const playing = view.phase === "play";
  const mine = view.turn === you;
  const enabled = mine && phase === "playing" && !isBot;
  const asked = playing && step !== "play";
  // Brazilian rules: one point from the match, nobody may call.
  const quiet = view.vira !== null && Math.max(view.scores.p1, view.scores.p2) >= view.target - 1;
  const moves = `${view.table.p1.length}.${view.table.p2.length}.${view.chain.length}.${value}`;
  const key = `${view.deal}-${view.phase}-${step}-${view.turn}-${moves}`;
  // Closing the panel counts as a change: its Cancel lies over the action row.
  const [cancelled, cancel] = useState(0);
  const settled = useSettled(`${key}-${cancelled}`);
  const ready = enabled && settled;

  const [picked, pick] = useState<number | "leave" | null>(null);
  const [panel, open] = useState(false);
  const [sheet, show] = useState(false);
  const [note, say] = useState("");
  const close = useCallback(() => {
    open(false);
    pick((was) => (was === "leave" ? null : was));
    cancel((n) => n + 1);
  }, []);
  const choosing = enabled && step === "play";
  const selected =
    choosing && typeof picked === "number" && view.hand.includes(picked) ? picked : null;
  const leaving = choosing && picked === "leave";

  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    // A choice lasts until something happens on the table.
    pick(null);
    open(false);
    say("");
    if (!playing) feel.emit("score");
    else if (last) feel.emit(last.kind === "throw" ? "hit" : "tap");
  }, [key, playing, last, feel]);

  // What the other side just called stays up long enough to read, even if a card follows at once.
  const called = last && last.seat === them && last.kind !== "throw" ? happened(view, mode) : "";
  const [bubble, shout] = useState("");
  useEffect(() => {
    if (called) shout(called);
  }, [called]);
  useEffect(() => {
    if (!bubble) return;
    const timer = setTimeout(() => shout(""), BUBBLE);
    return () => clearTimeout(timer);
  }, [bubble]);
  useEffect(() => {
    if (view.deal) shout("");
  }, [view.deal]);

  const throwCard = (id: number) => {
    if (!ready) return;
    submit({ type: "throw", card: id });
    pick(null);
  };
  const choose = (id: number) => {
    if (!enabled) return;
    if (asked) return say(text.answer);
    if (id === selected) return throwCard(id);
    feel.emit("tap");
    pick(id);
  };
  const call = (word: Word) => {
    if (!ready) return;
    open(false);
    submit({ type: "say", word });
  };

  const counts = last?.kind !== "say" && ["envido", "real", "falta"].includes(last?.word ?? "");
  const status = () => {
    if (note) return note;
    if (step === "eleven")
      return mine ? text.eleven : fill(text.deciding, { name: sideName(mode, view.turn ?? them) });
    const news = happened(view, mode);
    if (!mine) return `${news} ${fill(text.wait, { name: sideName(mode, view.turn ?? them) })}`;
    // A truco that waited while envido was settled is asked again.
    if (step === "truco" && raise && last?.word !== "truco") {
      const name = sideName(mode, raise.by);
      const call = callName(view, "truco", raise.to);
      return `${news} ${fill(text.asks, { name, call })}`;
    }
    if (asked) return news;
    const yours = view.can.length ? text.yours : text.yoursPlay;
    // An envido result is long enough alone.
    return last?.kind === "say" || counts ? news : `${news} ${yours}`;
  };

  const stake =
    step === "envido"
      ? envidoStake(view.chain, view.scores, view.target)
      : step === "eleven"
        ? { yes: nextStake(view.rules, value) ?? value, no: value }
        : { yes: raise?.to ?? 0, no: value };
  const help = () => {
    if (panel) return "";
    if (leaving) return fill(text.helpLeave, { name: sideName(mode, them), n: value });
    if (step === "eleven") return text.noCalls;
    if (quiet) return view.scores.p1 === view.scores.p2 ? text.iron : text.noCalls;
    if (!enabled) return "";
    if (step === "truco") return fill(text.helpAnswer, { n: stake.yes, m: stake.no });
    if (step === "envido") return fill(text.helpEnvidoAnswer, { n: stake.yes, m: stake.no });
    if (selected !== null) return "";
    return view.can.includes("envido") ? text.helpCount : text.helpPick;
  };

  const art = back();
  const left = view.sizes[them];
  const counted = playing && view.mine !== null && !view.tricks.length;
  return (
    <div
      class={`tr${online ? " tr--online" : ""}${playing ? "" : " tr--ended"}${view.phase === "over" ? " tr--over" : ""}`}
      data-testid={`tr-${you}`}
      data-turn={view.turn}
      data-enabled={enabled}
    >
      <div class="tr-rival" data-testid="tr-rival" data-seat={them}>
        <strong class="tr-name">{sideName(mode, them)}</strong>
        <span
          class="tr-backs"
          role="img"
          aria-label={fill(left === 1 ? text.rivalOne : text.rival, {
            name: sideName(mode, them),
            n: left,
          })}
        >
          {playing &&
            Array.from({ length: left }, (_, i) => (
              <span key={i}>
                <DeckCard skin={skinOf(view)} {...(art ? { back: art } : {})} />
              </span>
            ))}
        </span>
        {view.starter === them && <span class="tr-first">{text.first}</span>}
        <span class="tr-deal">{fill(text.deal, { n: view.deal })}</span>
        {bubble && playing && (
          <span class="tr-bubble" aria-hidden="true">
            {bubble}
          </span>
        )}
      </div>
      <Tricks view={view} mode={mode} />
      <div class="tr-value">
        <p>
          <strong data-testid="tr-value">{plural(text.value, value)}</strong>
          <span>{fill(text.target, { n: view.target })}</span>
        </p>
        <button
          type="button"
          class="duo-button tr-order"
          data-testid="tr-order"
          aria-label={text.order}
          onClick={() => show(true)}
        >
          ?
        </button>
      </div>
      {playing ? (
        <>
          <p class="tr-status" aria-live="polite" data-testid="tr-status" data-long={counts}>
            {status()}
          </p>
          <p class="tr-help">{help()}</p>
          <div class="tr-actions">
            {panel && enabled && (
              <Calls view={view} words={view.can} onPick={call} onClose={close} />
            )}
            {enabled && asked && (
              <>
                <button
                  type="button"
                  class="duo-button tr-button"
                  data-testid="tr-refuse"
                  disabled={!settled}
                  onClick={() => submit({ type: "reply", yes: false })}
                >
                  {fill(text.refuse, { n: stake.no })}
                </button>
                {view.can.length > 0 && (
                  <button
                    type="button"
                    class="duo-button tr-button"
                    data-testid="tr-raise"
                    disabled={!settled}
                    onClick={() => open(true)}
                  >
                    {text.raise}
                  </button>
                )}
                <button
                  type="button"
                  class="duo-button duo-button--primary tr-button"
                  data-testid="tr-accept"
                  disabled={!settled}
                  onClick={() => submit({ type: "reply", yes: true })}
                >
                  {fill(text.accept, { n: stake.yes })}
                </button>
              </>
            )}
            {enabled && !asked && (
              <>
                <button
                  type="button"
                  class="duo-button tr-button"
                  data-testid="tr-leave"
                  disabled={!settled}
                  aria-pressed={leaving}
                  onClick={() => {
                    if (leaving) return submit({ type: "leave" });
                    feel.emit("tap");
                    pick("leave");
                  }}
                >
                  {text.leave}
                </button>
                {view.can.length > 0 && (
                  <button
                    type="button"
                    class="duo-button tr-button"
                    data-testid="tr-call"
                    disabled={!settled}
                    onClick={() => open(true)}
                  >
                    {text.call}
                  </button>
                )}
                <button
                  type="button"
                  class="duo-button duo-button--primary tr-button"
                  data-testid="tr-play"
                  disabled={!settled || selected === null}
                  onClick={() => selected !== null && throwCard(selected)}
                >
                  {text.playCard}
                </button>
              </>
            )}
          </div>
          <fieldset class="tr-hand" aria-label={text.hand}>
            {view.starter === you && <span class="tr-first tr-first--you">{text.first}</span>}
            {view.hand.map((id) => (
              <button
                key={id}
                type="button"
                class="tr-card"
                data-testid={`tr-card-${id}`}
                aria-label={cardLabel(view, id)}
                aria-pressed={id === selected}
                aria-disabled={!enabled || asked}
                onClick={() => choose(id)}
              >
                <DeckCard id={id} skin={skinOf(view)} top={isTop(view, id)} />
              </button>
            ))}
            {counted && (
              <span
                class="tr-count"
                role="img"
                aria-label={fill(text.count, { n: view.mine ?? 0 })}
              >
                <small>{text.envido}</small>
                <strong>{view.mine}</strong>
              </span>
            )}
          </fieldset>
        </>
      ) : (
        <Summary view={view} mode={mode} submit={submit} enabled={ready && !isBot} />
      )}
      {sheet && <Order view={view} onClose={() => show(false)} />}
    </div>
  );
}
