# Brand proposals

The app is called "Duo Arcade (working title)" in the UI and in `apps-games/two-player/src/brand.ts`. This file proposes three original replacement names. None is chosen; the owner decides.

| # | Name | Rationale |
| --- | --- | --- |
| 1 | Twofold Arcade | Says what it is: two players, a pile of quick games. "Twofold" is warm and easy to say, and fits the coral-and-teal two-seat look |
| 2 | Facing Fun | Two people face each other across one screen, which is the core idea of the split-screen layout. Short and friendly, good for a store title |
| 3 | Across the Glass | The device lies between the players and the glass is the shared table. A calmer, more distinctive name that can carry a mark of two hands meeting on a screen |

## Before the owner picks one

The owner must run trademark and store-name checks before committing. This file has not done any of them.

- Search the trademark databases of the target markets (USPTO, EUIPO, UK IPO, WIPO Global Brand Database) for each name in classes 9 (software) and 41 (games and entertainment).
- Search the Apple App Store and Google Play for exact and close matches, and check that the name is free as an app title and a developer-account listing.
- Check domains and social handles.
- Check that the name does not resemble any existing two-player game app.

When a name is chosen: update `GAME_TITLE` in `apps-games/two-player/src/brand.ts` (the Capacitor name and page title follow it through the config test), record the decision in `decisions.md`, and drop the "(working title)" suffix.
