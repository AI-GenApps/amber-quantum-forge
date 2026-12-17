import {
  backoffDelay,
  type ConnectionDeps,
  FAILS_BEFORE_POLLING,
  type MatchConnection,
  PING_EVERY_MS,
  PONG_TIMEOUT_MS,
  type SocketFactory,
  type SocketPort,
} from "./connection";
import type { RelayGrants } from "./relay-grant";
import {
  chessEventsOf,
  parseRelayFrame,
  RELAY_BEARER_PREFIX,
  RELAY_SUBPROTOCOL,
} from "./relay-wire";

const OPEN = 1;
/** Reconnect delays are spread by up to this fraction, so a restarted relay is not hit at once. */
const JITTER = 0.2;
/** How long a socket may stay open without the relay answering the join. */
export const JOIN_TIMEOUT_MS = 8000;
/**
 * A live socket that has delivered nothing for this long loads the HTTP snapshot. The API
 * publishes to the relay without waiting for it and drops frames while the relay is failing, so a
 * last frame (the opponent's move, the end of the game) can be lost with nothing after it to show
 * the gap. A read every so often closes that hole.
 */
export const QUIET_RESYNC_MS = 12_000;
/**
 * The same read once the match is over: the relay still carries rematch events, but a quiet
 * socket on a finished game has little left to miss, so it reads far less often.
 */
export const ENDED_RESYNC_MS = 60_000;

export interface RelayConnectionDeps {
  readonly grants: RelayGrants;
  readonly factory: SocketFactory;
  readonly onFrame: ConnectionDeps["onFrame"];
  readonly onStatus: ConnectionDeps["onStatus"];
  /** The relay lost the client's place (first join, restart, buffer overrun): load the HTTP snapshot. */
  readonly onResync: () => void;
  /**
   * The relay cannot be used: this server gives no token, or the socket never joined
   * `FAILS_BEFORE_POLLING` times in a row. The connection has stopped; the caller uses the next
   * transport (the Vercel socket, then polling).
   */
  readonly onUnavailable: () => void;
  /** Whether the match is still being played; unset counts as active. */
  readonly isActive?: (() => boolean) | undefined;
  readonly random?: () => number;
}

/**
 * One match socket on the relay. It only listens: the relay fans out what the API publishes after
 * a commit, and every move or action goes over HTTP (`send` is always false, which the session
 * reads as "use HTTP"). The relay's `seq` is a resume cursor and nothing else: the connection
 * joins with the last one it saw, replays what the relay still buffers, and loads the HTTP
 * snapshot after every join, on `resync_required`, and whenever the socket has been silent for
 * `QUIET_RESYNC_MS` (a publish the API dropped leaves no gap to notice), or `ENDED_RESYNC_MS`
 * once the match is over. Events are handed to
 * the session as the same `event` frames the Vercel socket sends; the session orders them by the
 * game's own sequence.
 */
