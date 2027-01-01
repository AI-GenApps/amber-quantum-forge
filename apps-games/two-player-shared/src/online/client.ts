import { type Game, type RoomClient, type Session, session, version } from "@repo/duo-protocol";
import type { Failure } from "@repo/duo-protocol/metrics";
import { onlineText } from "./messages/online";
import { mobileRooms, serviceOrigin } from "./origin";
export class RoomError extends Error {
  constructor(
    message: string,
    readonly category: Failure = "unavailable",
  ) {
    super(message);
  }
}
const category: Record<number, Failure> = {
  400: "incompatible",
  403: "unavailable",
  409: "claimed",
  410: "expired",
  429: "limited",
  503: "unavailable",
};
export const root = serviceOrigin + "/api/duo/v1/rooms";
export const request: RoomClient = async (path, body, secret) => {
  let check: ((res: Response) => Promise<void>) | undefined;
  if (import.meta.env.VITE_DUO_MOBILE === "true" && (!path || path.endsWith("/join"))) {
    const invite =
      body && typeof body === "object" && "invite" in body
        ? path.split("/")[1] + "." + body.invite
        : undefined;
    check = await mobileRooms.check?.("join", invite);
  }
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
    if (check) await check(res);
    const reasons: Record<number, string> = {
      400: onlineText.updateBoth,
      403: onlineText.inviteUnavailable,
      409: onlineText.alreadyJoined,
      410: onlineText.roomClosed,
      429: onlineText.tooMany,
      503: onlineText.serviceDown,
    };
    throw new RoomError(
      reasons[res.status] ?? onlineText.noRoom,
      category[res.status] ?? "network",
    );
  }
  return await res.json();
};
export async function connect(
  slug: Game | null,
  invite: string | undefined,
  client = request,
): Promise<Session> {
  if (slug || invite === undefined) return session.parse(await client("", { game: slug, version }));
  const parts = invite?.match(/^([a-f0-9]{64})\.([a-f0-9]{64})$/);
  if (!parts) throw new RoomError(onlineText.badInvite, "invalid_invite");
  return session.parse(await client("/" + parts[1] + "/join", { version, invite: parts[2] }));
}
