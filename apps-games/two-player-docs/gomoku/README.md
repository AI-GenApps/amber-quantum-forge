# Gomoku

Five stones in a row on a 15 by 15 board. A tap picks a point, the arrows move it and Place puts the stone down. Pictures are at 390 x 844 in the Pop look.

| Start, one phone | A point picked | Result |
|---|---|---|
| ![Start](gomoku-start.png) | ![Play](gomoku-play.png) | ![Result](gomoku-result.png) |

| In a room | Room result | Against the bot, in Spanish |
|---|---|---|
| ![In a room](gomoku-online.png) | ![Room result](gomoku-online-result.png) | ![Spanish](gomoku-play-es.png) |

Take them again with `bun run build:themes`, then `DUO_PARTY_TEST=1 GOMOKU_CAPTURES=<folder> bun run e2e:pilot gomoku.spec.ts` in `apps-games/two-player`.
