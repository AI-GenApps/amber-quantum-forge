import { type Game, type RoomClient, type Session, session, version } from "@repo/duo-protocol";
export class RoomError extends Error {}
export const root = "/api/duo/v1/rooms";
export const request: RoomClient = async (path, body, secret) => {
  const res = await fetch(root + path, {
    method: body === null ? "DELETE" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(secret ? { Authorization: "Bearer " + secret } : {}),
    },
    body: body === null ? null : JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
    keepalive: body === null,
  });
  if (!res.ok) {
    const reasons: Record<number, string> = {
      400: "Refresh the game on both phones and try again.",
      403: "This invite or mode is unavailable.",
      409: "Someone already joined.",
      410: "This room has closed.",
      429: "Too many attempts. Try again in a minute.",
      503: "The connection service is unavailable.",
    };
    throw new RoomError(reasons[res.status] ?? "Could not reach the room.");
  }
  return await res.json();
};
export async function connect(
  slug: Game | null,
  invite: string | undefined,
  client = request,
): Promise<Session> {
  if (slug) return session.parse(await client("", { game: slug, version }));
  const parts = invite?.match(/^([a-f0-9]{64})\.([a-f0-9]{64})$/);
  if (!parts) throw new RoomError("Invalid invitation. Scan a new code.");
  return session.parse(await client("/" + parts[1] + "/join", { version, invite: parts[2] }));
}
