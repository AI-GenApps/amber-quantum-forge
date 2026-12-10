/// Maps a [LudoBoardLayout] to its builder, board skin and board orientation.
/// Each layout lives in its own file, so editing one never touches this one.
library;

import 'package:flutter/widgets.dart';

import '../../game/ludo_board_skin.dart';
import '../../state/ludo_board_layout_setting.dart';
import 'astral_diamond_layout.dart';
import 'board_layout_chrome.dart';
import 'corner_pods_layout.dart';
import 'orbit_arena_layout.dart';
import 'vortex_tabletop_layout.dart';

/// Builds the screen body for [layout] from [data].
Widget buildBoardLayout(LudoBoardLayout layout, LudoBoardChromeData data) =>
    switch (layout) {
      LudoBoardLayout.cornerPods => buildCornerPodsLayout(data),
      LudoBoardLayout.orbitArena => buildOrbitArenaLayout(data),
      LudoBoardLayout.vortexTabletop => buildVortexTabletopLayout(data),
      LudoBoardLayout.astralDiamond => buildAstralDiamondLayout(data),
    };

/// The board skin [layout] draws the board, tokens and dice with.
LudoBoardSkin skinFor(LudoBoardLayout layout) => switch (layout) {
  LudoBoardLayout.cornerPods => LudoBoardSkin.cornerPods,
  LudoBoardLayout.orbitArena => LudoBoardSkin.orbitArena,
  LudoBoardLayout.vortexTabletop => LudoBoardSkin.vortexTabletop,
  LudoBoardLayout.astralDiamond => LudoBoardSkin.astralDiamond,
};

/// Whether [layout] turns the board 45 degrees into a diamond.
bool isDiamond(LudoBoardLayout layout) =>
    layout == LudoBoardLayout.astralDiamond;
