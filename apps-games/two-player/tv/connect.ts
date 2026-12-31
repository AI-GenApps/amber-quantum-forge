import { credentials, root, savedSupport } from "@repo/duo-protocol/party";
import { type TvFrame, tvFrame } from "@repo/duo-protocol/tv";
import { release } from "../../two-player-shared/src/online/release";
import { picture } from "./pictures";

export let sketchSocket: WebSocket | undefined;
const key = "duo.tv";
type Access = { room: string; secret: string };
export type Display = { code?: string; frame?: TvFrame | undefined; retry?: boolean };
export function connect(update: (d: Display) => void) {
  let access: Access | null = null;
  try {
    access = credentials
      .omit({ invite: true })
      .nullable()
      .parse(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    console.warn("TV storage unavailable");
  }
  let ws: WebSocket | undefined;
  let timer = 0,
    heartbeat = 0,
    attempt = 0,
    received = 0;
  let state: Display = {};
  const show = (next: Display) => {
    state = next;
    update(next);
  };
  const remember = (next: Access | null) => {
    access = next;
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch {
      console.warn("TV storage unavailable");
    }
  };
  function stop() {
    clearTimeout(timer);
    clearInterval(heartbeat);
    const old = ws;
    ws = undefined;
    old?.close();
  }
  function open() {
    stop();
    if (!access) show({});
    else show({ frame: state.frame, retry: true });
    const path = access ? "/" + access.room + "/signal?version=" + savedSupport.version : "/tv";
    const socket = new WebSocket(location.origin.replace(/^http/, "ws") + root + path);
    ws = socket;
    sketchSocket = socket;
    timer = window.setTimeout(() => socket.close(), 10000);
    socket.onopen = () => {
      if (ws === socket && access)
        socket.send(JSON.stringify({ type: "view", secret: access.secret }));
    };
    socket.onmessage = (e) => {
      if (ws !== socket) return;
      received = Date.now();
      if (e.data === "pong") return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(e.data);
      } catch {
        socket.close();
        return;
      }
      if (!msg || typeof msg !== "object") return;
      clearTimeout(timer);
      attempt = 0;
      if (msg.type === "picture") {
        if (!picture(socket, msg)) release.recover?.();
        return;
      }
      if (msg.type === "ink") return;
      if (!access && typeof msg.code === "string") {
        show({ code: msg.code });
        timer = window.setTimeout(leave, 180000);
      } else if (!access && typeof msg.room === "string" && typeof msg.secret === "string") {
        remember({ room: msg.room, secret: msg.secret });
        show({});
        open();
      } else {
        const frame = tvFrame.safeParse(msg);
        if (!frame.success) {
          if (Array.isArray(msg.members) || typeof msg.live === "boolean") release.recover?.();
          else socket.close();
          return;
        }
        show({ frame: frame.data });
        clearInterval(heartbeat);
        heartbeat = window.setInterval(() => {
          if (Date.now() - received > 35000) {
            show({ ...state, retry: true });
            open();
          } else if (socket.readyState === 1) socket.send("ping");
        }, 15000);
      }
    };
    socket.onclose = async (e) => {
      if (ws !== socket) return;
      clearInterval(heartbeat);
      clearTimeout(timer);
      if (!access && e.code === 4008) {
        show({});
        open();
        return;
      }
      const settled = attempt >= 3 || !!state.frame;
      if (access && e.code === 4001 && settled) {
        leave();
        return;
      }
      show({ frame: state.frame, retry: true });
      if (access) {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 6000);
        try {
          const res = await fetch(root + "/" + access.room + "/tv", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + access.secret,
              "Content-Type": "application/json",
            },
            body: '{"check":true}',
            signal: controller.signal,
          });
          if (ws !== socket) return;
          if (res.status === 410 || (res.status === 403 && settled)) {
            leave();
            return;
          }
        } catch {
          if (ws !== socket) return;
        } finally {
          clearTimeout(timeout);
        }
      }
      timer = window.setTimeout(open, Math.min(15000, 500 * 2 ** attempt++));
    };
  }
  function leave() {
    if (!access && ws?.readyState === 1) {
      if (!state.code) return;
      clearTimeout(timer);
      show({});
      ws.send("renew");
      timer = window.setTimeout(open, 6000);
      return;
    }
    if (access && ws?.readyState === 1) ws.send("leave");
    remember(null);
    show({});
    open();
  }
  const wake = () => {
    void navigator.wakeLock?.request("screen").catch(() => console.warn("Wake lock unavailable"));
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      wake();
      open();
    }
  });
  window.addEventListener("online", open);
  window.addEventListener("offline", () => show({ frame: state.frame, retry: true }));
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) open();
  });
  wake();
  open();
  return leave;
}
