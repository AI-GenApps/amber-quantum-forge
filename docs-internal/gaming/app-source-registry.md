# Game catalog and source registry

Run `bun run games:list` at the repository root for the current inventory. Use the stable ID in tooling and the client directory for local development. The [command reference](commands.md) covers testing and builds.

The registry calls Hearthfold **Solitaire pack**. Glow Rescue and Peeklings keep their original IDs for saves and native builds.

| Stable ID | Registry title | Client | Rules | Port or runtime | Gameplay |
|---|---|---|---|---|---|
| `merge_relay` | Glow Rescue | `apps-native/games/merge_relay` | `apps-native/games/packages/merge_rules` | Flutter | Merge tiles to rescue the board |
| `pocket_biome` | Pocket Biome | `apps-native/games/pocket_biome` | `apps-native/games/packages/biome_rules` | Flutter | Grow a miniature ecosystem |
| `sixty_second_heist` | Sixty-Second Heist | `apps-native/games/sixty_second_heist` | `apps-native/games/packages/heist_rules` | Flutter | Plan a route, sneak in, and escape |
| `meme_court` | Meme Court | `apps-native/games/meme_court` | `apps-native/games/packages/court_rules` | Flutter | Compete in caption battles |
| `snapquest` | Peeklings | `apps-native/games/snapquest` | `apps-native/games/packages/snapquest_rules` | Flutter | Find objects and discover creatures |
| `ludo` | Ludo Vortex | `apps-native/games/ludo` | `apps-native/games/packages/ludo_rules` | Flutter | Race tokens and capture opponents |
| `city_drive` | Street Royale | `apps-games/city-drive` | `apps-games/city-drive-core` | 4010 | Explore a 3D city and take driving missions |
| `city_racer` | Harbor Sprint | `apps-games/city-racer` | `apps-games/city-racer-core` | 4070 | Race one lap of Lower Manhattan against the clock |
| `lantern_loops` | Lantern Loops | `apps-games/lantern-loops` | `apps-games/lantern-loops-core` | 4011 | Route light through a grid to illuminate every lantern |
| `floodplain_dispatch` | Floodplain Dispatch | `apps-games/floodplain-dispatch` | `apps-games/floodplain-dispatch-core` | 4012 | Supply a riverside town before flood season |
| `cloud_observatory` | Cloud Observatory | `apps-games/cloud-observatory` | `apps-games/cloud-observatory-core` | 4013 | Collect starlight and chart constellations |
| `the_last_window` | The Last Window | `apps-games/the-last-window` | `apps-games/the-last-window-core` | 4014 | Run a harbour café and bookshop |
| `dress_rehearsal` | Dress Rehearsal | `apps-games/dress-rehearsal` | `apps-games/dress-rehearsal-core` | 4015 | Style an outfit to match a client’s brief |
| `lost_parcel_desk` | Lost Parcel Desk | `apps-games/lost-parcel-desk` | `apps-games/lost-parcel-desk-core` | 4016 | Use clues to reunite parcels with their owners |
| `chess` | Chess | `apps-games/chess` | `apps-games/chess-core` | 4017 | Play matches, daily tactics, and endgame puzzles |
| `solitaire` | Solitaire pack | `apps-games/solitaire` | `apps-games/solitaire-core` | 4018 | Play Klondike, Spider, and FreeCell with daily deals |
| `tide_tiles` | Tide Tiles | `apps-games/tide-tiles` | `apps-games/tide-tiles-core` | 4031 | Merge tiles before the tide rises |
| `hex_hive` | Hex Hive | `apps-games/hex-hive` | `apps-games/hex-hive-core` | 4032 | Slide in six directions to reach the Queen |
| `drop_fuse` | Drop & Fuse | `apps-games/drop-fuse` | `apps-games/drop-fuse-core` | 4033 | Drop tiles into columns to set off chain reactions |
| `merge_trails` | Merge Trails | `apps-games/merge-trails` | `apps-games/merge-trails-core` | 4034 | Solve 40 puzzles across ice, stone, and locks |
| `element_forge` | Element Forge | `apps-games/element-forge` | `apps-games/element-forge-core` | 4035 | Combine materials and fill a collection book |
| `crowd_cannon` | Glimmerhorn | `apps-games/crowd-cannon` | `apps-games/crowd-cannon-core` | 4036 | Slide a cannon, multiply your crowd, and topple the enemy tower |
| `two_player` | Thumbfoolery | `apps-games/two-player` | `apps-games/two-player-core` | 4041 | 106 two-player games, split screen or against a bot |

## Registration and builds

Add the stable ID to `scripts/games/registry-types.ts` and the registration to `scripts/games/registry-games.ts`. Check the client, rules path, identity and engine. Run `bun run games:validate:strict` with the Flutter toolchain available. Update this table and the root README together.

Flutter commands and Dart code generation filter by engine. Use the web workspace scripts for Preact games and the separate `city-drive:*` scripts for Street Royale. The generated Flutter configuration selects the environment, active native identity and save namespace. Check the registry and generated project for each platform before signing.

## Source records

- [ludo](sources/ludo.json)
- [meme-court](sources/meme-court.json)
- [merge-relay](sources/merge-relay.json)
- [pocket-biome](sources/pocket-biome.json)
- [sixty-second-heist](sources/sixty-second-heist.json)
- [snapquest](sources/snapquest.json)

SnapQuest and Peeklings are one product. `snapquest` remains the stable internal ID and `Apps/SnapQuest/` remains its canonical Drive folder. Public titles, subtitles, capabilities, and the complete source record set remain separate from technical bundle identifiers.

Store registration and signing require separate evidence. A registry ID alone establishes neither.

The source provenance manifest is [`sources.json`](sources.json). It records the playbook, current v0.3 indexes, PRDs, detailed references, validation records, decisions, platform records, retrieval times, and SHA-256 values. Refreshing source documents must update that manifest and the affected handoff before changing code.
