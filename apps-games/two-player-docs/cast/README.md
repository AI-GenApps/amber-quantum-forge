# Google Cast

These screenshots use a simulated Cast device and a real local room. The phone is 390 × 844 and the receiver is 1280 × 720.

| Ready | Connecting |
| --- | --- |
| ![Cast is available](idle.png) | ![Picking a device](connecting.png) |
| Showing on the TV | Connection error |
| ![Stop casting](casting.png) | ![Retry or use a code](error.png) |

![Chess on the receiver](receiver.png)

From `apps-games/two-player`, with ports 8793 and 8794 free, run the following in a local test shell. The test intercepts both Google scripts. Never deploy this test build.

```sh
VITE_DUO_CAST_STAGING=simulated bun run build:pilot
TV_SHOTS="$PWD/../two-player-docs/cast" VITE_DUO_CAST_STAGING=simulated bun run e2e:pilot saved-cast.spec.ts
```

See the [registration guide](../../../docs-internal/setup/thumbfoolery-cast.md) for physical devices.
