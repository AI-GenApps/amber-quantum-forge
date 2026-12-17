import type { ConnectionDeps, ConnectionStatus, MatchConnection } from "./connection";
import type { RelayDiscovery } from "./relay-discovery";

export interface SelectDeps {
  readonly discovery: RelayDiscovery;
  /** The relay socket; `onUnavailable` fires when the relay cannot be used. */
  readonly relay: (hooks: {
    onStatus: ConnectionDeps["onStatus"];
    onUnavailable: () => void;
  }) => MatchConnection;
  /** The Vercel socket, which falls back to HTTP polling by itself. */
  readonly legacy: (hooks: { onStatus: ConnectionDeps["onStatus"] }) => MatchConnection;
  readonly onStatus: ConnectionDeps["onStatus"];
}

/**
 * Picks the transport for one match: the relay when the server offers it and the flag is on, else
 * the Vercel socket, which itself falls back to HTTP polling. A relay that cannot be used (no
 * token, or its socket never joins) hands over to the Vercel socket for the rest of the match.
 * Statuses and sends go through to whichever transport is active, so the session sees one
 * connection with the same states (connecting, live, reconnecting, polling, closed) either way.
 */
export const createSelectedConnection = (deps: SelectDeps): MatchConnection => {
  let active: MatchConnection | null = null;
  let stopped = true;
  /** Changes whenever the active transport does, so a replaced one can no longer speak. */
  let generation = 0;
  let status: ConnectionStatus = "closed";

  const emit = (next: ConnectionStatus): void => {
    status = next;
    deps.onStatus(next);
  };
  const statusOf = (owner: number) => (next: ConnectionStatus) => {
    if (!stopped && owner === generation) emit(next);
  };

  const useLegacy = (): void => {
    const previous = active;
    const owner = ++generation;
    previous?.stop();
    const legacy = deps.legacy({ onStatus: statusOf(owner) });
    active = legacy;
    legacy.start();
  };

  return {
    start() {
      if (!stopped) return;
      stopped = false;
      const owner = ++generation;
      emit("connecting");
      void deps.discovery.enabled().then((useRelay) => {
        if (stopped || owner !== generation) return;
        if (!useRelay) {
          useLegacy();
          return;
        }
        const relay = deps.relay({
          onStatus: statusOf(owner),
          onUnavailable: () => {
            if (!stopped && owner === generation) useLegacy();
          },
        });
        active = relay;
        relay.start();
      });
    },
    stop() {
      stopped = true;
      generation += 1;
      active?.stop();
      active = null;
      emit("closed");
    },
    send: (frame) => active?.send(frame) ?? false,
    status: () => status,
    nudge() {
      active?.nudge();
    },
  };
};
