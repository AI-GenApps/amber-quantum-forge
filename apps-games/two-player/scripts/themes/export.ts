import { mkdirSync, writeFileSync } from "node:fs";
import { themes } from "../../../two-player-shared/src/themes/registry";
import { studio } from "./studio";
import { table } from "./table";

for (const theme of themes) {
  const kit = studio(theme);
  const draw = (name: string, cover: string, p1: string, p2: string) => {
    const dir = "../two-player-shared/src/games/" + name + "/artwork/" + theme + "/";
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
  const { dice, chase, snake, chess, slap, pawn, badge, token } = table(kit);
  draw("67-snakes-ladders", snake, token(kit.a), token(kit.b));
  draw("1-card-chase", chase, pawn(kit.a), pawn(kit.b));
  draw("34-palm-slap", slap, badge(kit.a), badge(kit.b));
  for (const [game, source] of [
    ["74-chess", chess],
    ["10-dice-sheet", dice],
  ] as const) {
    const dir = "../two-player-shared/src/games/" + game + "/artwork/" + theme + "/";
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      dir + "cover.svg",
      source.replace(/<svg ([^>]+)>/, "<svg $1><title>" + game + " " + theme + "</title>"),
    );
  }
}
