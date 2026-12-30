import { isContest, isTable } from "@repo/duo-protocol/games";
import { type Board, type Frame, manifest, type Roster } from "@repo/duo-protocol/party";
import { partyRoll } from "@web-games/two-player-core/games/67-snakes-ladders";
import { makeGameRng, newMatchSeed } from "../../loop";
import type { Link } from "./link";
import type { SavedRoom } from "./savedRoom";
export abstract class Race {
  roster?: Roster;
  savedRoom?: SavedRoom;
  board: Board | undefined;
  protected links = new Map<string, Link>();
  protected rng = makeGameRng(newMatchSeed());
  private seq = 0;
  protected future: Frame | null = null;
  abstract readonly host: boolean;
  abstract act(type: string, id?: string): void;
  abstract refresh: () => void;
  get me() {
    return this.roster?.members.find((m) => m.id === this.roster?.you);
  }
  usesTable(game: unknown): boolean {
    return isTable(game) || (!!this.savedRoom && isContest(game));
  }
  get players() {
    const r = this.roster;
    const ids =
      r?.selected &&
      (this.savedRoom?.roster?.participants ?? this.savedRoom?.roster?.lineup?.players);
    return ids && r ? ids.map((id) => r.members.find((m) => m.id === id)!) : (r?.members ?? []);
  }
  get watching() {
    return !!this.roster?.selected && !this.players.some((m) => m.id === this.roster?.you);
  }
  get leader() {
    return this.players[0]?.id === this.roster?.you;
  }
  get connected() {
    const r = this.roster;
    return (
      r &&
      this.players.every((m) => m.online) &&
      this.links.size === (this.leader ? this.players.length - 1 : 1) &&
      [...this.links.values()].every((l) => l.ready && l.channels.ready)
    );
  }
  private submitted = "";
  publish(only?: string) {
    const r = this.roster;
    if (!r || !this.board) return;
    const key = r.generation + "." + r.revision;
    if (this.savedRoom) this.savedRoom.race(this.board);
    else if (this.host && this.board.winner && r.phase === "playing" && this.submitted !== key) {
      this.submitted = key;
      this.act("result");
    }
    for (const m of r.members) {
      if (only && only !== m.id) continue;
      const l = this.links.get(m.id);
      if (l?.ready)
        l.send({
          type: this.board.winner ? "result" : "snapshot",
          game: manifest.game,
          revision: r.revision,
          generation: r.generation,
          epoch: l.epoch,
          seq: ++l.outgoing,
          board: this.board,
          you: m.seat,
          ack: l.incoming,
        });
    }
  }
  receive(id: string, f: Frame) {
    const r = this.roster;
    const player = r?.members.find((m) => m.id === id);
    if (
      !this.host &&
      r &&
      player &&
      f.type !== "roll" &&
      (f.generation > r.generation || f.revision > r.revision)
    ) {
      this.future = f;
      return;
    }
    const final =
      this.savedRoom &&
      r?.phase === "result" &&
      f.type === "result" &&
      f.revision + 1 === r.revision;
    if (!r || !player || f.generation !== r.generation || (!final && f.revision !== r.revision))
      return;
    if (!this.host) {
      if (
        f.type === "roll" ||
        f.you !== this.me?.seat ||
        f.epoch !== this.me.epoch ||
        player.seat !== 1 ||
        f.board.seats.join() !== r.members.map((m) => m.seat).join()
      )
        return;
      if (this.board && f.board.move < this.board.move) {
        if (player.epoch > 1 && r.coordinated !== undefined && !r.ended) this.act("abort");
        return;
      }
      this.board = f.board;
      this.savedRoom?.race(f.board);
    } else if (f.type === "roll" && this.board && r.phase === "playing" && this.connected) {
      const previous = this.board;
      this.board = partyRoll(previous, player.seat, f.move, this.rng);
      this.publish(this.board === previous ? id : undefined);
    }
    this.refresh();
  }
  roll() {
    const r = this.roster,
      m = this.me;
    if (!r || !m || !this.board || r.phase !== "playing" || !this.connected) return;
    const f: Frame = {
      type: "roll",
      game: manifest.game,
      revision: r.revision,
      generation: r.generation,
      epoch: m.epoch,
      seq: ++this.seq,
      move: this.board.move,
    };
    if (this.host) this.receive(m.id, f);
    else this.links.get(r.members[0]?.id ?? "")?.send(f);
  }
}
