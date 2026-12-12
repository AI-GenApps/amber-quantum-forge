import { vi } from "vitest";
import { type AccountLinker, KIND_KEY } from "../../src/online/account";
import {
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
} from "../helpers/env";
import { createWorld, type World } from "./world";

let mounted: Mounted | null = null;
export const unmountAccountApp = (): void => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
};

/** Registers an app a test mounted itself, so it is unmounted after the test. */
export const adopt = (app: Mounted): Mounted => {
  mounted = app;
  return app;
};

/** Unmounts the app now, e.g. before a second one opens in the same test. */
export const resetApp = unmountAccountApp;

export const open = async (
  route: RouteSpec,
  setup: (world: World) => void = () => undefined,
  storedKind?: string,
  stored: Readonly<Record<string, string>> = {},
) => {
  const test = await createTestEnv({
    route,
    save: (base) => ({
      ...base,
      onboardingDone: true,
      settings: { ...base.settings, appDesign: "classic" },
    }),
  });
  if (storedKind !== undefined) await test.adapter.set(KIND_KEY, storedKind);
  for (const [key, value] of Object.entries(stored)) await test.adapter.set(key, value);
  const linker: AccountLinker = {
    link: vi.fn(async () => {
      world.kind = "apple";
      return { status: "linked" } as const;
    }),
    signIn: vi.fn(async () => {
      world.uid = "u-saved";
      world.kind = "google";
      world.profile = { ...world.profile, nickname: "Saved", games: 40 };
      return { status: "signedIn" } as const;
    }),
    signOut: vi.fn(async () => undefined),
    currentProvider: vi.fn(async () => null),
    currentEmail: vi.fn(async () => null),
  };
  const world = createWorld(test.adapter, () => test.time.now, linker);
  setup(world);
  mounted = await mountApp({ ...test.env, online: world.online });
  await flush(8);
  return { root: mounted.container, world, linker };
};
