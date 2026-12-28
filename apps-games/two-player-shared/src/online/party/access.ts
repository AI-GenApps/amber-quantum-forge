import { credentials, root, support } from "@repo/duo-protocol/party";
import { serviceOrigin } from "../origin";
export const random = () =>
  crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
export const storageKey = "duo.party.resume";
export function saved() {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}
export async function ice(room: string, secret: string) {
  const res = await fetch(serviceOrigin + root + "/" + room + "/ice", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + secret },
    body: "{}",
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw Error("Unavailable");
  const data = await res.json();
  if (!Array.isArray(data.iceServers)) throw Error("Unavailable");
  return data.iceServers as RTCIceServer[];
}

export async function provision(host: boolean, invite?: string, resume = false) {
  if (host && !resume) {
    const res = await fetch(serviceOrigin + root, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(support),
      signal: AbortSignal.timeout(9000),
    });
    return credentials.parse(await res.json());
  }
  if (!invite || !/^([a-f0-9]{64})\.([a-f0-9]{64})$/.test(invite))
    throw Error("Invalid invitation");
  const [room, secret] = invite.split(".");
  const data = credentials.parse({ room, secret });
  return {
    ...data,
    secret: resume ? data.secret : random(),
    invite: resume ? undefined : data.secret,
  };
}
