# Global games: country ordering, languages and missing popular games

Status: approved 2027-01-01. Runs go in order without stopping for approval. Each finished game is pushed to `main` on its own.

Evidence: Apple's top 25 free iPhone board, card and word charts in about 40 countries on 2027-01-01. One day, iPhone only, matched by app name, so treat it as a first version and adjust from real play.

## Runs
- **A. Search names, country ordering, live-server phone debug APK.** Done.
  - Country comes from the device's time zone, then its language (`catalog/popular.ts`). No request, nothing stored or sent.
  - Other names (`shell/aliases.ts`) only help search and are never shown, because several are other companies' trademarks.
- **B. Translation setup, then Spanish and Brazilian Portuguese.** Before the new games, so they are written ready to translate. Done: guide in `docs-internal/architecture/two-player-languages.md`. Quiz questions and drawing words stay English. A native speaker has not checked the wording.
- **C. Dominoes, two-player action-card game, Gomoku.** Design in `new-games.md`. One workflow launch per game so each ships alone. Done.
- **Design follow-ups, done:** new look in the phone app, cut-off Spanish and Portuguese text in the new look, old-look pictures in `two-player-docs`.
- **D. Impostor and Charades** (done, design in `party-games.md`) for rooms (3-5 players) and the TV. Secret roles and words never reach the TV or another phone.
- **E. Truco (Argentine first, then Brazilian), Rummy, a word game.** In progress, design in `card-word-games.md`.

## Limits
- Workflows use Sonnet and Haiku. Opus only for rules, hidden information, translation design and final review, at most two per workflow.
- Under 10 agents per workflow. Games are built one at a time in this checkout: they share the catalog, room code and test ports.
- A fix that fails twice stops the run and is reported.
- Original names and artwork. No other company's name, logo, card design or word list.
- Cold Chess JavaScript stays under 102,400 compressed bytes.
- A native speaker should check the Spanish and Portuguese before promotion in those countries.
