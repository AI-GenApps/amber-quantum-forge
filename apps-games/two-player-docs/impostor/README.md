# Impostor

A room game for three to five phones, with an optional TV. Everyone gets the same secret word except the impostor. Each person says two spoken clues, then all vote. Pictures are at 390 x 844 in the Pop look.

The word is on a card that shows it only while it is held. The card looks the same for the impostor.

| Room, with the word language | Card at rest | Held: a word | Held: the impostor |
|---|---|---|---|
| ![Ready panel](impostor-ready.png) | ![Card at rest](impostor-card-hidden.png) | ![Word](impostor-card-word.png) | ![Impostor](impostor-card-impostor.png) |

| Speaking | Listening, in Spanish | Voting | Caught: pick the word |
|---|---|---|---|
| ![Speaker](impostor-speaker.png) | ![Listener](impostor-listener-es.png) | ![Vote](impostor-vote.png) | ![Guess](impostor-guess.png) |

| The others wait | Reveal, in Spanish | Result |
|---|---|---|
| ![Waiting](impostor-waiting.png) | ![Reveal](impostor-reveal-es.png) | ![Result](impostor-result.png) |

The TV screens are in [Room TV](../room-tv/README.md#impostor).

Take them again with `bun run build:themes`, then `TV_SHOTS=<folder> DUO_PARTY_TEST=1 bun run e2e:pilot saved-tv.spec.ts -g Impostor` in `apps-games/two-player`.
