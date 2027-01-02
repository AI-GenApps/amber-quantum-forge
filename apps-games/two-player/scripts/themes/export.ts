import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { themes } from "../../../two-player-shared/src/themes/registry";
import { arcade } from "./arcade";
import { charades } from "./charades";
import { dominoes } from "./dominoes";
import { eights } from "./eights";
import { grid } from "./grid";
import { housie } from "./housie";
import { impostor } from "./impostor";
import { ludo } from "./ludo";
import { parlour } from "./parlour";
import { quiz } from "./quiz";
import { rummy } from "./rummy";
import { sketch } from "./sketch";
import { strategy } from "./strategy";
import { studio } from "./studio";
import { table } from "./table";
import { tint } from "./tint";
import { truco } from "./truco";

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
  const g = grid(kit);
  const p = parlour(kit, table(kit), g);
  draw("124-gomoku", g.gomoku, g.stone(kit.a), g.stone(kit.b));
  draw("26-backgammon", p.backgammon, g.piece(kit.a, "coin"), g.piece(kit.b, "coin"));
  for (const [name, art] of [
    ["9-super-tic-tac-toe", g.superGrid],
    ["84-dots-and-boxes", g.boxes],
  ] as const)
    draw(name, art, kit.mark(true), kit.mark(false));
  for (const [name, art, kind] of [
    ["55-bubble-nim", g.bubbles, "bubble"],
    ["58-mancala", g.mancala, "stone"],
    ["90-reversi", g.reversi, "coin"],
    ["103-four-in-a-row", g.four, "drop"],
  ] as const)
    draw(name, art, g.piece(kit.a, kind), g.piece(kit.b, kind));
  const { dice, chase, snake, chess, slap, pawn, badge, token } = table(kit);
  const s = strategy(kit, g, pawn);
  draw("6-wall-dash", s.wall, pawn(kit.a), pawn(kit.b));
  draw("45-checkers", s.checkers, g.piece(kit.a, "coin"), g.piece(kit.b, "coin"));
  draw("64-dot-bloom", s.bloom, s.petal(kit.a), s.petal(kit.b));
  draw("96-fleet-hunt", s.fleet, s.prow(kit.a), s.prow(kit.b));
  draw("67-snakes-ladders", snake, token(kit.a), token(kit.b));
  draw("1-card-chase", chase, pawn(kit.a), pawn(kit.b));
  draw("34-palm-slap", slap, badge(kit.a), badge(kit.b));
  const bones = dominoes(kit);
  const twist = tint(kit);
  const cards = truco(kit);
  const melds = rummy(kit);
  for (const [game, source] of [
    ...arcade(kit),
    ["74-chess", chess],
    ["35-pair-flip", p.flip],
    ["89-dice-sheet-2", p.sheet],
    ["92-shut-the-box", p.box],
    ["116-poker", p.poker],
    ["118-housie", housie(kit)],
    ["121-sketch-guess", sketch(kit)],
    ["125-impostor", impostor(kit)],
    ["126-charades", charades(kit)],
    ["120-quiz-night", quiz(kit)],
    ["119-crazy-eights", eights(kit)],
    ["117-ludo", ludo(kit)],
    ["10-dice-sheet", dice],
    ["122-dominoes", bones.cover],
    ["123-tint-twist", twist.cover],
    ["127-truco", cards.cover],
    ["128-rummy", melds.cover],
  ] as const) {
    const dir = "../two-player-shared/src/games/" + game + "/artwork/" + theme + "/";
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      dir + "cover.svg",
      source.replace(/<svg ([^>]+)>/, "<svg $1><title>" + game + " " + theme + "</title>"),
    );
  }
  writeFileSync(
    "../two-player-shared/src/games/122-dominoes/artwork/" + theme + "/back.svg",
    bones.back.replace(/<svg ([^>]+)>/, "<svg $1><title>dominoes " + theme + " back</title>"),
  );
  writeFileSync(
    "../two-player-shared/src/games/123-tint-twist/artwork/" + theme + "/back.svg",
    twist.back.replace(/<svg ([^>]+)>/, "<svg $1><title>tint twist " + theme + " back</title>"),
  );
  writeFileSync(
    "../two-player-shared/src/games/127-truco/artwork/" + theme + "/back.svg",
    cards.back.replace(/<svg ([^>]+)>/, "<svg $1><title>truco " + theme + " back</title>"),
  );
  writeFileSync(
    "../two-player-shared/src/games/128-rummy/artwork/" + theme + "/back.svg",
    melds.back.replace(/<svg ([^>]+)>/, "<svg $1><title>rummy " + theme + " back</title>"),
  );
}
copyFileSync(
  "../two-player-shared/src/games/117-ludo/artwork/pop/cover.svg",
  "../two-player-shared/src/assets/thumbs/ludo.svg",
);

copyFileSync(
  "../two-player-shared/src/games/118-housie/artwork/pop/cover.svg",
  "../two-player-shared/src/assets/thumbs/housie.svg",
);
copyFileSync(
  "../two-player-shared/src/games/119-crazy-eights/artwork/pop/cover.svg",
  "../two-player-shared/src/assets/thumbs/crazy-eights.svg",
);
copyFileSync(
  "../two-player-shared/src/games/120-quiz-night/artwork/pop/cover.svg",
  "../two-player-shared/src/assets/thumbs/quiz-night.svg",
);
copyFileSync(
  "../two-player-shared/src/games/121-sketch-guess/artwork/pop/cover.svg",
  "../two-player-shared/src/assets/thumbs/sketch-guess.svg",
);
copyFileSync(
  "../two-player-shared/src/games/125-impostor/artwork/pop/cover.svg",
  "../two-player-shared/src/assets/thumbs/impostor.svg",
);
copyFileSync(
  "../two-player-shared/src/games/126-charades/artwork/pop/cover.svg",
  "../two-player-shared/src/assets/thumbs/charades.svg",
);
