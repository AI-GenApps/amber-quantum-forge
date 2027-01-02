import type { Seat } from "@web-games/two-player-core";
import {
  bestGroups,
  LIMIT,
  type RummyAction,
  type RummyView,
} from "@web-games/two-player-core/games/128-rummy";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { DeckCard } from "../../kits/deck40/DeckCard";
import { cardName } from "../../kits/deck40/names";
import { dealText } from "../../kits/messages/deal";
import { useSettled } from "../../online/party/useSettled";
import { sideName, sideText } from "../../shell/seats";
import { sprite } from "../../themes/sprites";
import { Hand } from "./Hand";
import { text } from "./messages";
import "./rummy.css";
import { Summary } from "./Summary";
import { skin } from "./skin";
import { arrange, bySuit, closer } from "./sort";

type Props = SeatProps<RummyView, RummyAction>;

/** Kept while the app is open: a way of looking at a hand, which no one else sees. */
let suits = false;

export function RummySeat(props: Props) {
  const { view, mode, phase, isBot, submit, feel, online } = props;
  const { you, step, last, hand, canClose } = view;
  const them: Seat = you === "p1" ? "p2" : "p1";
  const playing = view.phase === "play";
  const mine = view.turn === you;
  const enabled = mine && phase === "playing" && !isBot;
  const dropping = enabled && playing && step === "drop";
  const key = `${view.deal}-${view.phase}-${step}-${view.turn}-${view.turns}`;

  const [picked, pick] = useState<number | null>(null);
  const [asking, ask] = useState(false);
  const [note, say] = useState("");
  const [bySuits, order] = useState(suits);
  const settled = useSettled(`${key}-${asking}`);
  const ready = enabled && settled;
  const selected = dropping && picked !== null && hand.includes(picked) ? picked : null;

  const seen = useRef({ key, renewed: view.renewed });
  useEffect(() => {
    if (seen.current.key === key) return;
    const renewed = view.renewed && !seen.current.renewed;
    seen.current = { key, renewed: view.renewed };
    // A choice lasts until something happens on the table.
    pick(null);
    ask(false);
    say(renewed ? text.renewed : "");
    if (!playing) feel.emit("score");
    else if (last) feel.emit(last.kind === "drop" ? "hit" : "tap");
  }, [key, playing, last, feel, view.renewed]);

  const face = skin();
  const name = (id: number) => cardName(id, face);
  const art = sprite("128-rummy", "back");
  const back = <DeckCard skin={face} {...(art ? { back: art } : {})} />;
  const shown = arrange(hand);
  const drawn = dropping ? hand.at(-1) : undefined;
  // With eight cards, the points are those of the seven you would keep.
  const eight = hand.length > 7;
  const points =
    eight && selected !== null
      ? bestGroups(hand.filter((id) => id !== selected)).points
      : shown.points;

  const choose = (id: number) => {
    if (!dropping) return;
    feel.emit("tap");
    ask(false);
    if (id === view.taken) return say(text.just);
    say("");
    pick(id === selected ? null : id);
  };
  const card = (id: number, group: "inRun" | "inSet" | "isLoose") => (
    <span key={id} class="rm-slot">
      <button
        type="button"
        class="rm-card"
        data-testid={`rm-card-${id}`}
        data-closes={canClose.includes(id) || undefined}
        data-taken={(step === "drop" && id === view.taken) || undefined}
        aria-label={fill(text[group], { card: name(id) })}
        aria-pressed={id === selected}
        aria-disabled={!dropping || id === view.taken}
        onClick={() => choose(id)}
      >
        <DeckCard id={id} skin={face} />
        {id === drawn && <span class="rm-new" aria-hidden="true" />}
      </button>
    </span>
  );

  const close = () => {
    if (!ready || !canClose.length) return;
    if (selected !== null && canClose.includes(selected))
      return submit({ type: "close", card: selected });
    // The app's choice of card is asked once more before it goes down.
    feel.emit("tap");
    say("");
    pick(closer(hand, canClose));
    ask(true);
  };

  const news = () => {
    if (!last) return "";
    const { seat, kind, card: which } = last;
    const who = (own: string, other: string) =>
      fill(sideText(mode, seat, own, other), {
        card: which === null ? "" : name(which),
      });
    if (kind === "stock") return who(text.youTookStock, text.tookStock);
    if (kind === "pile") return who(text.youTook, text.took);
    return who(text.youDropped, text.dropped);
  };
  const status = () => {
    if (note) return note;
    if (!mine) return `${news()} ${fill(text.wait, { name: sideName(mode, view.turn ?? them) })}`;
    if (step === "drop") return text.choose;
    return last && last.seat === them ? `${news()} ${text.take}` : text.take;
  };

  const known = bySuit(view.known);
  const hidden = view.sizes[them] - known.length;
  const top = view.pile.at(-1);
  const taking = ready && playing && step === "take";
  return (
    <div
      class={`rm${online ? " rm--online" : ""}${playing ? "" : " rm--ended"}${view.phase === "over" ? " rm--over" : ""}`}
      data-testid={`rm-${you}`}
      data-turn={view.turn}
      data-enabled={enabled}
    >
      {playing ? (
        <>
          <div class="rm-rival" data-testid="rm-rival" data-seat={them}>
            <strong class="rm-name">{sideName(mode, them)}</strong>
            <span
              class="rm-backs"
              role="img"
              aria-label={plural(text.rival, view.sizes[them], { name: sideName(mode, them) })}
            >
              {Array.from({ length: hidden }, (_, i) => (
                <span key={i}>{back}</span>
              ))}
            </span>
            {known.length > 0 && (
              <fieldset
                class="rm-known"
                aria-label={fill(text.known, { name: sideName(mode, them) })}
              >
                <span class="rm-known__cards">
                  {known.map((id) => (
                    <span key={id} role="img" aria-label={name(id)}>
                      <DeckCard id={id} skin={face} />
                    </span>
                  ))}
                </span>
                <small aria-hidden="true">{text.takenTag}</small>
              </fieldset>
            )}
            <span class="rm-deal">{fill(dealText.deal, { n: view.deal })}</span>
          </div>
          <div class="rm-table">
            <button
              type="button"
              class="rm-heap"
              data-testid="rm-stock"
              aria-label={fill(text.takeStock, { n: view.stock })}
              disabled={!taking}
              onClick={() => submit({ type: "take", from: "stock" })}
            >
              <span class="rm-heap__card rm-heap__card--stock">
                {(view.stock > 0 || !view.renewed) && back}
              </span>
              <small>{fill(text.stock, { n: view.stock })}</small>
            </button>
            <button
              type="button"
              class="rm-heap"
              data-testid="rm-pile"
              aria-label={
                top === undefined ? text.emptyPile : fill(text.takePile, { card: name(top) })
              }
              disabled={!taking || top === undefined}
              onClick={() => submit({ type: "take", from: "pile" })}
            >
              <span class="rm-heap__card">
                {top !== undefined && <DeckCard id={top} skin={face} />}
              </span>
              <small>{text.pile}</small>
            </button>
          </div>
          <p class="rm-status" aria-live="polite" data-testid="rm-status">
            {status()}
          </p>
          <div class="rm-info">
            <p data-testid="rm-loose">
              <strong>{plural(eight ? text.after : text.loose, points)}</strong>{" "}
              {view.turns < 2 ? text.early : fill(text.limit, { n: LIMIT })}
            </p>
            <button
              type="button"
              class="duo-button rm-sort"
              data-testid="rm-sort"
              onClick={() => {
                suits = !bySuits;
                order(suits);
              }}
            >
              {bySuits ? text.bySuit : text.byGroup}
            </button>
          </div>
          <fieldset class="rm-hand" aria-label={text.hand}>
            {bySuits ? (
              <div class="rm-row rm-row--all">
                <span class="rm-cards">
                  {bySuit(hand).map((id) =>
                    card(
                      id,
                      shown.loose.includes(id)
                        ? "isLoose"
                        : shown.groups.some((g) => g.includes(id) && g[1]! - g[0]! === 1)
                          ? "inRun"
                          : "inSet",
                    ),
                  )}
                </span>
              </div>
            ) : (
              <>
                <div class="rm-row">
                  {shown.groups.length ? (
                    <Hand groups={shown.groups} card={card} />
                  ) : (
                    <p class="rm-empty">{text.noGroups}</p>
                  )}
                </div>
                <div class="rm-row">
                  <span class="rm-cards">{shown.loose.map((id) => card(id, "isLoose"))}</span>
                </div>
              </>
            )}
          </fieldset>
          <div class="rm-actions">
            {enabled && step === "drop" && (
              <>
                <button
                  type="button"
                  class="duo-button rm-button"
                  data-testid="rm-drop"
                  disabled={!settled || selected === null}
                  onClick={() => selected !== null && submit({ type: "drop", card: selected })}
                >
                  {text.drop}
                </button>
                <button
                  type="button"
                  class={`duo-button rm-button${canClose.length ? " duo-button--primary" : ""}`}
                  data-testid="rm-close"
                  disabled={!settled || !canClose.length}
                  onClick={close}
                >
                  {asking && selected !== null
                    ? fill(text.closeWith, { card: name(selected) })
                    : text.close}
                </button>
              </>
            )}
          </div>
        </>
      ) : (
        <Summary view={view} mode={mode} submit={submit} enabled={ready && !isBot} />
      )}
    </div>
  );
}
