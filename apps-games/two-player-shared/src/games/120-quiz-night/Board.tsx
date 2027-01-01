import type { ContestView } from "@repo/duo-protocol/table";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { text } from "./messages";
import "./board.css";

export type QuizView = Extract<ContestView, { game: "quiz-night" }>;
const marks = ["▲", "●", "◆", "■"];
export function letter(i: number) {
  return "ABCD"[i];
}
export function standings(v: QuizView) {
  return [...v.rows].sort((a, b) => b.points - a.points);
}
export function Board({
  view: v,
  pick,
  name,
}: {
  view: QuizView;
  pick?: ((i: number) => void) | undefined;
  name?: (seat: number) => string;
}) {
  const prompt = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = prompt.current!;
    const words = box.firstElementChild as HTMLElement;
    function fit() {
      if (!box.clientHeight) return;
      words.style.fontSize = "";
      let high = Number.parseFloat(getComputedStyle(words).fontSize);
      if (words.offsetHeight <= box.clientHeight) return;
      let low = 1;
      while (high - low > 0.5) {
        const size = (low + high) / 2;
        words.style.fontSize = size + "px";
        if (words.offsetHeight <= box.clientHeight) low = size;
        else high = size;
      }
      words.style.fontSize = low + "px";
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [v.q, v.phase]);
  const until = useMemo(() => performance.now() + v.remaining, [v.phase, v.question, v.remaining]);
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!v.remaining) return;
    const timer = setInterval(() => {
      refresh((n) => n + 1);
      if (performance.now() >= until) clearInterval(timer);
    }, 100);
    return () => clearInterval(timer);
  }, [until, v.remaining]);
  const left = Math.max(0, until - performance.now());
  const ready = v.phase === "ready";
  const seconds = Math.ceil(left / 1000);
  return (
    <div class="qn-board">
      <div class="qn-meta">
        <b>{v.question} / 10</b>
        <span>
          {(text.categories as Readonly<Record<string, string>>)[v.category] ?? v.category}
        </span>
        <b role="timer">{v.phase === "result" ? text.final : seconds + "s"}</b>
      </div>
      <div class="qn-track">
        <div style={{ width: (100 * left) / (v.duration || 1) + "%" }} />
      </div>
      <div class="qn-question" aria-live="polite" ref={prompt}>
        <span>{v.q ?? (v.remaining ? text.getReady : text.waitingPlayers)}</span>
      </div>
      <div class="qn-options">
        {marks.map((mark, i) => {
          const right = i === v.answer;
          const mine = i === v.mine;
          const wrong = mine && v.answer !== null && !right;
          const body = (
            <>
              <span class="qn-mark" aria-hidden="true">
                {mark} {letter(i)}
              </span>
              <span>
                {v.options[i]}
                {right || wrong ? <b class="qn-verdict">{right ? "✓" : "✕"}</b> : null}
              </span>
            </>
          );
          return name ? (
            <div class="qn-option tv-card" data-right={right} key={i}>
              {body}
              <div class="qn-names">
                {v.rows
                  .filter((r) => r.choice === i)
                  .map((r) => (
                    <b class="tv-cut" key={r.seat}>
                      {name(r.seat)}
                    </b>
                  ))}
              </div>
            </div>
          ) : (
            <button
              key={i}
              type="button"
              class="qn-option"
              disabled={!pick || !left || ready}
              aria-pressed={mine}
              data-right={right}
              data-wrong={wrong}
              aria-label={[
                letter(i),
                text.shapes[i],
                v.options[i],
                right ? text.correctAnswer : wrong ? text.wrongAnswer : "",
              ].join(" ")}
              onClick={() => pick?.(i)}
            >
              {body}
            </button>
          );
        })}
      </div>
    </div>
  );
}
