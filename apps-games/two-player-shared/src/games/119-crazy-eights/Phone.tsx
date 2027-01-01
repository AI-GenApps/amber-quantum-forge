import { rank } from "@web-games/two-player-core/kits/card";
import { matchesEight } from "@web-games/two-player-core/room";
import { useEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { Card } from "../../kits/card/Card";
import type { PlayProps } from "../../online/party/contest/display";
import { useServices } from "../../shell/services";
import { type EightsView, label, lastMove } from "./display";
import { text } from "./messages";
import { Piles } from "./Piles";
import "./phone.css";

export function Phone({
  view: v,
  name,
  seq,
  send,
  message,
}: PlayProps<EightsView> & { name: (seat: number) => string; message: string }) {
  const { feel } = useServices();
  const [choice, choose] = useState<{ seq: number; card: number } | null>(null);
  const [failed, fail] = useState<number | null>(null);
  const wild = send && choice?.seq === seq ? choice.card : null;
  const prior = useRef(seq);
  const submitted = useRef({ seq: -1, until: 0 });
  useEffect(() => {
    if (seq > prior.current && v.last) feel.emit(v.last.type === "play" ? "score" : "tap");
    prior.current = seq;
  }, [seq, feel, v.last]);
  function submit(action: unknown) {
    if (!send || (submitted.current.seq === seq && performance.now() < submitted.current.until))
      return;
    if (send(action)) {
      submitted.current = { seq, until: performance.now() + 1000 };
      choose(null);
      fail(null);
    } else fail(seq);
  }
  const drew = v.drawn !== null;
  const prompt =
    failed === seq && send
      ? text.notSent
      : wild !== null
        ? text.chooseSuit
        : drew
          ? fill(text.drew, { card: label(v.drawn!) })
          : message;
  return (
    <div
      class="online-board contest eights"
      data-game={v.game}
      data-acting={!!send}
      data-seq={seq}
      data-turn={v.turn}
    >
      <div class="contest-totals">
        {v.rows.map((p) => (
          <div
            key={p.seat}
            data-current={p.seat === v.turn}
            data-last={v.turn !== null && p.count === 1}
          >
            <span>{name(p.seat)}</span>
            <b>{p.count}</b>
            {p.value !== null ? (
              <small> {plural(text.points, p.value)}</small>
            ) : (
              p.count === 1 && <small> {text.last}</small>
            )}
          </div>
        ))}
      </div>
      <strong role="status">{prompt}</strong>
      <Piles view={v} />
      <small>{lastMove(v, name)}</small>
      {wild !== null ? (
        <div class="ce-picker">
          {text.suits.map((name, suit) => (
            <button
              type="button"
              key={name}
              onClick={() => submit({ type: "play", card: wild, suit })}
            >
              <i>{"♠♥♦♣"[suit]}</i>
              {name}
            </button>
          ))}
          <button
            type="button"
            data-back-action=""
            onClick={() => {
              choose(null);
              fail(null);
            }}
          >
            {text.back}
          </button>
        </div>
      ) : (
        v.hand && (
          <>
            <div class="ce-hand" data-large={v.hand.length > 10}>
              {v.hand.map((card) => {
                const enabled = !!send && matchesEight(v, card);
                return (
                  <button
                    key={card}
                    type="button"
                    disabled={!enabled}
                    aria-label={label(card)}
                    data-card={card}
                    data-wild={rank(card) === 8}
                    data-new={card === v.drawn}
                    onClick={() =>
                      rank(card) === 8 ? choose({ seq, card }) : submit({ type: "play", card })
                    }
                  >
                    <Card id={card} />
                  </button>
                );
              })}
            </div>
            {v.turn !== null && (
              <div class="ce-actions">
                <button
                  type="button"
                  disabled={!send || drew || !v.stock}
                  onClick={() => submit({ type: "draw" })}
                >
                  {text.draw}
                </button>
                <button
                  type="button"
                  disabled={!send || (!drew && !!v.stock)}
                  onClick={() => submit({ type: "pass" })}
                >
                  {text.pass}
                </button>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
