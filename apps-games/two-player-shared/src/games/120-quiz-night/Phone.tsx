import { useEffect, useRef, useState } from "preact/hooks";
import { useServices } from "../../shell/services";
import { Board, letter, type QuizView, standings } from "./Board";
export function Phone({
  view: v,
  name,
  seat,
  send,
}: {
  view: QuizView;
  name: (n: number) => string;
  seat: number | undefined;
  send: ((n: number) => boolean) | undefined;
}) {
  const { feel } = useServices();
  const sent = useRef(false);
  const [notice, setNotice] = useState("");
  const me = v.rows.find((r) => r.seat === seat);
  const rank = 1 + v.rows.filter((r) => r.points > (me?.points ?? 0)).length;
  const verdict = me?.gain ? "Correct!" : v.mine === null ? "No answer" : "Not this time";
  const revealed = v.answer !== null;
  useEffect(() => {
    if (v.phase === "open") feel.emit("tap");
    if (v.phase === "reveal" && me?.gain) feel.emit("score");
  }, [feel, v.phase, me?.gain]);
  useEffect(() => {
    if (!send && sent.current && v.mine === null) {
      sent.current = false;
      setNotice("Answer not confirmed. Try again");
    }
  }, [send, v.mine]);
  function pick(i: number) {
    if (!send || sent.current) return;
    if (send(i)) {
      sent.current = true;
      setNotice("Sending…");
      feel.emit("tap");
    } else setNotice("Answer not sent. Try again");
  }
  return (
    <div
      class="online-board contest quiz-night"
      data-game={v.game}
      data-phase={v.phase}
      data-number={v.question}
    >
      <div class="contest-totals">
        {standings(v).map((r) => (
          <div key={r.seat} data-current={revealed ? r.gain > 0 : r.answered}>
            <span>{name(r.seat)}</span>
            <b>{r.points}</b>
            <span>{revealed ? "+" + r.gain : r.answered ? "Locked" : "—"}</span>
          </div>
        ))}
      </div>
      <Board
        view={v}
        pick={
          me && send && v.phase === "open" && v.mine === null && !sent.current ? pick : undefined
        }
      />
      <strong role="status">
        {revealed
          ? me
            ? verdict + " +" + me.gain + " pts · #" + rank
            : "Answer " + letter(v.answer!)
          : !me
            ? "Watching"
            : v.mine !== null
              ? "Answer locked · " + letter(v.mine)
              : v.phase === "ready"
                ? "First tap is final"
                : notice || "Choose one answer"}
        {revealed && me && (
          <span class="sr-only">
            {" "}
            Correct answer {letter(v.answer!)}. {v.options[v.answer!]}
          </span>
        )}
      </strong>
    </div>
  );
}
