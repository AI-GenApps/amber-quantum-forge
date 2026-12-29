import { restoreGuest } from "../two-player-shared/src/online/room";

export async function resumeRoom() {
  if (restoreGuest()) return "online";
  if (import.meta.env.VITE_DUO_PARTY !== "true") return null;
  const { saved, summary, clearResume } = await import(
    "../two-player-shared/src/online/party/access"
  );
  const key = /^(?:host:)?([a-f0-9]{64})\.([a-f0-9]{64})$/.exec(saved() ?? "");
  if (!key?.[1] || !key[2]) return null;
  try {
    const response = await summary(key[1], key[2], AbortSignal.timeout(2000));
    if (response.status === 410 || response.status === 403) {
      const { seats, forgetRoom } = await import(
        "../two-player-shared/src/online/party/remembered"
      );
      const member = seats(key[1]).find((k) => k.secret === key[2] && k.exiting);
      if (member) {
        forgetRoom(member.room, member.member);
        clearResume(member.room, member.secret);
        return null;
      }
      if (response.status === 410) return null;
    }
  } catch {
    return "party";
  }
  return "party";
}
