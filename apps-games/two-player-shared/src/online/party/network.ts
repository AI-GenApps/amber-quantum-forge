import { isTable } from "@repo/duo-protocol/games";
import type { Roster } from "@repo/duo-protocol/party";
import type { Group } from "./group";
import { Link } from "./link";
import { Race } from "./race";

export abstract class Network extends Race {
  abstract readonly group: Group;
  protected abstract ws?: WebSocket;
  protected abstract ready(): void;
  protected abstract send(value: unknown): void;
  private servers: Promise<RTCIceServer[]> | undefined;
  private attempts = 0;
  private restart(ws: WebSocket) {
    if (ws !== this.ws || ws.readyState !== 1) return;
    if (++this.attempts <= 2) ws.close();
    else {
      this.peerUnavailable = true;
      this.refresh();
    }
  }
  protected syncLinks(
    r: Roster,
    me: Roster["members"][number],
    ws: WebSocket,
    load: () => Promise<RTCIceServer[]>,
  ) {
    if (!r.selected || isTable(r.selected)) {
      this.attempts = 0;
      this.peerUnavailable = typeof RTCPeerConnection === "undefined";
    }
    const peers = r.members.filter(
      (m) => m.online && m.id !== r.you && (this.host || m.seat === 1),
    );
    for (const [id, link] of this.links) {
      if (!peers.some((p) => p.id === id && (this.host ? p : me).epoch === link.epoch)) {
        link.close();
        this.links.delete(id);
      }
    }
    for (const p of peers) {
      const current = this.links.get(p.id);
      if (current) {
        if (current.closed && !this.host && r.selected && !isTable(r.selected)) this.restart(ws);
        continue;
      }
      if (this.peerUnavailable) continue;
      this.servers ??= load().catch(() => {
        this.servers = undefined;
        return [];
      });
      try {
        this.attach(p.id, (this.host ? p : me).epoch, ws, this.servers);
      } catch {
        this.peerUnavailable = true;
      }
    }
  }
  peerUnavailable = typeof RTCPeerConnection === "undefined";
  private attach(id: string, epoch: number, ws: WebSocket, servers: Promise<RTCIceServer[]>) {
    const link = new Link(
      id,
      epoch,
      servers,
      (msg) => this.send(msg),
      () => this.ready(),
      (f) => this.receive(id, f),
      () => {
        if (!this.roster?.selected || isTable(this.roster.selected)) return;
        if (this.host) {
          this.group.pair?.listener.interrupted();
          this.act("pause");
          this.refresh();
        } else
          window.setTimeout(() => {
            if (
              this.links.get(id) === link &&
              this.roster?.selected &&
              !isTable(this.roster.selected)
            )
              this.restart(ws);
          }, 350);
      },
    );
    this.links.set(id, link);
    this.group.attach(id, link, () => {
      this.attempts = 0;
      this.ready();
    });
    if (this.host) void link.negotiate();
  }
}
