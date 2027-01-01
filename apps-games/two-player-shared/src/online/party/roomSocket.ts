import type { LobbyData, Result, Roster, SavedRoster, Summary } from "@repo/duo-protocol/party";
import { savedRoster } from "@repo/duo-protocol/party";
import { fill } from "../../i18n";
import { notify } from "../../shell/notifications";
import type { Match } from "../match";
import { seatWords } from "../messages/seats";
import { release } from "../release";
import { partyText } from "./messages/party";
import { Network } from "./network";
import { seats } from "./remembered";
import { invalidate, lookup } from "./roomList";
import { openRoom } from "./socket";

function summary(data: LobbyData): Summary {
  return {
    // A saved room words a name nobody chose by the seat it shows, which is not always `seat`.
    cards: data.players.map(({ id, seat, profile, totals }) => {
      const name = seatWords.names[(data.settings.seats[id] ?? seat) - 1];
      const own = profile.name === "Player" && name ? { ...profile, name } : profile;
      return { seat, profile: own, ...totals };
    }),
    recent: data.recent
      .filter((r) => r.source === "confirmed" || r.source === "table")
      .map((r) => ({
        game: r.game,
        winner: data.players.find((p) => p.id === r.winnerId)?.seat ?? null,
      })),
  };
}
export abstract class RoomSocket extends Network {
  browsing = false;
  final?: {
    result: Result;
    match: Match | null;
    screen?: SavedRoster["screen"];
    table: SavedRoster["finalTable"];
  };
  picture(value: import("@repo/duo-protocol/stream").PictureFrame) {
    if (this.ws?.readyState !== 1 || (this.ws.bufferedAmount && value.phase !== "match-end"))
      return;
    try {
      this.ws.send("tv:" + JSON.stringify(value));
      return true;
    } catch {
      console.warn("TV picture dropped");
    }
  }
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
    let roster: SavedRoster | undefined;
    if (this.savedRoom) this.savedRoom.tools = undefined;
    this.ws = openRoom(
      this.room,
      this.secret,
      invite,
      (ws, msg) => {
        if (ws !== this.ws || this.stopped) return;
        if (
          msg.type === "settingsResult" ||
          msg.type === "roomTools" ||
          msg.type === "readLimited" ||
          msg.type === "gameScores" ||
          msg.type === "exitRejected" ||
          msg.type === "exitPermit" ||
          msg.type === "retryFinish" ||
          msg.type === "standings" ||
          msg.type === "historyPage" ||
          msg.type === "receipt" ||
          msg.type === "left" ||
          msg.type === "deleted"
        ) {
          this.savedRoom?.receive(msg);
          if (msg.type === "roomTools" && msg.streaming) this.group.refreshPicture?.();
          if (msg.type === "standings" && this.savedRoom && roster?.sequence === msg.sequence) {
            const prior = this.savedRoom.roster;
            const restored =
              !prior && release.restore?.room === this.room ? release.restore : undefined;
            delete release.restore;
            const result = msg.recent.find(
              (v) => v.matchId === (prior?.matchId ?? prior?.afterMatchId ?? restored?.result),
            );
            if (roster.selected) delete this.final;
            else if (
              result &&
              ((prior?.lineup && prior.members.length > 2) || restored?.result === result.matchId)
            ) {
              this.final = {
                result,
                match: this.group.pair?.match ?? null,
                table:
                  roster.finalTable ?? savedRoster.shape.finalTable.safeParse(restored?.table).data,
                screen: roster.screen ?? savedRoster.shape.screen.safeParse(restored?.screen).data,
              };
            }
            this.group.summary = summary(msg);
            this.sync(roster, ws);
            if (restored) this.browsing = restored.browsing;
            roster = undefined;
          }
        }
        if (msg.type === "ink") return;
        if (msg.type === "answerClosed")
          return notify({
            id: "quiz-closed",
            text: fill(partyText.answerClosed, { n: msg.question }),
            tone: "error",
          });
        if (msg.type === "capacity") return this.fail(partyText.fullResults);
        if (msg.type === "pending") {
          this.code = msg.code;
          this.waiting = msg.waiting;
        }
        if (msg.type === "invite") {
          this.share(msg.invite);
          if (this.savedRoom)
            notify({ id: "duo-rotate", text: partyText.newCodeReady, tone: "success" });
        }
        if (msg.type === "roster") {
          if ("sequence" in msg) {
            roster = msg;
            return;
          }
          this.sync(msg, ws);
        }
        if (msg.type === "signal") {
          const link = this.links.get(msg.peer);
          if (link?.epoch === msg.epoch) void link.negotiate(msg);
        }
        this.refresh();
      },
      (ws, code) => {
        if (this.stopped || ws !== this.ws) return;
        if (this.savedRoom?.exiting && (code === 4001 || code === 4003 || this.savedRoom.staying)) {
          void this.savedRoom.verifyExit(this.secret).then(() => {
            if (this.savedRoom?.departed && !this.stopped) this.fail(partyText.goneRoom);
            this.refresh();
          });
          return;
        }
        if (this.savedRoom && !this.roster && [4001, 4002, 4003].includes(code))
          this.checkRequest();
        if (this.savedRoom && code === 4001) return this.fail(partyText.expired);
        if (this.savedRoom && this.code && code === 4003) return this.fail(partyText.declined);
        if (this.savedRoom && code === 4003) return this.fail(partyText.unavailableHere);
        if (code === 4001) return this.fail(partyText.hostLeft);
        if (code === 4002) return this.fail(partyText.full);
        if (code === 4004) return this.fail(partyText.started);
        if (code === 4003) return this.fail(partyText.askNewCode);
        this.group.pair?.listener.interrupted();
        this.retrying = true;
        this.clear();
        this.future = null;
        if (this.suspended) return;
        const delay = this.recovery.delay(!!this.roster || this.retryingResume);
        if (delay === null) this.unavailable = true;
        else
          window.setTimeout(() => {
            if (this.ws === ws)
              this.connect(this.roster || (this.savedRoom && this.code) ? undefined : invite);
          }, delay);
        this.refresh();
      },
      !!this.savedRoom,
      this.savedRoom?.exits.resumePermit,
      this.savedRoom?.remembered,
    );
  }
  get sketchSocket() {
    return this.retrying ? undefined : this.ws;
  }
  get tvKey() {
    return { room: this.room, secret: this.secret };
  }
  get signalled() {
    return this.ws?.readyState === 1 && !this.retrying;
  }
  retry() {
    this.clear();
    this.ws?.close();
    delete this.ws;
    this.recovery.reset();
    this.retrying = true;
    this.unavailable = typeof RTCPeerConnection === "undefined";
    this.connect(this.roster || (this.savedRoom && this.code) ? undefined : this.invitation);
    this.refresh();
  }
  protected retryingResume = false;
  private hidden = document.hidden;
  protected get suspended() {
    const game = this.roster?.selected;
    return !!(this.hidden && game && !this.usesTable(game));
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
      !this.suspended && !this.exhausted && this.signalled && this.players.every((m) => m.online)
    );
  }
  override get connected() {
    return this.available && (this.usesTable(this.roster?.selected) || super.connected);
  }
  protected checkRequest() {
    const key = seats(this.room).find((k) => k.secret === this.secret && k.joining !== undefined);
    if (key) {
      invalidate(key.room, key.member);
      void lookup(key).then((entry) => {
        if (entry.status === "offline") window.setTimeout(() => void lookup(key), 1500);
      });
    }
  }
  protected clear() {
    for (const l of this.links.values()) l.close();
    this.links.clear();
  }
}
