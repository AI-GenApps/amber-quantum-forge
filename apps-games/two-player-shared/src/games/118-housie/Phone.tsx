import { eligible } from "@web-games/two-player-core/room";
import { useEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { plural } from "../../i18n/format";
import { effectiveReducedMotion, useServices } from "../../shell/services";
import { type HousieView, labels, previous } from "./display";
import { text } from "./messages";
import "./phone.css";

export function Phone({
  seat: mine,
  storageKey: key,
  send,
  view: v,
  name,
}: {
  seat: number | undefined;
  storageKey: string;
  send: ((prize: number) => boolean) | undefined;
  view: HousieView;
  name: (seat: number) => string;
}) {
  const services = useServices();
  const { calls, ticket } = v;
  const [marks, setMarks] = useState<number[]>(() => {
    try {
      return (sessionStorage.getItem(key) ?? "")
        .split(",")
        .map(Number)
        .filter((n) => ticket?.includes(n) && calls.includes(n));
    } catch {
      return [];
    }
  });
  const [warning, warn] = useState("");
  const pending = useRef(new Map<number, number>());
  useEffect(() => {
    for (const i of pending.current.keys()) {
      const owner = v.prizes[i];
      if (!owner) continue;
      pending.current.delete(i);
      warn(fill(owner === mine ? text.youClaimed : text.claimedFirst, { prize: labels()[i]! }));
    }
  }, [v, mine]);
  const last = useRef(calls.length);
  useEffect(() => {
    if (calls.length > last.current) services.feel.emit("countdown");
    last.current = calls.length;
  }, [calls.length, services]);
  useEffect(() => {
    if (!warning) return;
    const timer = setTimeout(() => warn(""), 3000);
    return () => clearTimeout(timer);
  }, [warning]);
  const active = !v.ended && !!ticket && !!send;
  const current = calls.at(-1);
  function mark(n: number, el: HTMLButtonElement) {
    if (!calls.includes(n)) {
      if (!effectiveReducedMotion(services, services.settings.get()))
        el.animate(
          [
            { transform: "translateX(-3px)" },
            { transform: "translateX(3px)" },
            { transform: "none" },
          ],
          { duration: 120, iterations: 2 },
        );
      return;
    }
    if (marks.includes(n)) return;
    const next = [...marks, n];
    setMarks(next);
    try {
      sessionStorage.setItem(key, next.join(","));
    } catch {
      warn(text.noReload);
    }
  }
  return (
    <div
      class="online-board contest housie"
      data-game="housie"
      data-acting={active}
      data-calls={calls.length}
    >
      <div class="hs-draw">
        <strong aria-live="polite">{current ?? "–"}</strong>
        <div>
          <span>{fill(text.called, { count: calls.length })}</span>
          <div>
            {previous(calls).map((n) => (
              <b>{n}</b>
            ))}
          </div>
        </div>
      </div>
      <div class="contest-totals">
        {v.rows.map((r) => (
          <div key={r.seat} data-current={r.seat === mine}>
            <span>{name(r.seat)}</span>
            <b>{plural(text.points, r.points)}</b>
            <span>{r.hits}/15</span>
          </div>
        ))}
      </div>
      {ticket && (
        <div class="hs-ticket">
          {ticket.map((n, i) =>
            n ? (
              <button
                key={i}
                type="button"
                disabled={!active}
                data-called={calls.includes(n)}
                aria-pressed={marks.includes(n)}
                onClick={(e) => mark(n, e.currentTarget)}
              >
                {n}
              </button>
            ) : (
              <i key={i} />
            ),
          )}
        </div>
      )}
      <div class="hs-notice" role="status">
        {v.ended
          ? text.over
          : warning ||
            (ticket ? (calls.length === 90 ? text.lastCall : text.tapCalled) : text.watching)}
      </div>
      <div class="hs-prizes">
        {labels().map((label, i) => {
          const seat = v.prizes[i];
          const ready = !v.ended && ticket && eligible(ticket, calls, i);
          return (
            <button
              type="button"
              key={label}
              disabled={!active || !!seat}
              data-ready={!!ready && !seat}
              data-taken={!!seat}
              onClick={() => {
                if (!ready) return warn(fill(text.needsCalls, { prize: label }));
                const now = Date.now();
                if (now < (pending.current.get(i) ?? 0)) return;
                if (!send?.(i)) return warn(text.reconnecting);
                pending.current.set(i, now + 1000);
                warn("");
              }}
            >
              <b>
                {label} +{i === 4 ? 3 : 1}
              </b>
              <span>
                {seat ? name(seat) : v.ended ? text.unclaimed : ticket ? text.claim : text.open}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
