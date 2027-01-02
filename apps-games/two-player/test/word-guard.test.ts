// @vitest-environment node
import { expect, it } from "vitest";
import mobile from "../../two-player-mobile/vite.config";
import web from "../vite.config";

type Guard = { generateBundle?: unknown };
/** Runs each app's bundle guard as if the module had reached the bundle. */
function bundle(plugins: unknown, id: string) {
  for (const plugin of plugins as Guard[])
    (plugin.generateBundle as ((...args: unknown[]) => void) | undefined)?.call(
      { getModuleIds: () => [id] },
      {},
      {},
    );
}

it("stops every Worker word list from reaching the web or app bundle", () => {
  const app = (mobile as (env: { mode: string; command: "build" }) => { plugins: unknown })({
    mode: "test",
    command: "build",
  });
  for (const file of [
    "impostor-words.json",
    "charades-words.json",
    "sketch-words.generated.json",
    "questions.generated.json",
  ])
    for (const plugins of [web.plugins, app.plugins])
      expect(() => bundle(plugins, "/repo/apps/duo-worker/src/" + file)).toThrow(
        "Worker questions",
      );
});