export const createRelayConnection = (deps: RelayConnectionDeps): MatchConnection => {
  const random = deps.random ?? Math.random;
  let socket: SocketPort | null = null;
  let status: ReturnType<MatchConnection["status"]> = "closed";
  let stopped = true;
  let failures = 0;
  /** The last relay `seq` seen in this client's lifetime; 0 before the first frame. */
  let relaySeq = 0;
  /** Whether a join has worked once: the first one loads the snapshot. */
  let synced = false;
  let forceToken = false;
  let retry: ReturnType<typeof setTimeout> | null = null;
  let ping: ReturnType<typeof setInterval> | null = null;
  let pongTimer: ReturnType<typeof setTimeout> | null = null;
  let joinTimer: ReturnType<typeof setTimeout> | null = null;
  let quietTimer: ReturnType<typeof setTimeout> | null = null;

  const setStatus = (next: typeof status): void => {
    if (status === next) return;
    status = next;
    deps.onStatus(next);
  };

  const clearTimers = (): void => {
    if (retry !== null) clearTimeout(retry);
    if (ping !== null) clearInterval(ping);
    if (pongTimer !== null) clearTimeout(pongTimer);
    if (joinTimer !== null) clearTimeout(joinTimer);
    if (quietTimer !== null) clearTimeout(quietTimer);
    retry = null;
    ping = null;
    pongTimer = null;
    joinTimer = null;
    quietTimer = null;
  };

  /** Restarts the quiet period; when it runs out the snapshot is read and the period restarts. */
  const armQuiet = (): void => {
    if (quietTimer !== null) clearTimeout(quietTimer);
    quietTimer = setTimeout(
      () => {
        quietTimer = null;
        if (stopped || status !== "live") return;
        deps.onResync();
        armQuiet();
      },
      deps.isActive?.() === false ? ENDED_RESYNC_MS : QUIET_RESYNC_MS,
    );
  };
  const disarmQuiet = (): void => {
    if (quietTimer !== null) clearTimeout(quietTimer);
    quietTimer = null;
  };

  const giveUp = (): void => {
    stopped = true;
    clearTimers();
    socket = null;
    deps.onUnavailable();
  };

  const schedule = (delay: number): void => {
    if (stopped) return;
    if (retry !== null) clearTimeout(retry);
    retry = setTimeout(() => void open(), Math.round(delay * (1 + JITTER * random())));
  };

  const failed = (): void => {
    failures += 1;
    if (failures >= FAILS_BEFORE_POLLING) {
      giveUp();
      return;
    }
    setStatus("reconnecting");
    schedule(backoffDelay(failures));
  };

  /** `joined`: the relay answered with `hello`, so the link worked. */
  const lost = (joined: boolean): void => {
    if (ping !== null) clearInterval(ping);
    if (pongTimer !== null) clearTimeout(pongTimer);
    if (joinTimer !== null) clearTimeout(joinTimer);
    ping = null;
    pongTimer = null;
    joinTimer = null;
    disarmQuiet();
    socket = null;
    if (stopped) return;
    if (joined) {
      failures = 0;
      setStatus("reconnecting");
      schedule(backoffDelay(1));
      return;
    }
    // A socket the relay turned away at the upgrade may have had an expired token.
    forceToken = true;
    failed();
  };

  /** Handles one frame; true when it was the relay's `hello` (the join worked). */
  const handle = (text: string): boolean => {
    const frame = parseRelayFrame(text);
    if (frame === null) return false;
    switch (frame.type) {
      case "hello":
        // A first join has no place to resume from, and a later one resumes from `relaySeq`
        // (the relay replays, or answers `resync_required`). Either way the snapshot is read:
        // the relay only replays what it was sent, and frames the API dropped while the client
        // was away (or the relay was down) are in no buffer.
        if (!synced) {
          synced = true;
          relaySeq = frame.seq;
        }
        deps.onResync();
        failures = 0;
        setStatus("live");
        armQuiet();
        return true;
      case "event":
        if (frame.seq <= relaySeq) return false;
        relaySeq = frame.seq;
        armQuiet();
        for (const event of chessEventsOf(frame.payload)) deps.onFrame(event);
        return false;
      case "resync_required":
        relaySeq = frame.seq;
        deps.onResync();
        armQuiet();
        return false;
      default:
        // `presence` names only the caller's own seat (an opponent's would show which one is a
        // bot); `pong` only proves the link is alive; an `error` precedes the relay closing.
        return false;
    }
  };

  const open = async (): Promise<void> => {
    if (stopped || socket !== null) return;
    let grant: Awaited<ReturnType<RelayGrants["get"]>>;
    try {
      grant = await deps.grants.get(forceToken);
      forceToken = false;
    } catch {
      if (!stopped) failed();
      return;
    }
    if (stopped) return;
    if (grant === null) {
      giveUp();
      return;
    }
    let joined = false;
    let port: SocketPort;
    try {
      port = deps.factory(grant.url, [RELAY_SUBPROTOCOL, `${RELAY_BEARER_PREFIX}${grant.token}`]);
    } catch {
      lost(false);
      return;
    }
    socket = port;
    port.onopen = () => {
      port.send(JSON.stringify({ type: "join", lastSeq: relaySeq }));
      // A relay that never answers the join leaves the game silent: treat it as a failed attempt.
      joinTimer = setTimeout(() => {
        if (joined || socket !== port) return;
        port.onclose = null;
        try {
          port.close(4998, "no hello");
        } catch {
          // Already gone.
        }
        lost(false);
      }, JOIN_TIMEOUT_MS);
      ping = setInterval(() => {
        if (port.readyState === OPEN) port.send(JSON.stringify({ type: "ping" }));
        if (pongTimer !== null) clearTimeout(pongTimer);
        pongTimer = setTimeout(() => {
          // A dead link may take minutes to report its own close; drop it now.
          port.onclose = null;
          try {
            port.close(4999, "no pong");
          } catch {
            // Already gone.
          }
          if (socket === port) lost(joined);
        }, PONG_TIMEOUT_MS);
      }, PING_EVERY_MS);
    };
    port.onmessage = (event) => {
      if (pongTimer !== null) {
        clearTimeout(pongTimer);
        pongTimer = null;
      }
      if (handle(String(event.data))) joined = true;
    };
    port.onclose = () => {
      if (socket === port) lost(joined);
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
    send: () => false,
    status: () => status,
    nudge() {
      if (stopped || socket !== null) return;
      failures = 0;
      schedule(0);
    },
  };
};
