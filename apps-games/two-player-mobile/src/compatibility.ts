import { partyOffer } from "@repo/duo-protocol/party";
import { mobileRooms, serviceOrigin } from "../../two-player-shared/src/online/origin";
import { version } from "../release.json";

// english: only thrown to stop the attempt; the notice words it from the mobile messages.
export const updateMessage = "Update the app to join this room";

export async function requiresUpdate(current = version) {
  try {
    const res = await fetch(serviceOrigin + "/api/duo/mobile", {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return false;
    const { minimumVersion } = await res.json();
    if (typeof minimumVersion !== "string" || !/^\d+\.\d+\.\d+$/.test(minimumVersion)) return false;
    const installed = current.split(".").map(Number);
    for (const [i, part] of minimumVersion.split(".").entries()) {
      if (Number(part) !== installed[i]) return Number(part) > (installed[i] ?? 0);
    }
    return false;
  } catch {
    return false;
  }
}

export async function incompatible(
  res: Response,
  versions: readonly string[] = partyOffer.versions,
) {
  if (res.status === 426) return true;
  if (!res.ok && res.status !== 400) return false;
  const data = await res
    .clone()
    .json()
    .catch(() => null);
  if (!res.ok) return data?.error === "incompatible";
  return (
    typeof data?.version === "string" &&
    (!versions.includes(data.version) ||
      (data.adapter !== undefined && data.adapter !== partyOffer.adapter) ||
      (data.game !== undefined && data.game !== partyOffer.game))
  );
}

export function installChecks(
  show: (url: string) => void,
  versions: readonly string[] = partyOffer.versions,
) {
  function stop(type: "party" | "join", invite?: string): never {
    const fragment =
      invite && /^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(invite) ? "#" + type + "=" + invite : "";
    show(serviceOrigin + "/" + fragment);
    throw Error(updateMessage);
  }
  let generation = 0;
  const invalidate = () => {
    generation++;
  };
  mobileRooms.check = async (type, invite) => {
    const attempt = ++generation;
    function verify(blocked: boolean) {
      if (attempt !== generation) throw new DOMException("Room attempt ended", "AbortError");
      if (blocked) stop(type, invite);
    }
    verify(await requiresUpdate());
    return async (res) => verify(await incompatible(res, versions));
  };
  return invalidate;
}
