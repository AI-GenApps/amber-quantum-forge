import { views } from "@repo/duo-protocol";
import { isPhoneBoard, isTable } from "@repo/duo-protocol/games";
import { type Choice, manifest, type Roster, type Summary } from "@repo/duo-protocol/party";
import { preloadGame } from "../loader";
import { Lobby } from "../lobby";
import { loadProfile, saveLobby } from "../room";
import { audience } from "./audience";
import type { Link } from "./link";
import type { Session } from "./session";

export class Group {
  refreshPicture: (() => void) | undefined;
  summary: Summary = { cards: [], recent: [] };
  pair: Lobby | undefined;
  save() {
    return {
      previous: Array.from(this.previous),
      summary: this.summary,
      pair:
        this.pair && (!this.restored || this.pair.match)
          ? saveLobby(this.pair, this.pair.restored)
          : this.restored,
      recorded: this.recorded,
    };
  }
  restored: ReturnType<typeof saveLobby> | undefined;
  restore(data: ReturnType<Group["save"]>) {
    this.previous = new Map(data.previous);
    this.summary = data.summary;
    this.restored = data.pair;
    if (data.pair?.game) void preloadGame(data.pair.game).then(() => this.session.refresh());
    this.recorded = data.recorded;
  }
  private previous = new Map<number, string>();
  private links = new Map<string, Link>();
  private selected: Choice | null = null;
  private current: Link | undefined;
  private recorded = 0;
  private result = 0;
  constructor(private session: Session) {}
  private publish() {
    if (this.session.host)
      for (const link of this.links.values())
        link.channels.send({ type: "scores", summary: this.summary });
    this.session.refresh();
  }
  attach(id: string, link: Link, ready: () => void) {
    const s = this.session;
    link.channels.opened = () => {
      if (!s.host && !s.savedRoom) link.channels.send({ type: "identity", profile: loadProfile() });
      ready();
    };
    if (s.savedRoom) return;
    link.channels.social = (msg) => {
      if (s.host && msg.type === "identity") {
        const seat = s.roster?.members.find((m) => m.id === id)?.seat;
        const card = this.summary.cards.find((c) => c.seat === seat);
        if (card) {
          card.profile = msg.profile;
          this.publish();
        }
      } else if (!s.host && msg.type === "scores") {
        this.summary = msg.summary;
        s.refresh();
      }
    };
  }
  private score(game: Choice, winner: number | null) {
    if (!this.session.host || this.session.savedRoom) return;
    for (const c of this.summary.cards) {
      if (winner === null) {
        c.draws++;
        c.streak = 0;
      } else if (c.seat === winner) {
        c.wins++;
        c.streak++;
      } else {
        c.losses++;
        c.streak = 0;
      }
    }
    this.summary.recent.unshift({ game, winner });
    this.summary.recent.length = Math.min(5, this.summary.recent.length);
    this.publish();
  }
  sync(r: Roster, links: Map<string, Link>, room: string, secret: string) {
    const s = this.session;
    this.links = links;
    if (s.host && !s.savedRoom) {
      const cards = this.summary.cards;
      this.summary.cards = r.members.map((m) => {
        const prior = cards.find((c) => c.seat === m.seat && this.previous.get(m.seat) === m.id);
        return (
          prior ?? {
            seat: m.seat,
            profile:
              m.seat === 1
                ? loadProfile()
                : { name: "Player", avatar: "☀" as const, color: "gold" as const },
            wins: 0,
            losses: 0,
            draws: 0,
            streak: 0,
          }
        );
      });
      this.summary.recent = this.summary.recent.filter(
        (x) =>
          x.winner === null ||
          r.members.some((m) => m.seat === x.winner && this.previous.get(m.seat) === m.id),
      );
      this.previous = new Map(r.members.map((m) => [m.seat, m.id]));
      this.publish();
    }
    const count = r.members.filter((m) => m.online).length;
    if (count > 1 && s.connected) s.metrics?.connected(count);
    else s.metrics?.players(count);
    if (this.restored && this.restored.game !== r.selected) this.restored = undefined;
    if (this.selected !== r.selected) {
      this.stop();
      this.selected = r.selected;
      s.metrics?.abandon();
      if (r.selected) s.metrics?.switch(r.selected);
    }
    const game = r.selected;
    if (!game || s.watching) return;
    if (r.ended) {
      this.stop(true);
      return;
    }
    if (
      game === manifest.game ||
      game === "sketch-guess" ||
      game === "quiz-night" ||
      game === "crazy-eights" ||
      game === "housie" ||
      game === "ludo" ||
      isTable(game) ||
      s.usesTable(game)
    ) {
      if (r.phase === "playing") s.metrics?.start();
      if (r.phase === "result" && this.recorded !== r.generation && (s.board?.winner || r.table)) {
        this.recorded = r.generation;
        this.score(game, r.table?.winner ?? s.board?.winner ?? null);
        s.metrics?.state({ phase: "match-end", round: 1 });
      }
      return;
    }
    const link = links.values().next().value;
    if (!s.connected || !link) {
      this.pair?.listener.interrupted();
      return;
    }
    if (this.pair) {
      this.pair.coordinated = !!r.coordinated;
      if (s.savedRoom && r.phase === "paused" && !s.me?.ready) s.savedRoom.authorize();
      if (s.savedRoom?.awaiting && r.phase === "playing") this.pair.ready();
      if (this.current !== link) {
        this.current = link;
        this.pair.listener.interrupted();
        this.pair.peer.close();
        this.pair.peer = link.channels.transport(this.pair.listener, r.revision, s.metrics);
        void this.pair.peer.listen();
      }
      return;
    }
    this.current = link;
    this.result = this.restored?.result ? this.restored.generation : 0;
    let progress: (() => void) | undefined;
    this.pair = new Lobby(
      { room, secret, seat: s.leader ? "p1" : "p2", game, games: [game], expires: r.expires },
      () => {
        const pair = this.pair;
        progress?.();
        if (pair?.match) this.restored = undefined;
        if (!s.savedRoom && pair?.result && pair.generation !== this.result) {
          this.result = pair.generation;
          const winner = pair.room.standings.recent[0]?.winner;
          this.score(
            game,
            winner === "p1" ? 1 : winner === "p2" ? (r.members[1]?.seat ?? null) : null,
          );
        }
        s.refresh();
      },
      s.metrics,
      (listener) => link.channels.transport(listener, r.revision, s.metrics),
      this.restored?.game === game ? this.restored : undefined,
      !!r.coordinated,
      () => {
        if (s.roster?.coordinated !== undefined && (s.players[0]?.epoch ?? 0) > 1) s.act("abort");
      },
    );
    if (s.savedRoom) {
      const saved = s.savedRoom;
      const players = s.players;
      let matchId = saved.roster?.matchId;
      this.pair.authorize = () => {
        if (!saved.authorize()) return false;
        matchId = saved.roster?.matchId;
        return true;
      };
      const pair = this.pair;
      let cells: unknown[] = [];
      let lastCell: number | undefined;
      const feed = () => {
        const state = pair.match?.state;
        if (
          !state ||
          !isPhoneBoard(game) ||
          !s.leader ||
          !state.view ||
          typeof state.view !== "object" ||
          !("you" in state.view)
        )
          return;
        const { you: _, ...view } = state.view;
        const { round, scores, revision } = state;
        if (game === "tic-tac-toe") {
          const next = views[game].parse(state.view).board.cells;
          const changed = next.flatMap((v, i) => (v && v !== cells[i] ? [i] : []));
          if (!next.some(Boolean)) lastCell = undefined;
          else if (changed.length === 1) lastCell = changed[0];
          cells = next;
        }
        return {
          game,
          board: {
            lastCell,
            seats: players.map((p) => p.seat),
            round,
            scores,
            move: revision + round - 1,
            view,
          },
        };
      };
      if (isPhoneBoard(game))
        progress = () => {
          const state = pair.match?.state;
          if (matchId && state && state.phase !== "match-end" && pair.status === "playing")
            saved.progress(matchId, state.revision + state.round - 1, feed());
        };
      if (!progress && s.leader) {
        const publisher = audience(s, pair, game, () => matchId);
        progress = publisher.progress;
        this.refreshPicture = publisher.refresh;
      }
      this.pair.finished = (winner) => {
        if (!isPhoneBoard(game)) progress?.();
        const id = matchId ?? saved.roster?.afterMatchId;
        if (id)
          saved.finish(
            id,
            game,
            winner === "draw" || !winner ? null : players[winner === "p1" ? 0 : 1]!.id,
            feed(),
          );
      };
      if (r.phase === "paused" && !s.me?.ready) s.savedRoom.authorize();
    }
  }
  stop(preserve = false) {
    this.refreshPicture = undefined;
    this.pair?.cancelStart();
    this.pair?.match?.stop();
    this.pair?.peer.close();
    this.current = undefined;
    if (!preserve) this.pair = undefined;
  }
}
