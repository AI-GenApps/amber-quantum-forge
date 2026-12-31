export type RoomScreen = {
  room: string;
  browsing: boolean;
  result?: string | undefined;
  screen?: unknown;
  table?: unknown;
};

export const release: {
  current?: () => RoomScreen;
  restore?: RoomScreen;
  recover?: () => void;
} = {};

export function unreadableMessage(data: unknown) {
  if (!release.recover || typeof data !== "string" || data.length > 70000) return false;
  try {
    const message = JSON.parse(data);
    if (typeof message?.type !== "string") return false;
  } catch {
    return false;
  }
  release.recover();
  return true;
}
