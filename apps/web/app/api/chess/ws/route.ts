import { getChessRealtime } from "@repo/api/chess-realtime";
import { upgradeWebSocket } from "@vercel/functions";

/**
 * Realtime transport of online chess: a WebSocket on a Vercel Function
 * (`upgradeWebSocket` from `@vercel/functions`, needs `ws`). The protocol,
 * auth and fan-out live in `packages/api/src/games/chess/realtime`; see
 * docs-internal/architecture/chess-online.md.
 *
 * `GET /api/chess/ws?token=<API JWT>[&matchId=<id>]`, or offer the
 * sub-protocols `chess.v1, bearer.<API JWT>` to keep the token out of URLs.
 * Moves and every other action go through the same `ChessService` methods as
 * the HTTP routes under `/api/games/chess`.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Pro plan with Fluid compute allows up to 800 s; the server recycles sockets slightly earlier. */
export const maxDuration = 800;

const json = (status: number, code: string, message: string) =>
  Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request: Request): Promise<Response> {
  if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
    return json(426, "chess_upgrade_required", "Open this endpoint with a WebSocket client");
  }
  const realtime = getChessRealtime();
  const auth = await realtime.authenticate(request);
  if (!auth.ok) return json(auth.status, auth.code, auth.message);

  try {
    // The handler only registers listeners and returns (the documented pattern); the runtime
    // keeps the function instance alive for the open socket up to `maxDuration`.
    return await upgradeWebSocket((socket) => {
      void realtime.accept(socket, auth.uid);
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // `next dev` / `next start` outside Vercel cannot upgrade; clients then poll over HTTP.
    if (/not available in the current runtime/i.test(message)) {
      return json(
        501,
        "chess_realtime_unavailable",
        "WebSockets are not available here; poll over HTTP",
      );
    }
    console.error(JSON.stringify({ event: "chess_ws_upgrade_failed", message }));
    return json(503, "chess_unavailable", "Chess is temporarily unavailable");
  }
}
