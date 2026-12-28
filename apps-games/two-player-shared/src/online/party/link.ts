import { type Frame, frame, parse, type Signal } from "@repo/duo-protocol/party";
import { Channels } from "./channels";
export class Link {
  readonly channels: Channels;
  private pc: RTCPeerConnection;
  private channel?: RTCDataChannel;
  private stopped = false;
  private timer: number;
  private since = 0;
  private count = 0;
  incoming = 0;
  outgoing = 0;
  constructor(
    readonly peer: string,
    readonly epoch: number,
    servers: RTCIceServer[],
    private signal: (s: Signal) => void,
    private update: () => void,
    private receive: (f: Frame) => void,
    private lost: () => void,
  ) {
    const pc = new RTCPeerConnection({ iceServers: servers });
    this.pc = pc;
    this.channels = new Channels(pc, () => this.fail());
    this.timer = window.setTimeout(() => this.fail(), 20000);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") this.fail();
    };
    pc.ondatachannel = (e) => this.attach(e.channel);
    pc.onicecandidate = (e) => {
      if (e.candidate || this.stopped) return;
      const desc = pc.localDescription;
      if (desc && (desc.type === "offer" || desc.type === "answer"))
        this.signal({ type: "signal", peer, epoch, kind: desc.type, sdp: desc.sdp });
    };
  }
  private fail() {
    if (this.stopped) return;
    this.close();
    this.lost();
  }
  private attach(channel: RTCDataChannel) {
    if (this.channel || channel.label !== "party") return channel.close();
    this.channel = channel;
    channel.onopen = () => {
      clearTimeout(this.timer);
      this.update();
    };
    channel.onclose = () => this.fail();
    channel.onmessage = (e) => {
      if (this.stopped) return;
      if (performance.now() - this.since > 1000) {
        this.since = performance.now();
        this.count = 0;
      }
      const f = parse(frame, e.data);
      if (!f || ++this.count > (f.type === "roll" ? 16 : 120)) return this.fail();
      if (f.epoch !== this.epoch || f.seq <= this.incoming) return;
      this.incoming = f.seq;
      this.receive(f);
    };
  }
  get ready() {
    return this.channel?.readyState === "open";
  }
  async negotiate(msg?: Signal) {
    try {
      if (!msg) this.attach(this.pc.createDataChannel("party"));
      else await this.pc.setRemoteDescription({ type: msg.kind, sdp: msg.sdp });
      if (msg?.kind !== "answer") await this.pc.setLocalDescription();
    } catch {
      this.fail();
    }
  }
  send(f: Frame) {
    if (!this.ready || !this.channel) return;
    if (this.channel.bufferedAmount > 65536) return this.fail();
    try {
      this.channel.send(JSON.stringify(frame.parse(f)));
    } catch {
      this.fail();
    }
  }
  close() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.channel?.close();
    this.channels.close();
    this.pc.close();
  }
}
