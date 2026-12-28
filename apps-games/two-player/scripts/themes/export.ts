import { mkdirSync, writeFileSync } from "node:fs";
import { themes } from "../../src/themes/registry";
import { studio } from "./studio";

for (const theme of themes) {
  const kit = studio(theme);
  const draw = (name: string, cover: string, p1: string, p2: string) => {
    const dir = "src/games/" + name + "/artwork/" + theme + "/";
    mkdirSync(dir, { recursive: true });
    for (const [key, data] of Object.entries({ cover, p1: kit.tile(p1), p2: kit.tile(p2) }))
      writeFileSync(
        dir + key + ".svg",
        data.replace(
          /<svg ([^>]+)>/,
          "<svg $1><title>" +
            name.split("-").slice(1).join(" ") +
            " " +
            theme +
            " " +
            key +
            "</title>",
        ),
      );
  };
  draw("33-tic-tac-toe", kit.tic, kit.mark(true), kit.mark(false));
  draw("73-air-hockey", kit.hockey, kit.paddle(kit.a), kit.paddle(kit.b));
}
