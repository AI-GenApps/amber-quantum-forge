/** Wire protocol version spoken on `match.v1`. */
export const RELAY_PROTOCOL_VERSION = 1;

/** WebSocket sub-protocol negotiated by clients. */
export const RELAY_SUBPROTOCOL = "match.v1";

/** Auth rides in a second sub-protocol entry: `bearer.<relayToken>`. */
export const RELAY_BEARER_PREFIX = "bearer.";

export const RELAY_WS_PATH = "/v1/ws";
export const RELAY_PUBLISH_PATH = "/v1/publish";
/** API endpoint the relay scheduler calls when a deadline fires. */
export const API_ADVANCE_PATH = "/api/games/internal/advance";

/** Relay tokens live ten minutes. */
export const RELAY_TOKEN_TTL_SECONDS = 600;

/** Frames kept per room for resume; older `lastSeq` gets `resync_required`. */
export const RELAY_RING_BUFFER_SIZE = 256;

/** Largest accepted clock difference between signer and verifier. */
export const REQUEST_MAX_SKEW_MS = 60_000;

export const RELAY_TIMESTAMP_HEADER = "x-relay-timestamp";
export const RELAY_NONCE_HEADER = "x-relay-nonce";
export const RELAY_SIGNATURE_HEADER = "x-relay-signature";
