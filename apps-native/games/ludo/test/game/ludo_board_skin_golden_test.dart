/// Golden tests for the four board skins plus a turned and a diamond board.
///
/// Like every golden in this package these are compared on Linux only
/// (`test/support/linux_goldens.dart`): macOS runs build and paint the same
/// boards but skip the pixel comparison, and `--update-goldens` refuses to
/// write there. Generate the PNGs under `test/game/goldens/` on Linux (or
/// copy CI's `_testImage` files from the golden-failures artifact). A test
/// whose PNG has not been added yet is skipped rather than failing (but
/// runs under `--update-goldens`, so Linux can generate it), so the
/// first CI run after adding a skin is not red for a missing file.
library;

import 'dart:io';

import 'package:flame/game.dart';
import 'package:flame_test/flame_test.dart';
import 'package:flutter_test/flutter_test.dart' show autoUpdateGoldenFiles;
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo_rules/ludo_rules.dart';

import 'ludo_board_test_states.dart';

const _dir = 'test/game/goldens';

void _golden(String description, String file, LudoGame Function() game) {
  testGolden(
    description,
    (game, tester) async {},
    game: game(),
    goldenFile: 'goldens/$file',
    size: Vector2.all(320),
    skip: !autoUpdateGoldenFiles && !File('$_dir/$file').existsSync(),
  );
}

void main() {
  for (final skin in LudoBoardSkin.all) {
    _golden(
      '${skin.name} board with a populated match',
      'board_skin_${skin.name}.png',
      () => LudoGame(initialState: populatedBoardState(), skin: skin),
    );
  }

  _golden(
    'a board turned one quarter turn clockwise keeps tokens upright',
    'board_skin_classic_quarter_turn_1.png',
    () => LudoGame(
      initialState: populatedBoardState(),
      view: const LudoBoardView(quarterTurns: 1),
    ),
  );

  _golden(
    'a diamond board puts the local seat at the bottom apex',
    'board_skin_astral_diamond_view.png',
    () => LudoGame(
      initialState: populatedBoardState(),
      skin: LudoBoardSkin.astralDiamond,
      view: LudoBoardView.forLocalColor(LudoColor.red, diamond: true),
    ),
  );

  _golden(
    'a two-player board dims the empty seats\' yards',
    'board_skin_orbit_arena_dimmed.png',
    () => LudoGame(
      initialState: populatedBoardState(),
      skin: LudoBoardSkin.orbitArena,
      dimmedColors: const {LudoColor.green, LudoColor.blue},
    ),
  );
}
