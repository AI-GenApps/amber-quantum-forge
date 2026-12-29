import {
  credentials,
  offeredCredentials,
  partyOffer,
  root,
  savedSupport,
} from "@repo/duo-protocol/party";
import { mobileRooms, serviceOrigin } from "../origin";
import { remember, seats } from "./remembered";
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
export function prepareKey(room: string, secret: string, host: boolean, invite?: string) {
  const previous = seats(room).find((k) => k.secret === secret);
  const key = previous ?? {
    room,
    secret,
    member: random(),
    joining: host ? "" : "pending",
    ...(invite && !host ? { requested: Date.now() } : {}),
  };
  const durable = remember(key);
  if (!durable && !seats(room).some((k) => k.secret === secret))
    throw Error("Room key storage unavailable");
  try {
    sessionStorage.setItem(storageKey, (host ? "host:" : "") + room + "." + secret);
    sessionStorage.setItem(storageKey + ".version", savedSupport.version);
  } catch {
    if (!durable) throw Error("Unable to resume");
  }
  return { durable, previous };
}
export function clearResume(room: string, secret: string) {
  if (saved()?.replace(/^host:/, "") !== room + "." + secret) return;
  sessionStorage.removeItem(storageKey);
  sessionStorage.removeItem(storageKey + ".version");
  sessionStorage.removeItem(storageKey + ".state");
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
  return fetch(serviceOrigin + root + "?offer=" + savedSupport.version, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...partyOffer, versions: ["party-2"] }),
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
    if (resume && remembered.secret === data.secret)
      return { ...data, modern: true, invite: undefined };
    checked.add(remembered.member);
    const status = resume
      ? undefined
      : await summary(data.room, remembered.secret).then(
          (r) => (check ? check(r).then(() => r.status) : r.status),
          () => 0,
        );
    if (
      !resume &&
      (remembered.joining !== undefined ? status === 200 : status !== 403 && status !== 410)
    )
      return { ...data, secret: remembered.secret, modern: true, invite: undefined };
  }
  let modern = resume && tabSaved();
  if (!resume) {
    const response = await summary(data.room, data.secret).catch(() => null);
    if (check && response) await check(response);
    if (response?.status === 403 || response?.status === 410) throw Error("Invalid invitation");
    modern = !!response?.ok;
    const concurrent = seats(data.room).find(
      (k) => k.joining === undefined && !checked.has(k.member),
    );
    if (concurrent) return { ...data, secret: concurrent.secret, modern: true, invite: undefined };
  }
  return {
    ...data,
    modern,
    secret: resume ? data.secret : random(),
    invite: resume ? undefined : data.secret,
  };
}
