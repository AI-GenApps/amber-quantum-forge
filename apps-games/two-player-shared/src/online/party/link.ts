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
    private servers: Promise<RTCIceServer[]>,
    private signal: (s: Signal) => void,
    private update: () => void,
    private receive: (f: Frame) => void,
    private lost: () => void,
  ) {
    const pc = new RTCPeerConnection();
    this.pc = pc;
    this.channels = new Channels(pc, () => this.fail());
    this.timer = window.setTimeout(() => {
      if (!this.ready || !this.channels.ready) this.fail();
    }, 20000);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") this.fail();
    };
    pc.ondatachannel = (e) => this.attach(e.channel);
    let sent = false;
    const publish = () => {
      if (sent || this.stopped) return;
      const desc = pc.localDescription;
      if (!desc) return;
      sent = true;
      if (desc.type === "offer" || desc.type === "answer")
        this.signal({ type: "signal", peer, epoch, kind: desc.type, sdp: desc.sdp });
    };
    let gathering = false;
    pc.onicecandidate = (e) => {
      if (!e.candidate) publish();
      else if (e.candidate.type === "relay") window.setTimeout(publish, 500);
      else if (!gathering) {
        gathering = true;
        window.setTimeout(publish, 5000);
      }
    };
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === "complete") publish();
    };
  }
  get closed() {
    return this.stopped;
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
      if (msg?.kind !== "answer") {
        const iceServers = await this.servers;
        if (this.stopped) return;
        this.pc.setConfiguration({ ...this.pc.getConfiguration(), iceServers });
      }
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
