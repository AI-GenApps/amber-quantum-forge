import { type AccountChange, type AccountView, accountView } from "@repo/duo-protocol/identity";
import { createMemoryAdapter } from "@web-games/kit";
import { setAccountProfile } from "../../two-player-shared/src/online/room";
import { favouritesSchema } from "../../two-player-shared/src/shell/favourites";
import type { AppServices } from "../../two-player-shared/src/shell/services";
import { createStore } from "../../two-player-shared/src/shell/store";

export async function post<T>(action: string, data: unknown = {}): Promise<T> {
  const res = await fetch("/api/duo/account/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export function marker() {
  try {
    return document.cookie.split(";").some((c) => c.trim() === "__Host-duo-member=1");
  } catch {
    return false;
  }
}
export function notify() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("duo-account");
  channel.postMessage("changed");
  channel.close();
}
export class Sync {
  view: AccountView;
  message = "";
  private queue = Promise.resolve();
  private listeners = new Set<() => void>();
  private stars = createStore(createMemoryAdapter(), favouritesSchema);
  constructor(services: AppServices, initial: AccountView) {
    this.view = initial;
    this.apply(initial);
    const stars = this.stars;
    services.favourites = {
      ...stars,
      update: async (change) => {
        const before = stars.get().slugs;
        const after = change(stars.get()).slugs;
        const slug =
          before.find((g) => !after.includes(g)) ?? after.find((g) => !before.includes(g));
        if (slug) await this.send({ type: "favourite", slug, on: after.includes(slug) });
        return stars.get();
      },
    };
    services.played = (slug) => {
      if (this.view.recent[0] !== slug && services.games.some((g) => g.slug === slug))
        void this.send({ type: "played", slug });
    };
    services.savePlayer = (profile, revision) => this.send({ type: "profile", profile, revision });
    services.playerRevision = () => this.view.revision;
    window.addEventListener("focus", () => void this.send());
    window.addEventListener("online", () => void this.send());
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) void this.send();
    });
  }
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  private apply(view: AccountView) {
    this.view = view;
    setAccountProfile(view.profile);
    void this.stars.update(() => ({ slugs: view.favourites }));
  }
  async send(change?: AccountChange) {
    let success = false;
    this.queue = this.queue.then(async () => {
      try {
        const view = accountView.parse(
          await post(change ? "change" : "me", { id: this.view.id, change }),
        );
        if (view.id !== this.view.id) return location.reload();
        this.apply(view);
        this.message = "";
        success = true;
      } catch (error) {
        if (error instanceof Error && error.message === "401") return location.reload();
        this.message =
          error instanceof Error && error.message === "409"
            ? "Your profile changed elsewhere. Refresh before editing."
            : "Couldn’t sync. Check your connection and try again.";
      } finally {
        for (const fn of this.listeners) fn();
      }
    });
    await this.queue;
    return success;
  }
}
export async function restore(services: AppServices) {
  try {
    return new Sync(services, accountView.parse(await post("me")));
  } catch {
    return undefined;
  }
}
