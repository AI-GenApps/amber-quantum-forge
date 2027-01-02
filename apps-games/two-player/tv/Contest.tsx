import type { TvFrame } from "@repo/duo-protocol/tv";
import { bonusSubtotal, CLASSIC_SHEET } from "@web-games/two-player-core/games/10-dice-sheet";
import { scoreCard } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { ROOM_GAMES } from "@web-games/two-player-shared/catalog";
import type { ComponentChildren } from "preact";
import { text as sheetText } from "../../two-player-shared/src/games/10-dice-sheet/messages";
import { rollMarks } from "../../two-player-shared/src/games/79-ten-pin-bowling/marks";
import { colors, Board as Ludo, mark } from "../../two-player-shared/src/games/117-ludo/Board";
import { fill } from "../../two-player-shared/src/i18n";
import { plural } from "../../two-player-shared/src/i18n/format";
import { lazy } from "../../two-player-shared/src/i18n/lazy";
import { DieFace } from "../../two-player-shared/src/kits/card/DieFace";
import { tvText } from "../../two-player-shared/src/messages/tv";
import { Bowl } from "../../two-player-shared/src/online/party/contest/Bowl";
import { Darts } from "../../two-player-shared/src/online/party/contest/Darts";
import { Dice } from "../../two-player-shared/src/online/party/contest/Dice";
import { detail, points, recent } from "../../two-player-shared/src/online/party/contest/display";
import "../../two-player-shared/src/online/party/contest/contest.css";
import { Winner } from "./Atmosphere";
import "./contest.css";

