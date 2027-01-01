import { inkFrame } from "@repo/duo-protocol/saved-party";
import type { ContestView } from "@repo/duo-protocol/table";
import { applyInk, clear, fullCanvas } from "@web-games/two-player-core/room";
import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { text } from "./messages";

export type View = Extract<ContestView, { game: "sketch-guess" }>;
export const palette = [
  "#191a32",
  "#dc263f",
  "#ff8328",
  "#ffcf23",
  "#138659",
  "#0071de",
  "#7335be",
  "#ef529f",
  "#fff",
];
export function Clock({ view: v }: { view: View }) {
  const [seconds, set] = useState(Math.ceil(v.remaining / 1000));
  useEffect(() => {
    const end = performance.now() + v.remaining;
    function update() {
      set(Math.max(0, Math.ceil((end - performance.now()) / 1000)));
    }
    update();
    const timer = setInterval(update, 125);
    return () => clearInterval(timer);
  }, [v.remaining, v.round, v.phase]);
  return (
    <b class="sk-time" data-urgent={v.phase === "draw" && seconds <= 10}>
      {fill(text.seconds, { n: seconds })}
    </b>
  );
}
function paint(el: HTMLCanvasElement, ops: number[]) {
  const ctx = el.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.lineCap = ctx.lineJoin = "round";
  for (let i = ops.lastIndexOf(clear) + 1; i < ops.length; ) {
    const tool = -ops[i++]! - 1;
    if (tool < 0 || i === ops.length || ops[i]! < 0) continue;
    ctx.strokeStyle = palette[tool % 9]!;
    ctx.lineWidth = [7, 18, 42][Math.floor(tool / 9)]!;
    let p = ops[i++]!,
      x = p % 1024,
      y = p >> 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (i < ops.length && ops[i]! >= 0) {
      p = ops[i++]!;
      const u = p % 1024,
        w = p >> 10;
      ctx.quadraticCurveTo(x, y, (x + u) / 2, (y + w) / 2);
      x = u;
      y = w;
    }
    ctx.lineTo(x + 0.01, y);
    ctx.stroke();
  }
}
type Props = {
  socket: WebSocket | undefined;
  round: number;
  matchId?: string;
  tool?: number;
  command?: RefObject<((n: number) => void) | null>;
  reduced?: boolean;
  onFull?: (f: boolean) => void;
};
export function Canvas({ socket, round, matchId, tool, command, reduced, onFull }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const queued = useRef<{
    round: number;
    matchId: string | undefined;
    seq: number;
    sent: number[];
    pending: number[];
  } | null>(null);
  const brush = useRef(tool);
  brush.current = tool;
  const active = tool !== undefined;
  useLayoutEffect(() => {
    const el = ref.current!;
    let seq = -1,
      flight = 0,
      id = -1,
      frame = 0,
      last = 0,
      waiting = true,
      lastRequest = 0;
    let bounds: DOMRect | undefined;
    let ops: number[] = [],
      pending: number[] = [],
      sent: number[] = [];
    const render = (list = applyInk(ops, [...sent, ...pending])) => {
      paint(el, list);
      onFull?.(fullCanvas(list));
      el.dataset.seq = String(seq);
    };
    const request = () => {
      waiting = true;
      lastRequest = performance.now();
      if (socket?.readyState === 1) socket.send("ink");
    };
    function receive(e: MessageEvent<string>) {
      if (e.data === "pong") return;
      const raw = JSON.parse(e.data);
      if (raw.type !== "ink") return;
      const data = inkFrame.parse(raw);
      if (
        data.round !== round ||
        (matchId && data.matchId !== matchId) ||
        data.feedback ||
        data.seq < seq
      )
        return;
      if (data.snapshot) {
        cancelAnimationFrame(frame);
        const prior = queued.current;
        if (active && prior && prior.round === round && prior.matchId === matchId) {
          seq = prior.seq;
          sent = prior.sent;
          pending = prior.pending;
          queued.current = null;
        }
        if (seq === data.seq) pending.unshift(...sent);
        ops = data.ops;
        seq = data.seq;
        waiting = false;
        flight = 0;
        sent = [];
        render();
        return;
      }
      if (waiting || data.seq === seq) return;
      if (data.seq !== seq + 1) return request();
      seq = data.seq;
      const old = ops;
      ops = applyInk(old, data.ops);
      sent = [];
      flight = 0;
      cancelAnimationFrame(frame);
      if (
        active ||
        reduced ||
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        data.ops.length < 3
      )
        return render();
      const begin = performance.now();
      function animate() {
        const n = Math.ceil(((performance.now() - begin) / 190) * data.ops.length);
        if (n >= data.ops.length) return render();
        paint(el, applyInk(old, data.ops.slice(0, n)));
        frame = requestAnimationFrame(animate);
      }
      animate();
    }
    function flush() {
      if (socket?.readyState !== 1) return;
      if (waiting) {
        if (performance.now() - lastRequest > 2000) request();
        return;
      }
      if (flight && performance.now() - flight > 2000) return request();
      if (!pending.length || flight) return;
      sent = pending.splice(0, 32);
      flight = performance.now();
      socket.send(
        JSON.stringify({ type: "sketch", matchId, round, action: { base: seq, ops: sent } }),
      );
    }
    function end() {
      id = -1;
    }
    function point(e: PointerEvent) {
      if (e.pointerId !== id) return;
      const b = el.getBoundingClientRect();
      if (e.type === "pointerdown") bounds = b;
      if (
        !bounds ||
        Math.abs(bounds.width - b.width) > 1 ||
        Math.abs(bounds.left - b.left) > 1 ||
        Math.abs(bounds.top - b.top) > 1
      )
        return end();
      const x = (e.clientX - b.left) / b.width,
        y = (e.clientY - b.top) / b.height;
      if (x < 0 || y < 0 || x > 1 || y > 1) return end();
      if (e.type === "pointermove" && e.timeStamp - last < 25) return;
      last = e.timeStamp;
      const p = Math.round(y * 1023) * 1024 + Math.round(x * 1023);
      if (pending.length < 512 && pending.at(-1) !== p) pending.push(p);
      render();
    }
    function start(e: PointerEvent) {
      if (
        seq < 0 ||
        !e.isPrimary ||
        e.button !== 0 ||
        id !== -1 ||
        brush.current === undefined ||
        pending.length >= 510
      )
        return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      id = e.pointerId;
      pending.push(-1 - brush.current);
      point(e);
    }
    function stop(e: PointerEvent) {
      if (id === e.pointerId) {
        if (e.type === "pointerup") point(e);
        end();
      }
    }
    if (command)
      command.current = (n) => {
        if (seq >= 0 && pending.length < 512) {
          end();
          pending.push(n);
          render();
        }
      };
    socket?.addEventListener("message", receive);
    request();
    const interval = setInterval(flush, 250);
    if (active) {
      el.onpointerdown = start;
      el.onpointermove = point;
      el.onpointerup = el.onpointercancel = el.onlostpointercapture = stop;
    }
    return () => {
      cancelAnimationFrame(frame);
      if (active && seq >= 0) queued.current = { round, matchId, seq, sent, pending };
      clearInterval(interval);
      socket?.removeEventListener("message", receive);
      el.onpointerdown =
        el.onpointermove =
        el.onpointerup =
        el.onpointercancel =
        el.onlostpointercapture =
          null;
      if (command) command.current = null;
    };
  }, [socket, round, matchId, active, command, reduced, onFull]);
  return (
    <div class="sk-paper">
      <canvas
        ref={ref}
        width={1024}
        height={1024}
        aria-label={active ? text.drawHere : text.live}
      />
    </div>
  );
}
