import {
  credentials,
  offeredCredentials,
  partyOffer,
  root,
  savedSupport,
} from "@repo/duo-protocol/party";
import { mobileRooms, serviceOrigin } from "../origin";
import { seats } from "./remembered";
export const random = () =>
  crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
export const storageKey =
  import.meta.env.VITE_DUO_MOBILE === "true"
    ? serviceOrigin + ":duo.party.resume"
    : "duo.party.resume";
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

export function summary(room: string, secret: string, signal?: AbortSignal) {
  return fetch(`${serviceOrigin}${root}/${room}/summary`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + secret },
    body: "{}",
    cache: "no-store",
    signal: signal ?? AbortSignal.timeout(9000),
  });
}
function create() {
  return fetch(serviceOrigin + root, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(partyOffer),
    signal: AbortSignal.timeout(9000),
  });
}
function tabSaved() {
  try {
    return sessionStorage.getItem(storageKey + ".version") === savedSupport.version;
  } catch {
    return false;
  }
}
export async function provision(host: boolean, invite?: string, resume = false) {
  const check =
    import.meta.env.VITE_DUO_MOBILE === "true"
      ? await mobileRooms.check?.("party", resume ? undefined : invite)
      : undefined;
  if (host && !resume) {
    const res = await create();
    if (check) await check(res);
    if (!res.ok) throw Error("Unavailable");
    const { version, ...data } = offeredCredentials.parse(await res.json());
    return { ...data, modern: version === savedSupport.version };
  }
  if (!invite || !/^([a-f0-9]{64})\.([a-f0-9]{64})$/.test(invite))
    throw Error("Invalid invitation");
  const [room, secret] = invite.split(".");
  const data = credentials.parse({ room, secret });
  const checked = new Set<string>();
  for (const remembered of seats(data.room)) {
    checked.add(remembered.member);
    const status = resume
      ? undefined
      : await summary(data.room, remembered.secret).then(
          (r) => (check ? check(r).then(() => r.status) : r.status),
          () => 0,
        );
    if (resume ? remembered.secret === data.secret : status !== 403 && status !== 410)
      return { ...data, secret: remembered.secret, modern: true, invite: undefined };
  }
  let modern = resume && tabSaved();
  if (!resume) {
    const response = await summary(data.room, data.secret).catch(() => null);
    if (check && response) await check(response);
    if (response?.status === 403 || response?.status === 410) throw Error("Invalid invitation");
    modern = !!response?.ok;
    const concurrent = seats(data.room).find((k) => !checked.has(k.member));
    if (concurrent) return { ...data, secret: concurrent.secret, modern: true, invite: undefined };
  }
  return {
    ...data,
    modern,
    secret: resume ? data.secret : random(),
    invite: resume ? undefined : data.secret,
  };
}
