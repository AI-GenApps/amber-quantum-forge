# Ludo: "Dice position: Centre" frames

Rendered on 2026-12-12 from the real `GameBoardScreen` in a Flutter widget
test (390x844, four local players, `RepaintBoundary.toImage`). No simulator or
device was used, so these show layout and motion stages, not device rendering.
The capture harness was temporary and is not committed; the shared setup is in
`apps-native/games/ludo/test/support/centre_dice_support.dart`.

| Stage | Corner Pods (Red rolls) | Astral Diamond (Yellow rolls) |
|---|---|---|
| 1. Mid-throw from the roll pad (350 ms) | ![](cornerPods-1-mid-throw.png) | ![](astralDiamond-1-mid-throw.png) |
| 2. Held large over the home square (1350 ms) | ![](cornerPods-2-held-centre.png) | ![](astralDiamond-2-held-centre.png) |
| 3. Badge on the roller's home triangle (2550 ms) | ![](cornerPods-3-badge.png) | ![](astralDiamond-3-badge.png) |

The roll pad and pod dice show the rolled face without tumbling.
