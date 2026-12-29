import type { SavedEvent, SavedRoster } from "@repo/duo-protocol/party";
import { clearResume, random, summary } from "./access";
import { forgetRoom, type RoomKey, remember } from "./remembered";

type Action = "leaveRoom" | "deleteRoom";
type Pending = {
  type: Action;
  key: RoomKey;
  ask: (closes: boolean) => boolean;
  done: () => void;
  requestId: string;
  until: number;
  revision: number;
  successorId: string | null;
  permit?: string;
};
export class ExitFlow {
  pending?: Pending;
  staying = false;
  departed = false;
  constructor(
    private send: (value: unknown) => void,
    private roster: () => SavedRoster | undefined,
  ) {}
  get failed() {
    return !!this.pending && this.pending.until <= Date.now();
  }
  get resumePermit() {
    return this.staying || this.failed ? undefined : this.pending?.permit;
  }
  restore(key: RoomKey, type: Action) {
    this.pending = {
      type,
      key,
      ask: () => false,
      done: () => {},
      requestId: random(),
      until: 0,
      revision: 0,
      successorId: null,
    };
    this.stay();
  }
  start(key: RoomKey, type: Action, done: () => void, ask: (closes: boolean) => boolean) {
    const r = this.roster();
    if (!r) return;
    const requestId = random(),
      revision = r.revision,
      successorId = r.successorId ?? null;
    this.pending = {
      type,
      key,
      ask,
      done,
      requestId,
      revision,
      successorId,
      until: Date.now() + 8000,
    };
    this.send({ type: "prepareExit", action: type, requestId, revision, successorId });
  }
  stay() {
    if (!this.pending) return;
    this.staying = true;
    this.pending.until = Date.now() + 8000;
  }
  retry() {
    const p = this.pending;
    if (!p) return;
    if (this.staying) this.stay();
    else this.start(p.key, p.type, p.done, p.ask);
  }
  connected(key: RoomKey | undefined) {
    if (this.staying) {
      this.staying = false;
      delete this.pending;
      if (key) remember(key);
    }
    if (!this.pending) return false;
    if (this.resumePermit) this.confirm(this.pending);
    else this.pending.until = 0;
    return true;
  }
  private confirm(p: Pending) {
    const { type, requestId, revision, permit } = p;
    this.send({ type, requestId, revision, permit });
  }
  receive(e: SavedEvent) {
    const p = this.pending;
    if (!p || !("requestId" in e) || e.requestId !== p.requestId) return;
    if (e.type === "exitRejected") {
      p.until = 0;
      return;
    }
    if (e.type === "exitPermit" && !this.staying && !p.permit && !this.failed) {
      const r = this.roster();
      if (!r || p.revision !== r.revision || p.successorId !== (r.successorId ?? null)) {
        p.until = 0;
        return;
      }
      p.permit = e.permit;
      p.until = Date.now() + 8000;
      if (!p.ask(e.closes)) {
        delete this.pending;
        remember(p.key);
        return;
      }
      if (this.failed) {
        // The permit expired while the question was open: get a new one and keep the same answer.
        this.start(
          p.key,
          p.type,
          p.done,
          (closes) =>
            (closes === e.closes && this.pending?.successorId === p.successorId) || p.ask(closes),
        );
        return;
      }
      remember({ ...p.key, exiting: p.type });
      this.confirm(p);
    }
    if (e.type === (p.type === "deleteRoom" ? "deleted" : "left")) this.complete(p);
  }
  private complete(p: Pending) {
    this.departed = true;
    delete this.pending;
    const { room, member, secret } = p.key;
    let removed = forgetRoom(room, member);
    try {
      clearResume(room, secret);
    } catch {
      removed = false;
    }
    if (this.staying || !removed)
      alert(
        removed
          ? "This room is no longer available to you. Your key has been removed."
          : "You no longer have access. This device couldn’t remove the old key.",
      );
    p.done();
  }
  async verifyExit(secret: string) {
    const p = this.pending;
    if (!p) return;
    const res = await summary(p.key.room, secret, AbortSignal.timeout(3000)).catch(() => null);
    if (this.pending !== p) return;
    if (res?.status === 410 || res?.status === 403) this.complete(p);
    else p.until = 0;
  }
}
