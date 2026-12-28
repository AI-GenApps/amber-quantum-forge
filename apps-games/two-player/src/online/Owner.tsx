import { createContext } from "preact";
import type { Lobby } from "./lobby";

export class RoomOwner {
  current: Lobby | null = null;
  back: (() => void) | null = null;
  private release: (() => void) | null = null;
  attach(lobby: Lobby) {
    this.close();
    this.current = lobby;
    const background = () => (document.hidden ? lobby.pause() : lobby.tick());
    const timer = setInterval(() => {
      lobby.tick();
      if (lobby.status === "invite" || (lobby.status === "lobby" && lobby.peer.diagnostics))
        lobby.change();
    }, 500);
    document.addEventListener("visibilitychange", background);
    this.release = () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", background);
      lobby.close();
    };
  }
  close() {
    if (this.current) this.release?.();
    this.current = null;
    this.release = null;
  }
}
export const Owner = createContext<RoomOwner | null>(null);
