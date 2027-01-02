# Thumbfoolery screen reference

Pictures of how the two-player games look, kept for later design and store work. The code lives in `apps-games/two-player*`.

- [Room TV](room-tv/README.md) shows the watch-only display and companion phones. See [motion on the big screen](room-tv/README.md#motion-on-the-big-screen) for turn cues, celebrations and reduced motion.
- [Android TV](android-tv/README.md) shows the launcher, remote controls and offline screen in the native TV app.
- [Dominoes](dominoes/README.md) shows the hidden hands, the chain, the deal count and the result.
- [Tint Twist](tint-twist/README.md) shows the card table, the passed-phone cover, both hands at the end of a deal and the result.
- [Gomoku](gomoku/README.md) shows the shared board, the picked point, the result and play in a room.
- [Impostor](impostor/README.md) shows the hold-to-see card, clues, the vote, the guess and the result.
- [Charades](charades/README.md) shows the actor's card, the clock, the pick, the reveal and the result.
- [Truco](truco/README.md) shows both rule sets: the Spanish and French cards, the turned card, the calls, the card order, the result and play in a room.
- [Rummy](rummy/README.md) shows sets and runs, closing, the end of a deal, the result, Spanish cards in Spanish (Chinchón) and play in a room.

Take pictures in the default Pop look: `bun run build:themes`, `bun run build:production` or the live site. `build:pilot` has the plain look that players never see.

Name files `<game>-<state>.png`. Replace a picture when its screen changes; Git keeps the old one.

## Languages

Home and one game (Carrom, two friends) in Spanish and Portuguese, at 390 x 844.

| | Spanish | Portuguese |
|---|---|---|
| Home | ![Home in Spanish](languages/home-es.png) | ![Home in Portuguese](languages/home-pt.png) |
| Carrom | ![Carrom in Spanish](languages/carrom-es.png) | ![Carrom in Portuguese](languages/carrom-pt.png) |

## Home

The first row follows the player's country, from the device's time zone.

| India | Colombia |
|---|---|
| ![Home in India](home/popular-india.png) | ![Home in Colombia](home/popular-colombia.png) |

## Phone app

The installed app opens in the same Pop look as the site, with all five looks in Settings.

| Welcome | How to play | Home |
|---|---|---|
| ![Welcome](phone-app/welcome.png) | ![Choosing how to play](phone-app/how-to-play.png) | ![Home](phone-app/home.png) |
