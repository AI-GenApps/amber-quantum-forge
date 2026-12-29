import { isTable } from "@repo/duo-protocol/games";
import type { Roster } from "@repo/duo-protocol/party";
import { Network } from "./network";
import { openRoom } from "./socket";
export abstract class RoomSocket extends Network {
  protected stopped = false;
  protected room = "";
  protected secret = "";
  protected ws?: WebSocket;
  private invitation: string | undefined;
  retrying = false;
  code = "";
  waiting = false;
  protected abstract share(invite: string): void;
  protected abstract sync(r: Roster, ws: WebSocket): void;
  abstract fail(text: string): void;
  abstract save(): void;
  protected connect(invite?: string) {
    if (this.stopped) return;
    this.invitation = invite;
    if (this.exhausted || this.suspended) return;
    this.ws = openRoom(
      this.room,
      this.secret,
      invite,
      (ws, msg) => {
        if (ws !== this.ws || this.stopped) return;
        if (msg.type === "pending") {
          this.code = msg.code;
          this.waiting = msg.waiting;
        }
        if (msg.type === "invite") this.share(msg.invite);
        if (msg.type === "roster") this.sync(msg, ws);
        if (msg.type === "signal") {
          const link = this.links.get(msg.peer);
          if (link?.epoch === msg.epoch) void link.negotiate(msg);
        }
        this.refresh();
      },
      (ws, code) => {
        if (this.stopped || ws !== this.ws) return;
        if (code === 4001) return this.fail("Host left. Start a new room.");
        if (code === 4002) return this.fail("Room full.");
        if (code === 4004) return this.fail("Game already started.");
        if (code === 4003) return this.fail("Room unavailable. Ask for a new code.");
        this.group.pair?.listener.interrupted();
        this.retrying = true;
        this.clear();
        this.future = null;
        if (this.suspended) return;
        const delay = this.recovery.delay(!!this.roster || this.retryingResume);
        if (delay === null) this.unavailable = true;
        else
          window.setTimeout(() => {
            if (this.ws === ws) this.connect(this.roster ? undefined : invite);
          }, delay);
        this.refresh();
      },
    );
  }
  get signalled() {
    return this.ws?.readyState === 1 && !this.retrying;
  }
  retry() {
    this.clear();
    this.ws?.close();
    this.recovery.reset();
    this.retrying = true;
    this.unavailable = typeof RTCPeerConnection === "undefined";
    this.connect(this.roster ? undefined : this.invitation);
    this.refresh();
  }
  protected retryingResume = false;
  private hidden = document.hidden;
  protected get suspended() {
    const game = this.roster?.selected;
    return !!(this.hidden && game && !isTable(game));
  }
  visibility(hidden: boolean) {
    const was = this.suspended;
    this.hidden = hidden;
    if (hidden) this.save();
    if (this.suspended) {
      this.group.pair?.listener.interrupted();
      this.clear();
      this.retrying = true;
      this.ws?.close();
      this.refresh();
    } else if (was && !this.hidden) this.connect();
  }
  get available() {
    return (
      !this.suspended &&
      !this.exhausted &&
      this.signalled &&
      this.roster?.members.every((m) => m.online)
    );
  }
  override get connected() {
    return this.available && (isTable(this.roster?.selected) || super.connected);
  }
  protected clear() {
    for (const l of this.links.values()) l.close();
    this.links.clear();
  }
}
