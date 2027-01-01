import { useEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { useServices } from "../../shell/services";
import { Board, letter, type QuizView, standings } from "./Board";
import { text } from "./messages";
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
  const verdict = me?.gain ? text.correct : v.mine === null ? text.noAnswer : text.notThisTime;
  const revealed = v.answer !== null;
  useEffect(() => {
    if (v.phase === "open") feel.emit("tap");
    if (v.phase === "reveal" && me?.gain) feel.emit("score");
  }, [feel, v.phase, me?.gain]);
  useEffect(() => {
    if (!send && sent.current && v.mine === null) {
      sent.current = false;
      setNotice(text.notConfirmed);
    }
  }, [send, v.mine]);
  function pick(i: number) {
    if (!send || sent.current) return;
    if (send(i)) {
      sent.current = true;
      setNotice(text.sending);
      feel.emit("tap");
    } else setNotice(text.notSent);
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
            <span>{revealed ? "+" + r.gain : r.answered ? text.locked : "—"}</span>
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
            ? fill(text.result, { verdict, points: me.gain, rank })
            : fill(text.answerWas, { letter: letter(v.answer!)! })
          : !me
            ? text.watching
            : v.mine !== null
              ? fill(text.answerLocked, { letter: letter(v.mine)! })
              : v.phase === "ready"
                ? text.firstTap
                : notice || text.choose}
        {revealed && me && (
          <span class="sr-only">
            {" "}
            {fill(text.correctWas, { letter: letter(v.answer!)!, answer: v.options[v.answer!]! })}
          </span>
        )}
      </strong>
    </div>
  );
}
