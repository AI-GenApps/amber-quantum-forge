import {
  FATAL_CLOSE_CODES,
  PROTOCOL_VERSION,
  RECYCLE_CLOSE_CODE,
  type ServerFrame,
  WS_BEARER_PREFIX,
  WS_SUBPROTOCOL,
} from "../wire";

/** The part of the browser `WebSocket` the connection uses (tests pass a fake). */
export interface SocketPort {
  readonly readyState: number;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export type SocketFactory = (url: string, protocols?: string[]) => SocketPort;

/**
 * - `connecting`: the first attempt, nothing seen yet.
 * - `live`: joined and receiving.
 * - `reconnecting`: the socket was lost (or could not open); waiting to retry.
 * - `polling`: no socket could be opened; HTTP polling keeps the game going while retries continue.
 * - `closed`: stopped on purpose or refused for good (not a player, no such match).
 */
export type ConnectionStatus = "connecting" | "live" | "reconnecting" | "polling" | "closed";

const BACKOFF_FIRST_MS = 1000;
const BACKOFF_MAX_MS = 30_000;
/** Failed attempts (never reached `open`) before polling takes over. */
export const FAILS_BEFORE_POLLING = 3;
export const PING_EVERY_MS = 15_000;
export const PONG_TIMEOUT_MS = 10_000;
const OPEN = 1;

export const backoffDelay = (failures: number): number =>
  Math.min(BACKOFF_MAX_MS, BACKOFF_FIRST_MS * 2 ** Math.max(0, failures - 1));

export interface ConnectionDeps {
  /** WebSocket URL of the realtime route (`ws://` or `wss://`), no token in it. */
  readonly url: string;
  readonly token: () => Promise<string>;
  readonly factory: SocketFactory;
  readonly matchId: string;
  /** The `seq` of the last event applied, sent with `join` so the server replays the rest. */
  readonly lastSeq: () => number | null;
  readonly onFrame: (frame: ServerFrame) => void;
  readonly onStatus: (status: ConnectionStatus) => void;
  /** The server refused the socket for good (not a player, no such match, bad token). */
  readonly onFatal?: (code: number) => void;
  /**
   * The transport cannot tell where the client stands (the relay's first join, a restart, a
   * buffer overrun): load the match over HTTP. The Vercel socket never needs it (it sends a
   * snapshot on every join).
   */
  readonly onResync?: () => void;
  /**
   * Whether the match is still being played. The relay connection slows its quiet-period reads
   * once it is over (only a rematch can still arrive); unset counts as active.
   */
  readonly isActive?: () => boolean;
}

export interface MatchConnection {
  start(): void;
  stop(): void;
  /** Sends a frame; false when the socket is not open. */
  send(frame: Record<string, unknown>): boolean;
  readonly status: () => ConnectionStatus;
  /** Re-open now (the app came back to the foreground). */
  nudge(): void;
}

/**
 * One match socket with reconnect (backoff 1 s doubling to 30 s, at once after a server recycle),
 * rejoin with the last `seq`, and a ping that notices a silently dead link. The token goes in the
 * `bearer.<jwt>` sub-protocol; when that handshake never completes the next attempt uses
 * `?token=` instead.
 */
export const createMatchConnection = (deps: ConnectionDeps): MatchConnection => {
  let socket: SocketPort | null = null;
  let status: ConnectionStatus = "closed";
  let stopped = true;
  let failures = 0;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let ping: ReturnType<typeof setInterval> | null = null;
  let pongTimer: ReturnType<typeof setTimeout> | null = null;
  let useQueryToken = false;
  let everLive = false;

  const setStatus = (next: ConnectionStatus): void => {
    if (status === next) return;
    status = next;
    deps.onStatus(next);
  };

  const clearTimers = (): void => {
    if (retry !== null) clearTimeout(retry);
    if (ping !== null) clearInterval(ping);
    if (pongTimer !== null) clearTimeout(pongTimer);
    retry = null;
    ping = null;
    pongTimer = null;
  };

  const transmit = (frame: Record<string, unknown>): boolean => {
    if (socket === null || socket.readyState !== OPEN) return false;
    socket.send(JSON.stringify({ v: PROTOCOL_VERSION, ...frame }));
    return true;
  };

  const schedule = (delay: number): void => {
    if (stopped) return;
    if (retry !== null) clearTimeout(retry);
    retry = setTimeout(() => void open(), delay);
  };

  /** `joined`: the socket got as far as a snapshot, so it counts as a working link. */
  const lost = (code: number, joined: boolean): void => {
    if (ping !== null) clearInterval(ping);
    if (pongTimer !== null) clearTimeout(pongTimer);
    ping = null;
    pongTimer = null;
    socket = null;
    if (stopped) return;
    if (FATAL_CLOSE_CODES.includes(code)) {
      stopped = true;
      setStatus("closed");
      deps.onFatal?.(code);
      return;
    }
    if (joined) {
      failures = 0;
      if (code === RECYCLE_CLOSE_CODE) {
        setStatus("reconnecting");
        schedule(0);
        return;
      }
    } else {
      failures += 1;
      // The handshake never completed: try the other way of presenting the token once.
      if (!everLive && failures === 1) useQueryToken = !useQueryToken;
    }
    setStatus(failures >= FAILS_BEFORE_POLLING ? "polling" : "reconnecting");
    schedule(backoffDelay(failures));
  };

  const open = async (): Promise<void> => {
    if (stopped || socket !== null) return;
    let token: string;
    try {
      token = await deps.token();
    } catch {
      failures += 1;
      setStatus(failures >= FAILS_BEFORE_POLLING ? "polling" : "reconnecting");
      schedule(backoffDelay(failures));
      return;
    }
    if (stopped) return;
    const url = useQueryToken ? `${deps.url}?token=${encodeURIComponent(token)}` : deps.url;
    let joined = false;
    let port: SocketPort;
    try {
      port = deps.factory(
        url,
        useQueryToken ? [WS_SUBPROTOCOL] : [WS_SUBPROTOCOL, `${WS_BEARER_PREFIX}${token}`],
      );
    } catch {
      lost(1006, false);
      return;
    }
    socket = port;
    port.onopen = () => {
      transmit({ t: "join", matchId: deps.matchId, lastSeq: deps.lastSeq() });
      ping = setInterval(() => {
        transmit({ t: "ping" });
        if (pongTimer !== null) clearTimeout(pongTimer);
        pongTimer = setTimeout(() => {
          // A dead link may take minutes to report its own close; drop it now.
          port.onclose = null;
          try {
            port.close(4999, "no pong");
          } catch {
            // Already gone.
          }
          if (socket === port) lost(4999, joined);
        }, PONG_TIMEOUT_MS);
      }, PING_EVERY_MS);
    };
    port.onmessage = (event) => {
      let frame: ServerFrame;
      try {
        frame = JSON.parse(String(event.data)) as ServerFrame;
      } catch {
        return;
      }
      if (pongTimer !== null) {
        clearTimeout(pongTimer);
        pongTimer = null;
      }
      if (frame.t === "snapshot") {
        joined = true;
        failures = 0;
        everLive = true;
        setStatus("live");
      }
      deps.onFrame(frame);
    };
    port.onclose = (event) => {
      if (socket === port) lost(event.code, joined);
    };
    port.onerror = () => undefined;
  };

  return {
    start() {
      if (!stopped) return;
      stopped = false;
      failures = 0;
      setStatus("connecting");
      void open();
    },
    stop() {
      stopped = true;
      clearTimers();
      const port = socket;
      socket = null;
      if (port !== null) {
        port.onclose = null;
        port.close(1000, "bye");
      }
      setStatus("closed");
    },
    send: transmit,
    status: () => status,
    nudge() {
      if (stopped || socket !== null) return;
      failures = 0;
      schedule(0);
    },
  };
};
