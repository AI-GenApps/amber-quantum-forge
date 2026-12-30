import { players } from "@repo/duo-protocol/party";
import type { TableView } from "@repo/duo-protocol/table";
import { lazy, Suspense } from "preact/compat";
import { useEffect, useState } from "preact/hooks";
import type { GameModule } from "../../catalog";
import { StatusView } from "../../shell/StatusView";
import { useServices } from "../../shell/services";
import { Board } from "../Board";
import type { Session } from "./session";
import "./table.css";

const ContestScreen = lazy(() => import("./contest/Screen").then((m) => ({ default: m.Screen })));
function Cards({ cards }: { cards: number[] }) {
  return (
    <span class="hand">
      {cards.map((c) => (
        <b key={c} data-red={c >= 13 && c < 39}>
          {["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"][c % 13]}
          {"♠♥♦♣"[Math.floor(c / 13)]}
        </b>
      ))}
    </span>
  );
}
export function TableScreen({
  session: s,
  table: t,
  first = s.players[0]?.seat,
}: {
  session: Session;
  table: TableView;
  first?: number;
}) {
  const { games } = useServices();
  const [module, set] = useState<GameModule>();
  const [failed, fail] = useState(false);
  const [amount, raise] = useState(0);
  useEffect(() => {
    let live = true;
    if (t.game !== "poker" && !("game" in t.view))
      void games
        .find((g) => g.slug === t.game)
        ?.load?.()
        .then((m) => {
          if (live) set(m.game);
        })
        .catch(() => {
          if (live) fail(true);
        });
    return () => {
      live = false;
    };
  }, [games, t.game]);
  const seat = s.me?.seat;
  const name = (n: number) => {
    const profile = s.group.summary.cards.find((c) => c.seat === n)?.profile;
    return profile?.name && profile.name !== "Player" ? profile.name : players[n - 1];
  };
  const v = t.view;
  if ("game" in v)
    return (
      <Suspense fallback={<p>Loading game…</p>}>
        <ContestScreen key={s.roster?.generation} session={s} view={v} seq={t.seq} />
      </Suspense>
    );
  const bet = "bet" in v ? v.bet : null;
  const chips = bet ? Math.min(bet.max, Math.max(bet.min, amount)) : 0;
  return (
    <>
      {import.meta.env.VITE_DUO_MOBILE !== "true" && "board" in v && "pot" in v ? (
        <div class="holdem">
          <div class="pot">
            <strong>Pot · {v.pot}</strong>
            <div>{v.board.length ? <Cards cards={v.board} /> : "Before the flop"}</div>
          </div>
          <div class="bets">
            {v.players.map((p) => (
              <div key={p.seat} class="bet-row" data-turn={p.seat === t.turn}>
                <span>
                  {p.seat === seat ? "You" : name(p.seat)}
                  <small>
                    {p.chips} chips ·{" "}
                    {p.folded ? "Folded" : p.won ? "Won " + p.won : "In " + p.paid}
                  </small>
                </span>
                {p.cards.length ? <Cards cards={p.cards} /> : <span title="Hidden cards">◆ ◆</span>}
              </div>
            ))}
          </div>
          {bet && s.roster?.phase === "playing" && (
            <div class="bet-actions" inert={s.retrying || !!s.error}>
              <div class="party-row">
                <button type="button" class="duo-button" onClick={() => s.move("fold")}>
                  Fold
                </button>
                <button
                  type="button"
                  class="duo-button duo-button--primary"
                  onClick={() => s.move("call")}
                >
                  {bet.call ? "Call " + bet.call : "Check"}
                </button>
              </div>
              {bet.canRaise && (
                <div class="party-row">
                  <input
                    type="range"
                    aria-label="Raise amount"
                    min={bet.min}
                    max={bet.max}
                    value={chips}
                    onInput={(e) => raise(e.currentTarget.valueAsNumber)}
                  />
                  <button type="button" class="duo-button" onClick={() => s.move(chips)}>
                    Raise to {chips}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      ) : failed ? (
        <p role="alert">Couldn’t load the board. Reload to reconnect.</p>
      ) : module ? (
        <Board
          frozen={s.retrying || !!s.error || s.roster?.phase !== "playing"}
          match={{
            game: module,
            seat: seat === first ? "p1" : "p2",
            slug: t.game,
            submit: (a) => s.move(a),
            state: {
              phase: t.turn === null ? "match-end" : "playing",
              scores:
                "pairs" in v
                  ? v.pairs
                  : {
                      p1: Number(t.winner === first),
                      p2: Number(!!t.winner && t.winner !== first),
                    },
              countdown: 0,
              view:
                "position" in v
                  ? {
                      ...v,
                      keys: Array(v.plies).fill(""),
                      hashes: [],
                      position: {
                        ...v.position,
                        board: Uint8Array.from(v.position.board),
                        kings: Int8Array.from(v.position.kings),
                        rooks: Int8Array.from(v.position.rooks),
                      },
                    }
                  : v,
            },
          }}
        />
      ) : (
        <StatusView label="Loading board" detail="Syncing match state…" />
      )}
    </>
  );
}
