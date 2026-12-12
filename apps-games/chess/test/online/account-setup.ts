import { createMemoryAdapter } from "@web-games/kit";
import { vi } from "vitest";
import type { AccountLinker } from "../../src/online/account";
import { createWorld, type World } from "./world";

/** A linker whose Firebase side effects change what the scripted server reports. */
export const setup = () => {
  const storage = createMemoryAdapter();
  let world: World | null = null;
  const linker = {
    link: vi.fn<AccountLinker["link"]>(async () => {
      if (world) world.kind = "apple";
      return { status: "linked" } as const;
    }),
    signIn: vi.fn<AccountLinker["signIn"]>(async () => {
      if (world) {
        world.uid = "u-saved";
        world.kind = "google";
      }
      return { status: "signedIn" } as const;
    }),
    signOut: vi.fn<AccountLinker["signOut"]>(async () => undefined),
    currentProviders: vi.fn<AccountLinker["currentProviders"]>(async () =>
      world?.kind === "apple" || world?.kind === "google" ? [world.kind] : [],
    ),
    currentEmails: vi.fn<AccountLinker["currentEmails"]>(async () =>
      world?.kind === "apple" || world?.kind === "google"
        ? [{ provider: world.kind, email: "ann@example.com" }]
        : [],
    ),
  };
  world = createWorld(storage, () => 0, linker);
  return { storage, linker, world, online: world.online, account: world.online.account };
};

export const exchanges = (world: World): number =>
  world.requests.filter((request) => request === "POST /api/auth/exchange").length;
