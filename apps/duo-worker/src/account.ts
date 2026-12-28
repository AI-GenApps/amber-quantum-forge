import { DurableObject } from "cloudflare:workers";
import type { AccountChange, AccountView } from "@repo/duo-protocol/identity";
import type { WebAuthnCredential } from "@simplewebauthn/server";
import type { Env } from "./http";

export const lifetime = 30 * 24 * 60 * 60;
export type Ceremony = {
  kind: "register" | "signin" | "delete";
  challenge: string;
  id: string;
  binding: string;
  expires: number;
};
type Account = {
  view: AccountView;
  key: WebAuthnCredential;
  sessions: { hash: string; expires: number }[];
};

export class PlayerAccount extends DurableObject<Env> {
  async issue(value: Ceremony) {
    this.ctx.storage.kv.put("pending", value);
    await this.ctx.storage.setAlarm(value.expires);
  }
  consume() {
    const kv = this.ctx.storage.kv;
    const value = kv.get<Ceremony>("pending");
    kv.delete("pending");
    return value && value.expires > Date.now() ? value : null;
  }
  async alarm() {
    this.ctx.storage.kv.delete("pending");
    const a = this.read();
    if (a) await this.persist(a);
  }
  private read() {
    const a = this.ctx.storage.kv.get<Account>("player");
    if (a) a.sessions = a.sessions.filter((s) => s.expires > Date.now());
    return a;
  }
  private async persist(a: Account) {
    this.ctx.storage.kv.put("player", a);
    if (a.sessions.length)
      await this.ctx.storage.setAlarm(Math.min(...a.sessions.map((s) => s.expires)));
  }
  private async open(a: Account, hash: string) {
    a.sessions = [...a.sessions.slice(-9), { hash, expires: Date.now() + lifetime * 1000 }];
    await this.persist(a);
    return a.view;
  }
  async register(view: AccountView, key: WebAuthnCredential, hash: string) {
    if (this.read()) return null;
    return this.open({ view, key, sessions: [] }, hash);
  }
  credential() {
    return this.read()?.key ?? null;
  }
  async verified(key: string, previous: number, next: number, hash: string, remove: boolean) {
    const a = this.read();
    if (!a || a.key.id !== key || a.key.counter !== previous) return null;
    if (remove) {
      if (!a.sessions.some((s) => s.hash === hash)) return null;
      this.ctx.storage.kv.delete("player");
      await this.ctx.storage.deleteAlarm();
      return true;
    }
    a.key.counter = next;
    return this.open(a, hash);
  }
  async access(hash: string, op: "me" | "logout" | AccountChange) {
    const a = this.read();
    if (!a || !a.sessions.some((s) => s.hash === hash)) return null;
    const v = a.view;
    if (op === "me") return v;
    if (op === "logout") a.sessions = a.sessions.filter((s) => s.hash !== hash);
    else if (op.type === "profile") {
      if (op.revision !== v.revision) return "conflict";
      v.profile = op.profile;
      v.revision++;
    } else if (op.type === "played") {
      v.recent = [op.slug, ...v.recent.filter((x) => x !== op.slug)].slice(0, 12);
    } else {
      const set = new Set(v.favourites);
      if (op.on) set.add(op.slug);
      else set.delete(op.slug);
      if (set.size > 200) return "conflict";
      v.favourites = [...set];
    }
    await this.persist(a);
    return v;
  }
}
