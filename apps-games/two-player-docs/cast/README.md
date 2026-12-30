# Google Cast

These screenshots use a simulated Cast device and a real local room. The main phone view uses Pop at 390 × 844 and the receiver is 1280 × 720.

| Ready | Connecting |
| --- | --- |
| ![Cast is available](idle.png) | ![Picking a device](connecting.png) |
| Showing on the TV | Connection error |
| ![Stop casting](casting.png) | ![Retry or use a code](error.png) |

![Chess on the receiver](receiver.png)

| Retry after a picker error | 320 × 568 | 390 × 844 |
| --- | --- | --- |
| Pop | [Small](pop-320.png) | [Regular](pop-390.png) |
| Rush | [Small](rush-320.png) | [Regular](rush-390.png) |
| Club | [Small](club-320.png) | [Regular](club-390.png) |
| Puff | [Small](puff-320.png) | [Regular](puff-390.png) |
| Byte | [Small](byte-320.png) | [Regular](byte-390.png) |

From `apps-games/two-player`, with ports 8793 and 8794 free, run the following in a local test shell. The test intercepts both Google scripts. Never deploy this test build.

```sh
VITE_DUO_CAST_STAGING=simulated bun run build:themes
THEME_ROOMS=1 TV_SHOTS="$PWD/../two-player-docs/cast" VITE_DUO_CAST_STAGING=simulated bun run e2e:pilot saved-cast.spec.ts
```

See the [registration guide](../../../docs-internal/setup/thumbfoolery-cast.md) for physical devices.
