/// Vortex Tabletop board layout.
///
/// TODO(vortexTabletop): STUB. Until this layout is built it renders the Corner Pods
/// layout. Replace the body of [buildVortexTabletopLayout] with the real
/// implementation of the Vortex Tabletop mockup (`.agents/resources/2026-12-11/
/// board-layouts/agy.html (first direction)`) against the
/// `LudoBoardChromeData` contract in `board_layout_chrome.dart`; the
/// registry already points here, so no other file needs editing. Restyle the
/// skin in `lib/src/game/skins/vortex_tabletop_skin.dart`.
library;

import 'package:flutter/widgets.dart';

import 'board_layout_chrome.dart';
import 'corner_pods_layout.dart';

/// Builds the Vortex Tabletop layout (currently the Corner Pods layout).
Widget buildVortexTabletopLayout(LudoBoardChromeData data) =>
    buildCornerPodsLayout(data);
