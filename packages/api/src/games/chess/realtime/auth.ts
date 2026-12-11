import { verifyApiToken } from "../../../routes/auth-tokens";
import { ChessError } from "../errors";
import type { ChessService } from "../service";
import { parseId } from "../validation";
import { WS_BEARER_PREFIX } from "./protocol";

export type SocketAuthResult =
  | { ok: true; uid: string }
  | { ok: false; status: 400 | 401 | 403 | 404 | 503; code: string; message: string };

/**
 * Browsers cannot set headers on a WebSocket, so the API JWT arrives as the
 * `token` query parameter, or (preferred, it stays out of access logs) as a
 * `bearer.<jwt>` entry of `Sec-WebSocket-Protocol`. Server-side clients may
 * still use `Authorization: Bearer`.
 */
export function extractSocketToken(request: Request): string | null {
  const url = new URL(request.url);
  const query = url.searchParams.get("token");
  if (query) return query;
  const protocols = request.headers.get("sec-websocket-protocol");
  if (protocols) {
    for (const entry of protocols.split(",")) {
      const protocol = entry.trim();
      if (protocol.startsWith(WS_BEARER_PREFIX)) return protocol.slice(WS_BEARER_PREFIX.length);
    }
  }
  const authorization = request.headers.get("authorization");
  if (authorization?.startsWith("Bearer ")) return authorization.slice(7);
  return null;
}

const failure = (
  status: 400 | 401 | 403 | 404 | 503,
  code: string,
  message: string,
): SocketAuthResult => ({ ok: false, status, code, message });

/**
 * Authenticates an upgrade request before the socket is accepted. With an
 * optional `?matchId=` it also refuses non-participants up front (403), so a
 * stranger never gets a socket; `join` checks membership again either way.
 */
export async function authenticateChessSocket(
  request: Request,
  getService: () => ChessService,
): Promise<SocketAuthResult> {
  const token = extractSocketToken(request);
  if (!token) {
    return failure(401, "chess_authentication_required", "A valid API access token is required");
  }
  const verification = await verifyApiToken(`Bearer ${token}`);
  const subject = verification.ok ? verification.payload.sub : null;
  if (typeof subject !== "string" || subject.length === 0 || subject.length > 128) {
    return failure(401, "chess_authentication_required", "A valid API access token is required");
  }
  const matchId = new URL(request.url).searchParams.get("matchId");
  if (matchId !== null) {
    try {
      await getService().getMatch(subject, parseId(matchId, "match id"));
    } catch (error) {
      if (error instanceof ChessError) {
        const status = error.status === 403 || error.status === 404 ? error.status : 400;
        return failure(status, error.code, error.message);
      }
      return failure(503, "chess_unavailable", "Chess is temporarily unavailable");
    }
  }
  return { ok: true, uid: subject };
}
