/// Orbit Arena board layout.
///
/// TODO(orbitArena): STUB. Until this layout is built it renders the Corner Pods
/// layout. Replace the body of [buildOrbitArenaLayout] with the real
/// implementation of the Orbit Arena mockup (`.agents/resources/2026-12-11/
/// board-layouts/codex.html (.cx-orbit)`) against the
/// `LudoBoardChromeData` contract in `board_layout_chrome.dart`; the
/// registry already points here, so no other file needs editing. Restyle the
/// skin in `lib/src/game/skins/orbit_arena_skin.dart`.
library;

import 'package:flutter/widgets.dart';

import 'board_layout_chrome.dart';
import 'corner_pods_layout.dart';

/// Builds the Orbit Arena layout (currently the Corner Pods layout).
Widget buildOrbitArenaLayout(LudoBoardChromeData data) =>
    buildCornerPodsLayout(data);
