/// Astral Diamond board layout.
///
/// TODO(astralDiamond): STUB. Until this layout is built it renders the Corner Pods
/// layout. Replace the body of [buildAstralDiamondLayout] with the real
/// implementation of the Astral Diamond mockup (`.agents/resources/2026-12-11/
/// board-layouts/agy.html (second direction)`) against the
/// `LudoBoardChromeData` contract in `board_layout_chrome.dart`; the
/// registry already points here, so no other file needs editing. Restyle the
/// skin in `lib/src/game/skins/astral_diamond_skin.dart`.
library;

import 'package:flutter/widgets.dart';

import 'board_layout_chrome.dart';
import 'corner_pods_layout.dart';

/// Builds the Astral Diamond layout (currently the Corner Pods layout).
Widget buildAstralDiamondLayout(LudoBoardChromeData data) =>
    buildCornerPodsLayout(data);
