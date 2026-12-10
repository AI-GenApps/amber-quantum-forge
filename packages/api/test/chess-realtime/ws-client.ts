import { performance } from "node:perf_hooks";
import WebSocket from "ws";

export interface Received {
  at: number;
  frame: Record<string, any>;
}

/** Minimal test client: records every frame with a receive timestamp. */
export class WsClient {
  readonly frames: Received[] = [];
  closeCode: number | null = null;
  private readonly watchers = new Set<() => void>();

  private constructor(readonly socket: WebSocket) {
    socket.on("message", (data) => {
      this.frames.push({ at: performance.now(), frame: JSON.parse(data.toString()) });
      for (const watcher of Array.from(this.watchers)) watcher();
    });
    socket.on("close", (code) => {
      this.closeCode = code;
      for (const watcher of Array.from(this.watchers)) watcher();
    });
  }

  static open(url: string, protocols?: string[]): Promise<WsClient> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url, protocols);
      socket.once("open", () => resolve(new WsClient(socket)));
      socket.once("unexpected-response", (_req, res) =>
        reject(new Error(`HTTP ${res.statusCode} ${res.statusMessage}`)),
      );
      socket.once("error", reject);
    });
  }

  get protocol(): string {
    return this.socket.protocol;
  }

  send(frame: Record<string, unknown>): number {
    const at = performance.now();
    this.socket.send(JSON.stringify({ v: 1, ...frame }));
    return at;
  }

  /** Abrupt disconnect, like a dropped network: no close handshake. */
  kill(): void {
    this.socket.terminate();
  }

  of(type: string): Received[] {
    return this.frames.filter((entry) => entry.frame.t === type);
  }

  events(): Array<Record<string, any>> {
    return this.of("event").map((entry) => entry.frame);
  }

  waitFor(
    predicate: (frames: Received[]) => boolean,
    label: string,
    timeoutMs = 5_000,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const check = () => {
        if (predicate(this.frames)) {
          clearTimeout(timer);
          this.watchers.delete(check);
          resolve();
        }
      };
      const timer = setTimeout(() => {
        this.watchers.delete(check);
        reject(
          new Error(
            `timed out waiting for ${label}; got ${this.frames.map((e) => e.frame.t + (e.frame.seq ? `#${e.frame.seq}` : "")).join(",")}`,
          ),
        );
      }, timeoutMs);
      this.watchers.add(check);
      check();
    });
  }

  /** Resolves with the receive timestamp of the event frame carrying `seq`. */
  async eventAt(seq: number, timeoutMs = 5_000): Promise<number> {
    await this.waitFor(
      (frames) => frames.some((e) => e.frame.t === "event" && e.frame.seq === seq),
      `event #${seq}`,
      timeoutMs,
    );
    const found = this.frames.find((e) => e.frame.t === "event" && e.frame.seq === seq);
    if (!found) throw new Error(`event #${seq} vanished`);
    return found.at;
  }

  waitClosed(timeoutMs = 5_000): Promise<number> {
    return this.waitFor(() => this.closeCode !== null, "close", timeoutMs).then(
      () => this.closeCode as number,
    );
  }
}