const Piles = lazy(() =>
  import("../../two-player-shared/src/games/119-crazy-eights/Piles").then((m) => ({
    default: m.Piles,
  })),
);
const Sketch = lazy(() => import("./Sketch").then((m) => ({ default: m.Sketch })));
const Quiz = lazy(() => import("./Quiz").then((m) => ({ default: m.Quiz })));
const Impostor = lazy(() => import("./Impostor").then((m) => ({ default: m.Impostor })));
const Charades = lazy(() => import("./Charades").then((m) => ({ default: m.Charades })));
const Housie = lazy(() => import("./Housie").then((m) => ({ default: m.Housie })));
type Props = NonNullable<TvFrame["contest"]> & {
  frame: TvFrame;
  result: ComponentChildren;
  children: ComponentChildren;
};
export function Contest({ view: v, seq, frame: f, result, children }: Props) {
  const member = (seat: number) => f.members.find((p) => p.seat === seat);
  const name = (seat: number) => member(seat)?.name ?? tvText.formerPlayer;
  if (v.game === "impostor")
    return (
      <Impostor view={v} name={name} seq={seq} result={result}>
        {children}
      </Impostor>
    );
  if (v.game === "charades")
    return (
      <Charades view={v} name={name} seq={seq} result={result}>
        {children}
      </Charades>
    );
  if (v.game === "sketch-guess")
    return (
      <Sketch view={v} name={name} seq={seq} result={result}>
        {children}
      </Sketch>
    );
  if (v.game === "quiz-night")
    return (
      <Quiz view={v} name={name} seq={seq} result={result}>
        {children}
      </Quiz>
    );
  if (v.game === "housie")
    return (
      <Housie
        view={v}
        name={name}
        seq={seq}
        result={result}
        waiting={!v.ended && !v.seats.some((n) => member(n)?.online)}
      >
        {children}
      </Housie>
    );
  const champion = v.game === "ludo" && v.rows.find((row) => row.seat === v.winner);
  const waiting = f.paused || !!(v.turn && !member(v.turn)?.online);
  const dice = v.game === "dice-sheet";
  const bowl = v.game === "ten-pin-bowling";
  const sheetSeat =
    dice && v.hand.rollsLeft === 3 && v.choice ? (v.winner ?? v.choice.seat) : v.turn;
  const active = v.rows.find((r) => r.seat === sheetSeat);
  return (
    <div class="tv-contest" data-game={v.game} data-turn={v.turn} data-seq={seq}>
      <div class="tv-play">
        {v.game === "crazy-eights" ? (
          <Piles view={v} />
        ) : v.game === "ludo" ? (
          <Ludo
            view={v}
            seq={seq}
            lastMarker={
              <circle class="ludo-recent" r="20" stroke="var(--ink)" stroke-width="3" fill="none" />
            }
          />
        ) : bowl ? (
          <Bowl view={v} seq={seq} />
        ) : dice ? (
          <>
            <Dice view={v} seq={seq} tv />
            <b class="tv-cut">
              {sheetSeat ? fill(tvText.sheetOf, { name: name(sheetSeat) }) : tvText.scoreSheet}
            </b>
            <div class="tv-options">
              {CLASSIC_SHEET.rows.map(({ key, score }, i) => {
                const filled = active && "entries" in active ? active.entries[i] : undefined;
                return (
                  <span
                    data-taken={v.turn !== null && filled != null}
                    data-chosen={
                      v.choice?.seat === sheetSeat && v.choice.row === i && v.hand.rollsLeft === 3
                    }
                  >
                    {sheetText.rows[key as keyof typeof sheetText.rows]}{" "}
                    <b>{filled ?? (v.hand.rollsLeft < 3 ? score(v.hand.values) : "–")}</b>
                  </span>
                );
              })}
            </div>
          </>
        ) : (
          <Darts view={v} seq={seq} />
        )}
      </div>
      <div class="tv-panel">
        <header>
          <b>{ROOM_GAMES.find((g) => g.slug === v.game)?.name}</b>
          {children}
        </header>
        {result ? (
          <div class="tv-card tv-yellow tv-win">
            {champion ? (
              <Winner
                frame={f}
                badge={{ label: mark(champion.corner) ?? "", color: colors[champion.corner] }}
              />
            ) : (
              result
            )}
          </div>
        ) : (
          <div class="tv-current" data-rolled={v.game === "ludo" && !!v.last}>
            {v.game === "ludo" && <DieFace value={v.last?.die ?? 0} />}
            <b class="tv-cut">
              {waiting
                ? fill(tvText.waitingFor, { name: v.turn ? name(v.turn) : "" })
                : v.turn
                  ? name(v.turn)
                  : ""}
            </b>
            <span>{waiting ? tvText.away : detail(v)}</span>
          </div>
        )}
        <div class="tv-cut">{recent(v, name)}</div>
        <div class="tv-board-label">
          {bowl ? (
            <>
              <span>{tvText.player}</span>
              {[1, 2, 3, 4].map((n) => (
                <b>{fill(tvText.frameHead, { n })}</b>
              ))}
              <span>{tvText.total}</span>
            </>
          ) : (
            <>
              <span>{tvText.player}</span>
              {dice && <span>{tvText.bonus}</span>}
              <span>
                {v.game === "crazy-eights"
                  ? tvText.cards
                  : v.game === "ludo"
                    ? tvText.home
                    : dice
                      ? tvText.total
                      : tvText.toGo}
              </span>
            </>
          )}
        </div>
        {v.rows.map((p) => (
          <div
            key={p.seat}
            data-seat={p.seat}
            data-turn={!result && v.turn === p.seat}
            class={
              "tv-card tv-standing" + (v.turn === p.seat || v.winner === p.seat ? " tv-yellow" : "")
            }
          >
            <div>
              <span
                class="tv-avatar"
                data-seat={p.seat}
                style={
                  "corner" in p ? { background: colors[p.corner], color: "var(--ink)" } : undefined
                }
              >
                {"corner" in p ? mark(p.corner) : Array.from(name(p.seat))[0]}
              </span>
              <b class="tv-cut">{name(p.seat)}</b>
            </div>
            {"rolls" in p &&
              scoreCard(p.rolls).map((r) => (
                <div class="tv-frame">
                  <span>{rollMarks(r.rolls).join(" ") || "·"}</span>
                  <b>{r.total ?? "–"}</b>
                </div>
              ))}
            {"entries" in p && (
              <span>
                {bonusSubtotal(CLASSIC_SHEET, p.entries) >= 63
                  ? "+35"
                  : bonusSubtotal(CLASSIC_SHEET, p.entries) + "/63"}
              </span>
            )}
            {"left" in p && p.finish !== null && (
              <span>{fill(tvText.out, { place: p.finish })}</span>
            )}
            {"count" in p &&
              (p.value !== null ? (
                <span>{plural(tvText.pts, p.value)}</span>
              ) : p.count === 1 ? (
                <span>{tvText.lastCard}</span>
              ) : null)}
            <strong>{points(p)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
