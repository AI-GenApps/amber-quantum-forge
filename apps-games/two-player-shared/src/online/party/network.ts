import { manifest, type Roster } from "@repo/duo-protocol/party";
import type { Group } from "./group";
import { Link } from "./link";
import { Race } from "./race";
import { RecoveryWindow } from "./recovery";

export abstract class Network extends Race {
  abstract readonly group: Group;
  protected abstract ws?: WebSocket;
  protected abstract ready(): void;
  protected abstract send(value: unknown): void;
  private ack = "";
  countUntil = 0;
  get raceCountdown() {
    return this.roster?.selected === manifest.game && this.roster.phase === "starting"
      ? Math.max(0, Math.ceil((this.countUntil - Date.now()) / 1000))
      : 0;
  }
  protected countdown(r: Roster) {
    const key = r.generation + "." + r.revision;
    if (
      r.phase === "paused" &&
      !r.ended &&
      !r.pausedBy &&
      r.selected === manifest.game &&
      this.leader &&
      this.connected &&
      this.ack !== key
    ) {
      this.ack = key;
      this.act(this.savedRoom ? "start" : "ready");
    }
    if (!this.watching && r.phase === "starting" && this.connected && this.ack !== "start" + key) {
      this.ack = "start" + key;
      const delay = r.selected === manifest.game ? 3000 : 1000;
      this.countUntil = Date.now() + delay;
      window.setTimeout(() => {
        if (this.roster?.phase === "starting" && this.ack === "start" + key && this.connected)
          this.act("ack");
      }, delay);
    }
  }
  private servers: Promise<RTCIceServer[]> | undefined;
  private refreshAt = 0;
  protected recovery = new RecoveryWindow();
  get exhausted() {
    return this.recovery.exhausted;
  }
  private restart(ws: WebSocket) {
    if (this.exhausted) {
      this.unavailable = true;
      this.refresh();
      return;
    }
    if (ws !== this.ws || ws.readyState !== 1) return;
    ws.close();
  }
  protected syncLinks(
    r: Roster,
    me: Roster["members"][number],
    ws: WebSocket,
    load: () => Promise<RTCIceServer[]>,
  ) {
    if (!r.selected || r.ended || this.usesTable(r.selected)) {
      this.recovery.reset();
      this.unavailable = typeof RTCPeerConnection === "undefined";
    }
    if (this.exhausted) return;
    const peers =
      this.watching ||
      (this.savedRoom && r.members.length > 2 && (!r.selected || this.usesTable(r.selected)))
        ? []
        : this.players.filter(
            (m) => m.online && m.id !== r.you && (this.leader || m === this.players[0]),
          );
    for (const [id, link] of this.links) {
      if (!peers.some((p) => p.id === id && (this.leader ? p : me).epoch === link.epoch)) {
        link.close();
        this.links.delete(id);
      }
    }
    for (const p of peers) {
      const current = this.links.get(p.id);
      if (current) {
        if (current.closed && !this.leader && r.selected && !this.usesTable(r.selected))
          this.restart(ws);
        continue;
      }
      if (this.peerUnavailable) continue;
      if (Date.now() >= this.refreshAt) {
        this.servers = undefined;
        this.refreshAt = Date.now() + 240000;
      }
      this.servers ??= load().catch(() => {
        this.servers = undefined;
        return [];
      });
      try {
        this.attach(p.id, (this.leader ? p : me).epoch, ws, this.servers);
      } catch {
        if (r.selected && !r.ended && !this.usesTable(r.selected)) {
          this.restart(ws);
          return;
        }
        this.unavailable = true;
      }
    }
  }
  protected unavailable = typeof RTCPeerConnection === "undefined";
  get peerUnavailable() {
    return this.unavailable || this.exhausted;
  }
  private attach(id: string, epoch: number, ws: WebSocket, servers: Promise<RTCIceServer[]>) {
    const link = new Link(
      id,
      epoch,
      servers,
      (msg) => this.send(msg),
      () => this.ready(),
      (f) => this.receive(id, f),
      () => {
        if (!this.roster?.selected || this.roster.ended || this.usesTable(this.roster.selected))
          return;
        this.recovery.lost(true);
        if (this.leader) {
          this.group.pair?.listener.interrupted();
          this.refresh();
        }
        window.setTimeout(
          () => {
            if (
              this.links.get(id) === link &&
              this.roster?.selected &&
              !this.usesTable(this.roster.selected)
            )
              this.restart(ws);
          },
          this.leader ? 1500 : 350,
        );
      },
    );
    this.links.set(id, link);
    this.group.attach(id, link, () => this.ready());
    if (this.leader) void link.negotiate();
  }
}
