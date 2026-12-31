import { decode, type PictureFrame, streams } from "@repo/duo-protocol/stream";
import { info } from "./saved-delivery";
import type { Saved } from "./saved-state";

export class TvStream {
  initialized = false;
  private paused = false;
  private leader: WebSocket | undefined;
  private viewers = new Map<WebSocket, Set<number>>();
  private match = "";
  private game = "";
  private latest: PictureFrame | undefined;
  private next = 0;
  private serial = 0;
  remember(s: Saved) {
    if (
      s.finished &&
      this.latest?.phase === "match-end" &&
      this.latest.matchId === s.finished.matchId
    )
      s.finished.picture = this.latest;
  }
  sync(s: Saved | undefined, sockets: Map<string, WebSocket>) {
    this.initialized = true;
    const active = s?.active;
    const match = active?.matchId ?? s?.finished?.matchId;
    if (this.match !== match) {
      this.viewers.clear();
      this.latest = s?.finished?.matchId === match ? s?.finished?.picture : undefined;
      this.next = 0;
      this.match = match ?? "";
    }
    this.game = active?.game ?? "";
    const connection = s?.members.find(
      (m) => m.id === active?.playerIds[0] && m.online,
    )?.connection;
    this.paused = s?.phase === "paused";
    this.leader =
      connection && (s?.phase === "playing" || (this.paused && !this.latest)) && streams(this.game)
        ? sockets.get(connection)
        : undefined;
    const previous = this.viewers;
    this.viewers = new Map();
    if (!s?.tv) return;
    for (const ws of sockets.values()) {
      if (info(ws).viewer !== s.tv.id) continue;
      this.viewers.set(ws, previous.get(ws) ?? new Set());
      if (!previous.has(ws) && this.latest) this.send(ws, this.latest);
    }
  }
  private send(ws: WebSocket, frame: PictureFrame) {
    if (ws.readyState !== 1) return;
    try {
      this.viewers.get(ws)?.add(this.serial);
      ws.send(JSON.stringify({ type: "picture", serial: this.serial, frame }));
    } catch {
      console.warn("TV picture delivery failed");
      this.viewers.delete(ws);
    }
  }
  receive(ws: WebSocket, raw: string, now: number) {
    if (raw.startsWith("seen:")) {
      if (raw.length > 21) return;
      const seq = Number(raw.slice(5));
      const pending = this.viewers.get(ws);
      if (pending?.delete(seq) && !pending.size && this.latest && seq < this.serial)
        this.send(ws, this.latest);
      return;
    }
    if (
      !this.leader ||
      ws !== this.leader ||
      !this.viewers.size ||
      raw.length > 8192 ||
      now + 250 < this.next
    )
      return;
    this.next = Math.max(this.next, now) + 80;
    let value: unknown;
    try {
      value = JSON.parse(raw.slice(3));
    } catch {
      return;
    }
    const frame = decode(value);
    if (!frame || frame.game !== this.game || frame.matchId !== this.match) return;
    if (this.latest && frame.tick <= this.latest.tick) return;
    this.latest = frame;
    if (this.paused) this.leader = undefined;
    this.serial++;
    for (const [viewer, seen] of this.viewers) if (seen.size < 3) this.send(viewer, frame);
  }
}
