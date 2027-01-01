import { otherSeat, type Seat } from "@web-games/two-player-core";
import {
  type DominoesAction,
  type DominoesView,
  type End,
  ends,
  lays,
  openEnds,
} from "@web-games/two-player-core/games/122-dominoes";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SeatProps } from "../../catalog";
import { fill } from "../../i18n";
import { dealText } from "../../kits/messages/deal";
import { seatText } from "../../shell/messages/seats";
import { sideName } from "../../shell/seats";
import { Chain } from "./Chain";
import { text } from "./messages";
import { Back, Tile } from "./Tile";
import "./dominoes.css";

type Props = SeatProps<DominoesView, DominoesAction>;

const tileName = (tile: number) => fill(text.tile, { a: ends(tile)[0], b: ends(tile)[1] });

/** One deal's end: both hands face up and what they were worth. */
function Summary({ view, mode, submit, enabled }: Props & { enabled: boolean }) {
  const { result, you } = view;
  const row = (seat: Seat, hand: readonly number[]) => (
    <div class="dom-shown" data-seat={seat}>
      <p>
        <span>{sideName(mode, seat)}</span>
        <small>{dealText.left}</small>
        <strong data-testid={`dom-pips-${seat}`}>{result?.pips[seat]}</strong>
      </p>
      <div class="dom-shown__tiles">
        {hand.map((tile) => (
          <span key={tile} role="img" aria-label={tileName(tile)}>
            <Tile top={ends(tile)[0]} bottom={ends(tile)[1]} />
          </span>
        ))}
      </div>
    </div>
  );
  return (
    <div
      class={`dom-summary${view.phase === "over" ? " dom-summary--over" : ""}`}
      data-testid="dom-summary"
    >
      {row(otherSeat(you), view.rival ?? [])}
      <div class="dom-verdict" role="status">
        {view.phase === "summary" && result && (
          <>
            {result.reason === "blocked" && <small>{text.blocked}</small>}
            <strong>
              {result.winner
                ? fill(dealText.scored, {
                    name: sideName(mode, result.winner),
                    n: result.points,
                  })
                : dealText.equal}
            </strong>
          </>
        )}
      </div>
      {row(you, view.hand)}
      <div class="dom-actions">
        {view.phase !== "summary" ? null : view.turn === you ? (
          <button
            type="button"
            class="duo-button duo-button--primary dom-button"
            data-testid="dom-next"
            disabled={!enabled}
            onClick={() => submit({ type: "next" })}
          >
            {dealText.next}
          </button>
        ) : (
          <p class="dom-status">
            {fill(dealText.waiting, { name: sideName(mode, otherSeat(you)) })}
          </p>
        )}
      </div>
    </div>
  );
}

export function DominoesSeat(props: Props) {
  const { view, mode, phase, isBot, submit, feel, online } = props;
  const { you } = view;
  const them = otherSeat(you);
  const mine = view.turn === you;
  const enabled = mine && phase === "playing" && !isBot;
  const playing = view.phase === "play";
  const moves = playing ? lays(view.hand, view.chain) : [];
  const [picked, pick] = useState<number | null>(null);
  const fits = moves.filter((move) => move.tile === picked);
  const selected = enabled && fits.length ? picked : null;
  const open = openEnds(view.chain);

  // A choice lasts one turn.
  useEffect(() => {
    if (!mine) pick(null);
  }, [mine]);

  const { last } = view;
  const key = `${view.deal}/${view.chain.length}/${view.stock}/${view.phase}/${last?.kind}${last?.seat}`;
  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (!playing) feel.emit("score");
    else if (last) feel.emit(last.kind === "lay" ? "hit" : "tap");
  }, [key, playing, last, feel]);

  const play = (end: End) => {
    if (selected === null) return;
    submit({ type: "lay", tile: selected, end });
    pick(null);
  };
  const choose = (tile: number) => {
    if (!enabled) return;
    const options = moves.filter((move) => move.tile === tile);
    if (!options.length) return feel.emit("miss");
    if (tile === selected && options.length === 1) return play((options[0] as { end: End }).end);
    feel.emit("tap");
    pick(tile);
  };

  const theirs = last?.seat === them ? last.kind : null;
  const name = sideName(mode, them);
  const status = !playing
    ? ""
    : mine && !moves.length
      ? view.stock
        ? text.mustDraw
        : text.mustPass
      : theirs === "draw" || theirs === "pass"
        ? fill(theirs === "draw" ? text.drew : text.passed, { name })
        : mine
          ? seatText.yourTurn
          : fill(seatText.turnOf, { name });

  return (
    <div
      class={`dom${online ? " dom--online" : ""}`}
      data-testid={`dom-${you}`}
      data-turn={view.turn}
      data-enabled={enabled}
    >
      <div class="dom-rival" data-testid="dom-rival" data-seat={them}>
        <div
          class="dom-backs"
          role="img"
          aria-label={fill(text.rival, { name, n: view.sizes[them] })}
        >
          {playing &&
            Array.from({ length: Math.min(view.sizes[them], 12) }, (_, i) => <Back key={i} />)}
          {playing && <strong>{view.sizes[them]}</strong>}
        </div>
        <span class="dom-deal">{fill(dealText.deal, { n: view.deal })}</span>
      </div>
      {playing ? (
        <>
          <Chain
            chain={view.chain}
            opening={view.opening}
            last={last?.tile ?? null}
            aim={selected === null || !open ? [] : fits.map((move) => move.end)}
            onEnd={play}
          />
          <p class="dom-status" aria-live="polite">
            {status}
          </p>
          <div class="dom-actions">
            {selected !== null ? (
              fits.length > 1 && open ? (
                fits.map(({ end }) => (
                  <button
                    key={end}
                    type="button"
                    class="duo-button duo-button--primary dom-button"
                    data-testid={`dom-${end}`}
                    onClick={() => play(end)}
                  >
                    {fill(text[end], { n: open[end === "left" ? 0 : 1] })}
                  </button>
                ))
              ) : (
                <button
                  type="button"
                  class="duo-button duo-button--primary dom-button"
                  data-testid="dom-play"
                  onClick={() => play((fits[0] as { end: End }).end)}
                >
                  {text.play}
                </button>
              )
            ) : enabled && !moves.length ? (
              <button
                type="button"
                class="duo-button duo-button--primary dom-button"
                data-testid={view.stock ? "dom-draw" : "dom-pass"}
                onClick={() => submit({ type: view.stock ? "draw" : "pass" })}
              >
                {view.stock ? fill(text.draw, { n: view.stock }) : text.pass}
              </button>
            ) : null}
          </div>
          <fieldset
            class={`dom-hand${view.hand.length > 14 ? " dom-hand--many" : ""}`}
            aria-label={text.hand}
          >
            {view.hand.map((tile) => {
              const fitting = moves.some((move) => move.tile === tile);
              return (
                <button
                  key={tile}
                  type="button"
                  class="dom-tile"
                  data-testid={`dom-tile-${tile}`}
                  aria-label={tileName(tile)}
                  aria-pressed={tile === selected}
                  aria-disabled={!fitting}
                  data-dim={enabled && !fitting}
                  onClick={() => choose(tile)}
                >
                  <Tile top={ends(tile)[0]} bottom={ends(tile)[1]} />
                </button>
              );
            })}
          </fieldset>
        </>
      ) : (
        <Summary {...props} enabled={phase === "playing" && !isBot} />
      )}
    </div>
  );
}
