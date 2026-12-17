import { EventEmitter } from "node:events";
import { InMemoryChessStore } from "../memory-store";
import { ChessRealtimePublisher } from "../publish";
import { ChessService, type ChessServiceOptions } from "../service";
import type { ChessStore } from "../store";
import type { FanoutBus } from "./bus";
import { ChessRealtimeHub, type RealtimeHubOptions } from "./hub";
import type { ServerFrame } from "./protocol";
import { ChessSocketSession, type SocketLike } from "./session";

/// Test support for the realtime layer (no network, no Redis).

export class FakeSocket extends EventEmitter {
  readyState = 1;
  readonly frames: ServerFrame[] = [];
  closeCode: number | null = null;
  private readonly watchers = new Set<() => void>();

  send(data: string): void {
    this.frames.push(JSON.parse(data) as ServerFrame);
    for (const watcher of Array.from(this.watchers)) watcher();
  }

  close(code = 1000): void {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.closeCode = code;
    this.emit("close", code, Buffer.from(""));
    for (const watcher of Array.from(this.watchers)) watcher();
  }

  terminate(): void {
    this.close(1006);
  }

  ping(): void {}

  /** What a client sends. */
  receive(frame: Record<string, unknown>): void {
    this.emit("message", Buffer.from(JSON.stringify({ v: 1, ...frame })), false);
  }

  receiveRaw(text: string): void {
    this.emit("message", Buffer.from(text), false);
  }

  of<T extends ServerFrame["t"]>(type: T): Array<Extract<ServerFrame, { t: T }>> {
    return this.frames.filter((frame) => frame.t === type) as Array<Extract<ServerFrame, { t: T }>>;
  }

  /** Resolves when `predicate` holds for the frames received so far. */
  waitFor(predicate: (frames: ServerFrame[]) => boolean, timeoutMs = 2_000): Promise<void> {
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
            `timed out; frames: ${JSON.stringify(this.frames.map((f) => f.t + ("seq" in f ? `#${f.seq}` : "")))}`,
          ),
        );
      }, timeoutMs);
      this.watchers.add(check);
      check();
    });
  }

  waitForFrame(type: ServerFrame["t"], count = 1, timeoutMs = 2_000): Promise<void> {
    return this.waitFor((frames) => frames.filter((f) => f.t === type).length >= count, timeoutMs);
  }
}

export interface TestInstance {
  service: ChessService;
  hub: ChessRealtimeHub;
  connect(uid: string): { socket: FakeSocket; session: ChessSocketSession };
}

/** One server "instance": its own hub and service, sharing `store` and (maybe) a bus backend with its siblings. */
export function createInstance(options: {
  store: ChessStore;
  bus: FanoutBus;
  hub?: Partial<RealtimeHubOptions>;
  /** Extra service options (a clock, bot policy and chooser). */
  service?: Partial<Omit<ChessServiceOptions, "store" | "publisher">>;
}): TestInstance {
  let service!: ChessService;
  const hub = new ChessRealtimeHub({
    getService: () => service,
    bus: options.bus,
    log: () => {},
    ...options.hub,
  });
  service = new ChessService({
    ...options.service,
    store: options.store,
    publisher: new ChessRealtimePublisher(hub),
  });
  return {
    service,
    hub,
    connect(uid) {
      const socket = new FakeSocket();
      const session = new ChessSocketSession(hub, socket as unknown as SocketLike, uid);
      session.start();
      return { socket, session };
    },
  };
}

export const newStore = (): ChessStore => new InMemoryChessStore();

/** Creates a casual room match between `white` and `black` through `service` and returns its id. */
export async function startMatch(
  service: ChessService,
  white: string,
  black: string,
  control = { baseSeconds: 300, incrementSeconds: 0 },
): Promise<string> {
  const room = await service.createRoom(white, { ...control, rated: false, hostColor: "white" });
  return (await service.joinRoom(black, room.code)).match.id;
}

let moveCounter = 0;
export const moveFrame = (uci: string, expectedSeq: number) => ({
  t: "move",
  clientMoveId: `ws-move-${String(++moveCounter).padStart(6, "0")}`,
  uci,
  expectedSeq,
  thinkMs: 0,
});

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
