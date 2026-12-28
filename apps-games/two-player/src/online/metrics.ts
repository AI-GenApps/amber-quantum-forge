import type { Snapshot } from "@repo/duo-protocol";
import { type Failure, type Metric, metric } from "@repo/duo-protocol/metrics";
import { permitted } from "./consent";
import { selectedPath } from "./diagnostics";

type Props = Metric["properties"];
type Game = Exclude<Props["game"], "unknown">;
type Event = Metric["event"];
type Details = Partial<Omit<Props, "game" | "role" | "path">>;
const ms = (value: number) => Math.max(0, Math.min(7200000, Math.round(value)));
let analytics: Promise<typeof import("./posthog")> | undefined;
export function transmit(payload: Metric) {
  if (!permitted()) return;
  const safe = metric.safeParse(payload);
  if (!safe.success) return;
  analytics ??= import("./posthog");
  void analytics
    .then(({ capture }) => capture(safe.data))
    .catch(() => {
      analytics = undefined;
      if (import.meta.env.DEV) console.warn("Statistics unavailable");
    });
}
export function observe(host: boolean, game: Props["game"], restored = false) {
  if (!permitted() || !crypto.randomUUID) return;
  return new Metrics(host, game, crypto.randomUUID(), transmit, restored);
}
export class Metrics {
  private admittedAt: number | null = null;
  private startedGames = 0;
  private completedGames = 0;
  private switches = 0;
  private count = 0;
  private ended = false;
  private joined = false;
  private established = false;
  private started = performance.now();
  private setup: number | null = null;
  private interruption: number | null = null;
  private playing = false;
  private ready = false;
  private lastRound = 0;
  private reconnects = 0;
  private total = 0;
  private samples = 0;
  private path: Props["path"] = "unknown";
  private epoch = 0;
  sent = 0;
  received = 0;
  constructor(
    private host: boolean,
    private game: Props["game"],
    private id: string,
    private send: (payload: Metric) => void,
    private restored = false,
  ) {
    if (!restored) this.emit(host ? "multiplayer_selected" : "invite_opened");
  }
  private emit(event: Event, details: Details = {}) {
    if (this.ended) return;
    this.send({
      event,
      distinct_id: this.id,
      properties: {
        role: this.host ? "host" : "guest",
        game: this.game,
        path: this.path,
        ...details,
      },
    });
  }
  attempt() {
    if (this.joined) return;
    this.joined = true;
    if (!this.host && !this.restored) {
      this.setup = performance.now();
      this.emit("join_attempted");
    }
  }
  admitted(game: Game | null) {
    if (this.admittedAt !== null) return;
    this.admittedAt = performance.now();
    this.game = game ?? "unknown";
    if (this.restored) return;
    this.emit("mode_changed", { mode: "multiple_phones" });
    if (this.host) {
      this.emit("invite_created");
      this.emit("room_created", { player_count: 1 });
      this.count = 1;
      if (game) this.emit("game_selected");
    } else this.emit("room_joined", { player_count: 2 });
  }
  players(n: number) {
    if (!this.host || this.count === n) return;
    this.count = n;
    this.emit("room_player_count_changed", { player_count: n });
  }
  suggest(game: Game) {
    if (!this.host) this.emit("game_suggested", { suggested_game: game });
  }
  pairing() {
    if (this.ended) return;
    if (!this.established) {
      this.setup ??= performance.now();
      return;
    }
    if (this.interruption !== null) return;
    this.interruption = performance.now();
    this.players(1);
    this.emit("connection_interrupted");
  }
  async opened(pc: RTCPeerConnection) {
    const epoch = ++this.epoch;
    this.path = "unknown";
    const path = await selectedPath(pc);
    if (epoch === this.epoch) this.path = path === "relay" ? "turn" : path;
  }
  connected(count = 2) {
    this.players(count);
    if (!this.established) {
      this.established = true;
      if (this.restored) return;
      this.emit("connection_established", {
        setup_ms: ms(performance.now() - (this.setup ?? this.started)),
      });
    } else if (this.interruption !== null) {
      this.reconnects++;
      this.emit("reconnect_succeeded", { recovery_ms: ms(performance.now() - this.interruption) });
      this.interruption = null;
    }
  }
  latency(rtt: number) {
    if (rtt >= 0 && rtt <= 2000) {
      this.samples++;
      this.total += rtt;
    }
  }
  switch(game: Game) {
    if (this.game === game) return;
    const previous = this.game;
    this.game = game;
    this.ready = false;
    if (this.host) this.emit("game_selected");
    if (this.host && previous !== "unknown") {
      this.switches++;
      this.emit("game_switched", { previous_game: previous });
    }
  }
  abandon() {
    if (this.playing) this.emit("game_abandoned");
    this.playing = this.ready = false;
  }
  rematch() {
    this.emit("rematch_requested");
  }
  bothReady() {
    if (this.host && !this.playing && !this.ready) {
      this.ready = true;
      this.emit("both_players_ready");
    }
  }
  start() {
    if (!this.host || this.playing) return;
    this.playing = true;
    this.startedGames++;
    this.lastRound = 0;
    this.emit("game_started");
  }
  state({ phase, round }: Pick<Snapshot, "phase" | "round">) {
    if (!this.playing || !this.host) return;
    if ((phase === "round-end" || phase === "match-end") && round > this.lastRound) {
      this.lastRound = round;
      this.emit("round_completed", { round });
    }
    if (phase === "match-end") {
      this.playing = false;
      this.ready = false;
      this.completedGames++;
      this.emit("game_completed");
    }
  }
  end(failure?: Failure) {
    if (this.ended) return;
    const now = performance.now();
    const reason = failure ?? "cancelled";
    if (this.interruption !== null)
      this.emit("reconnect_failed", { failure: reason, recovery_ms: ms(now - this.interruption) });
    else if (this.joined && !this.established)
      this.emit("connection_failed", {
        failure: reason,
        setup_ms: ms(now - (this.setup ?? this.started)),
      });
    if (this.host && this.playing) this.emit("game_abandoned", { failure: reason });
    if (this.admittedAt === null && this.joined && !this.restored)
      this.emit(this.host ? "room_create_failed" : "room_join_failed", { failure: reason });
    if (this.admittedAt !== null) {
      if (this.host)
        this.emit("room_session_ended", {
          duration_ms: ms(now - this.admittedAt),
          matches_started: this.startedGames,
          matches_completed: this.completedGames,
          switches: this.switches,
          reconnects: this.reconnects,
        });
      if (!this.restored || this.established) this.emit("mode_changed", { mode: "one_phone" });
    }
    this.emit("multiplayer_session_ended", {
      duration_ms: ms(now - this.started),
      reconnects: this.reconnects,
      sent_bytes: this.sent,
      received_bytes: this.received,
      ...(this.samples ? { mean_rtt_ms: Math.round(this.total / this.samples) } : {}),
      ...(failure ? { failure } : {}),
    });
    this.ended = true;
  }
}
