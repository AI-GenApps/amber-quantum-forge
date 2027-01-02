# Charades

A room game for three to five phones, with an optional TV. One player sees a secret word and acts it out; the others guess aloud before the time runs out, then the turn passes on. The app hears nothing: the actor taps when someone gets it and picks who. Pictures are at 390 x 844 in the Pop look.

| Room, with the word language | Actor: card at rest | Actor: card held | The others wait, in Spanish or English |
|---|---|---|---|
| ![Ready panel](charades-ready.png) | ![Card at rest](charades-card-hidden.png) | ![Card held](charades-card-word.png) | ![Getting ready](charades-getting-ready.png) |

| Actor: acting | Guesser, in Spanish | Actor: who got it | The others, in Spanish |
|---|---|---|---|
| ![Actor](charades-actor.png) | ![Guesser](charades-guesser-es.png) | ![Who got it](charades-credit.png) | ![Choosing](charades-choosing-es.png) |

| Actor: reveal, can correct | Reveal, in Spanish | Result |
|---|---|---|
| ![Actor reveal](charades-actor-reveal.png) | ![Reveal](charades-reveal-es.png) | ![Result](charades-result.png) |

The TV screens are in [Room TV](../room-tv/README.md#charades).

Take them again with `bun run build:themes`, then `TV_SHOTS=<folder> DUO_PARTY_TEST=1 bun run e2e:pilot saved-tv.spec.ts -g Charades` in `apps-games/two-player`. The test server's fast times are short for pictures: remove `--define HOUSIE_TEST_MS:250` from a copy of `online.config.ts` and pass it with `-c`.
