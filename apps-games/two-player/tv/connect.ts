import { credentials, root, savedSupport } from "@repo/duo-protocol/party";
import { type TvFrame, tvFrame } from "@repo/duo-protocol/tv";

const key = "duo.tv";
type Access = { room: string; secret: string };
export type Display = {
  code?: string;
  until?: number;
  frame?: TvFrame | undefined;
  retry?: boolean;
};
export function connect(update: (d: Display) => void, endCast?: () => void) {
  let access: Access | null = null;
  try {
    if (endCast) {
      const navigation = performance.getEntriesByType("navigation")[0];
      if (!(navigation instanceof PerformanceNavigationTiming && navigation.type === "reload"))
        sessionStorage.removeItem(key);
    }
    access = credentials
      .omit({ invite: true })
      .nullable()
      .parse(JSON.parse((endCast ? sessionStorage : localStorage).getItem(key) ?? "null"));
  } catch {
    console.warn("TV storage unavailable");
  }
  let ended = false;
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
      if (next) (endCast ? sessionStorage : localStorage).setItem(key, JSON.stringify(next));
      else (endCast ? sessionStorage : localStorage).removeItem(key);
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
    if (ended) return;
    stop();
    if (!access) show({});
    else show({ frame: state.frame, retry: true });
    const path = access ? "/" + access.room + "/signal?version=" + savedSupport.version : "/tv";
    const socket = new WebSocket(location.origin.replace(/^http/, "ws") + root + path);
    ws = socket;
    timer = window.setTimeout(() => socket.close(), 10000);
    socket.onopen = () => {
      if (ws === socket && access)
        socket.send(JSON.stringify({ type: "view", secret: access.secret }));
    };
    socket.onmessage = (e) => {
      if (ws !== socket) return;
      received = Date.now();
      if (e.data === "pong") return;
      const msg = JSON.parse(e.data);
      clearTimeout(timer);
      attempt = 0;
      if (msg.code) {
        show({ code: msg.code, until: msg.until });
        timer = window.setTimeout(renew, 180000);
      } else if (msg.room) {
        remember({ room: msg.room, secret: msg.secret });
        show({});
        open();
      } else {
        show({ frame: tvFrame.parse(msg) });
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
  function renew() {
    if (ws?.readyState === 1) {
      if (!state.code) return;
      clearTimeout(timer);
      show({});
      ws.send("renew");
      timer = window.setTimeout(open, 6000);
      return;
    }
    open();
  }
  function leave() {
    if (!access && !endCast) return renew();
    if (access && ws?.readyState === 1) ws.send("leave");
    remember(null);
    if (endCast) {
      ended = true;
      stop();
      endCast();
      return;
    }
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
