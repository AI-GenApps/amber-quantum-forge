import type { Send } from "@repo/duo-protocol";
import { type Packet, packet, parse } from "@repo/duo-protocol/party";
import { Diagnostics, developerMode } from "../diagnostics";
import type { Transport } from "../lobby";
import type { Metrics } from "../metrics";
import type { Listener } from "../peer";

export class Channels {
  readonly diagnostics = developerMode() ? new Diagnostics() : null;
  private control: RTCDataChannel;
  private motion: RTCDataChannel;
  private count = 0;
  private since = 0;
  private pending?: Extract<Packet, { type: "pair" }>;
  private receiver?: (value: Extract<Packet, { type: "pair" }>, motion: boolean) => void;
  social?: (value: Exclude<Packet, { type: "pair" }>) => void;
  opened?: () => void;
  constructor(
    private pc: RTCPeerConnection,
    private lost: () => void,
  ) {
    this.control = pc.createDataChannel("room", { negotiated: true, id: 10 });
    this.motion = pc.createDataChannel("motion", {
      negotiated: true,
      id: 11,
      ordered: false,
      maxRetransmits: 0,
    });
    for (const channel of [this.control, this.motion]) {
      channel.onopen = () => {
        if (this.ready) {
          void this.diagnostics?.opened(this.pc).then(() => this.opened?.());
          this.opened?.();
        }
      };
      channel.onclose = lost;
      channel.onmessage = ({ data }) => {
        if (performance.now() - this.since >= 1000) {
          this.since = performance.now();
          this.count = 0;
        }
        const msg = parse(packet, data, 36000);
        if (!msg || ++this.count > 360) return lost();
        const motion = channel === this.motion;
        if (motion && (msg.type !== "pair" || !["input", "state"].includes(msg.frame.type)))
          return lost();
        if (msg.type !== "pair") this.social?.(msg);
        else if (this.receiver) this.receiver(msg, motion);
        else if (msg.frame.type === "hello") this.pending = msg;
      };
    }
  }
  get ready() {
    return this.control.readyState === "open" && this.motion.readyState === "open";
  }
  send(value: Packet, motion = false) {
    const channel = motion ? this.motion : this.control;
    if (channel.readyState !== "open") return;
    if (channel.bufferedAmount > 65536) {
      if (!motion) this.lost();
      return;
    }
    try {
      channel.send(JSON.stringify(value));
    } catch {
      this.lost();
    }
  }
  transport(listener: Listener, revision: number, metrics?: Metrics): Transport {
    const send: Send = (message, motion) =>
      this.send({ type: "pair", frame: message, revision }, motion);
    return {
      send,
      diagnostics: this.diagnostics,
      close: () => {
        delete this.receiver;
      },
      restart: () => this.lost(),
      listen: async () => {
        this.receiver = (msg, motion) => {
          if (
            msg.revision === revision &&
            !["select", "finishMatch", "suggest"].includes(msg.frame.type)
          )
            listener.receive(msg.frame, motion);
        };
        void this.diagnostics?.opened(this.pc);
        void metrics?.opened(this.pc);
        listener.open();
        if (this.pending) this.receiver(this.pending, false);
        delete this.pending;
      },
    };
  }
  close() {
    this.control.onclose = this.motion.onclose = null;
    this.control.close();
    this.motion.close();
  }
}
