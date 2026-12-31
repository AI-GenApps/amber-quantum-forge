import {
  decode,
  type Frame,
  frame,
  type RoomClient,
  type Session,
  type Signal,
  signal,
  ticket,
} from "@repo/duo-protocol";
import type { Failure } from "@repo/duo-protocol/metrics";
import { RoomError, request, root } from "./client";
import { Diagnostics, developerMode } from "./diagnostics";
import type { Metrics } from "./metrics";
import { completes } from "./negotiation";
import { unreadableMessage } from "./release";

export interface Listener {
  open(): void;
  receive(message: Frame, motion: boolean): void;
  interrupted(): void;
  fail(reason: string, category?: Failure): void;
  pairing(): void;
}
export class Peer {
  readonly diagnostics = developerMode() ? new Diagnostics() : null;
  private socket?: WebSocket;
  private pc?: RTCPeerConnection;
  private reliable?: RTCDataChannel;
  private motion?: RTCDataChannel;
  private pending: RTCIceCandidateInit[] = [];
  private stopped = false;
  private retries = 0;
  private retry = 0;
  private queue = Promise.resolve();
  private servers?: RTCIceServer[];
  private ready = false;
  private offerWait = 0;
  private offeredAt = -Infinity;
  private messages = 0;
  private windowStart = 0;
  constructor(
    private session: Session,
    private events: Listener,
    private client: RoomClient = request,
    private metrics?: Metrics,
    public epoch = 0,
  ) {}
  private api(action: string) {
    return this.client("/" + this.session.room + "/" + action, {}, this.session.secret);
  }
  async listen() {
    try {
      const auth = ticket.parse(await this.api("ticket"));
      if (this.stopped) return;
      const url = new URL(root + "/" + this.session.room + "/signal", location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(url);
      this.socket = socket;
      socket.onopen = () => this.signal({ type: "auth", ...auth });
      socket.onmessage = ({ data }) => {
        const msg = decode(signal, data, 70000);
        if (this.socket !== socket) return;
        if (!msg) return unreadableMessage(data);
        this.retries = 0;
        this.queue = this.queue
          .then(() => this.handle(msg))
          .catch((error: unknown) => {
            if (!this.stopped)
              this.events.fail(
                error instanceof Error && error.message === "The connection service is unavailable."
                  ? error.message
                  : "Connection failed. Create a new invite.",
                error instanceof RoomError ? error.category : "network",
              );
          });
      };
      socket.onclose = ({ reason }) => {
        if (this.stopped || this.socket !== socket) return;
        if (reason === "replaced") {
          this.close(false);
          return this.events.fail("This room is open in another tab.", "left");
        }
        if (reason === "left") {
          this.events.fail("Your friend left.", "left");
          return;
        }
        this.retryLater();
      };
    } catch {
      this.retryLater();
    }
  }
  private retryLater() {
    if (this.stopped) return;
    if (++this.retries > 6) {
      if (!this.ready) this.events.fail("Room unreachable. Start again.");
      return;
    }
    this.retry = window.setTimeout(
      () => void this.listen(),
      Math.min(4000, 400 * 2 ** this.retries),
    );
  }
  private signal(msg: Signal) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(msg));
  }
  private attach(channel: RTCDataChannel) {
    const motion = channel.label === "motion";
    if (motion) this.motion = channel;
    else this.reliable = channel;
    channel.onopen = () => {
      if (
        !this.ready &&
        this.reliable?.readyState === "open" &&
        this.motion?.readyState === "open"
      ) {
        this.ready = true;
        if (this.pc) void this.diagnostics?.opened(this.pc);
        if (this.pc) void this.metrics?.opened(this.pc);
        this.events.open();
      }
    };
    channel.onclose = () => {
      if (!this.stopped && this.ready && (channel === this.motion || channel === this.reliable))
        this.restart();
    };
    channel.onmessage = ({ data }) => {
      if (this.stopped || !(channel === this.motion || channel === this.reliable)) return;
      if (performance.now() - this.windowStart >= 1000) {
        this.windowStart = performance.now();
        this.messages = 0;
      }
      const msg = decode(frame, data);
      if (
        !msg ||
        ++this.messages > 360 ||
        (motion && msg.type !== "input" && msg.type !== "state")
      ) {
        this.events.fail("Connection interrupted. Try a new invite.");
        return;
      }
      if (this.metrics) this.metrics.received += data.length;
      this.events.receive(msg, motion);
    };
  }
  send = (message: Frame, motion = false) => {
    const channel = motion ? this.motion : this.reliable;
    if (channel?.readyState !== "open") return;
    const raw = JSON.stringify(message);
    this.diagnostics?.send(raw.length, channel.bufferedAmount, channel.bufferedAmount > 65536);
    if (channel.bufferedAmount > 65536) {
      if (!motion) this.restart();
      return;
    }
    channel.send(raw);
    if (this.metrics) this.metrics.sent += raw.length;
  };
  private async build(epoch: number) {
    this.reset();
    this.epoch = epoch;
    if (!this.servers) {
      const result = await this.api("ice");
      if (
        !result ||
        typeof result !== "object" ||
        !("iceServers" in result) ||
        !Array.isArray(result.iceServers)
      )
        throw new Error("Invalid ICE configuration.");
      this.servers = result.iceServers;
    }
    if (this.stopped) throw new Error("Closed");
    const pc = new RTCPeerConnection({
      iceServers: this.servers,
      iceTransportPolicy:
        import.meta.env.MODE === "staging" && import.meta.env.VITE_DUO_RELAY === "true"
          ? "relay"
          : "all",
    });
    this.pc = pc;
    pc.onicecandidate = ({ candidate: c }) => {
      if (c && this.pc === pc)
        this.signal({
          type: "candidate",
          epoch,
          candidate: c.candidate,
          sdpMid: c.sdpMid,
          sdpMLineIndex: c.sdpMLineIndex,
        });
    };
    pc.onconnectionstatechange = () => {
      if (this.pc === pc && pc.connectionState === "failed") this.restart();
    };
    this.attach(pc.createDataChannel("control", { negotiated: true, id: 0 }));
    this.attach(
      pc.createDataChannel("motion", {
        negotiated: true,
        id: 1,
        ordered: false,
        maxRetransmits: 0,
      }),
    );
    return pc;
  }
  private async negotiate(pc: RTCPeerConnection, operation: Promise<void>) {
    const completed = await completes(operation);
    if (this.stopped || this.pc !== pc) return false;
    if (!completed) {
      this.reset();
      this.restart();
    }
    return completed;
  }
  private async handle(msg: Signal) {
    if (this.stopped) return;
    const host = this.session.seat === "p1";
    if (msg.type === "paired" || msg.type === "restart") {
      if (msg.type === "paired" && this.ready) return;
      if (
        host &&
        !this.ready &&
        this.pc?.signalingState === "have-local-offer" &&
        performance.now() - this.offeredAt < 2000
      )
        return;
      this.diagnostics?.paired();
      this.events.pairing();
      if (!host) {
        clearTimeout(this.offerWait);
        const epoch = this.epoch;
        this.offerWait = window.setTimeout(() => {
          if (!this.stopped && !this.ready && this.epoch === epoch)
            this.signal({ type: "restart" });
        }, 3500);
        return;
      }
      const pc = await this.build(this.epoch + 1);
      if (!(await this.negotiate(pc, pc.setLocalDescription()))) return;
      this.offeredAt = performance.now();
      this.signal({ type: "offer", epoch: this.epoch, sdp: pc.localDescription?.sdp ?? "" });
      return;
    }
    if (!("epoch" in msg) || msg.epoch < this.epoch) return;
    if (msg.type === "offer" && !host && msg.epoch > this.epoch) {
      if (this.ready) this.events.interrupted();
      const pc = await this.build(msg.epoch);
      if (!(await this.negotiate(pc, pc.setRemoteDescription({ type: "offer", sdp: msg.sdp }))))
        return;
      if (!(await this.negotiate(pc, pc.setLocalDescription()))) return;
      this.signal({ type: "answer", epoch: this.epoch, sdp: pc.localDescription?.sdp ?? "" });
    } else if (this.pc && msg.epoch === this.epoch) {
      if (msg.type === "answer" && host && this.pc.signalingState === "have-local-offer")
        if (
          !(await this.negotiate(
            this.pc,
            this.pc.setRemoteDescription({ type: "answer", sdp: msg.sdp }),
          ))
        )
          return;
      if (msg.type === "candidate") this.pending.push(msg);
    }
    if (this.pc?.remoteDescription)
      for (const candidate of this.pending.splice(0))
        if (!(await this.negotiate(this.pc, this.pc.addIceCandidate(candidate)))) return;
  }
  restart() {
    if (this.stopped) return;
    this.events.interrupted();
    this.ready = false;
    if (this.socket?.readyState !== WebSocket.OPEN) {
      this.retries = 0;
      clearTimeout(this.retry);
      void this.listen();
      return;
    }
    if (this.session.seat === "p1")
      this.queue = this.queue
        .then(() => this.handle({ type: "restart" }))
        .catch(() => this.events.fail("Reconnect failed."));
    else {
      this.reset();
      this.signal({ type: "restart" });
    }
  }
  private reset() {
    this.ready = false;
    this.pending = [];
    this.pc?.close();
  }
  close(leave = true) {
    if (this.stopped) return;
    this.stopped = true;
    clearTimeout(this.offerWait);
    clearTimeout(this.retry);
    this.reset();
    this.socket?.close();
    if (!leave) return;
    const cleanup = this.client("/" + this.session.room, null, this.session.secret);
    void cleanup.catch(() => console.warn("Room cleanup deferred to expiry"));
  }
}
