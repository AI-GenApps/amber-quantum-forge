/// Shared setup for the centre-dice tests and evidence frames.
library;

import 'package:flame/game.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_dice_position_setting.dart';
import 'package:ludo/src/state/ludo_local_save.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

import 'board_orientation_support.dart' show turnPoint;

/// The die the overlay throws.
final centreDie = find.byKey(const Key('centre-die'));

/// Each colour's home-triangle centroid on the un-turned board, as fractions
/// of the side: one cell out from the centre toward the colour's own side.
/// Written out here so the tests do not reuse the code under test.
const unturnedTriangle = {
  LudoColor.red: (0.5 - 1 / 15, 0.5),
  LudoColor.green: (0.5, 0.5 - 1 / 15),
  LudoColor.yellow: (0.5 + 1 / 15, 0.5),
  LudoColor.blue: (0.5, 0.5 + 1 / 15),
};

Rect boardRectOf(WidgetTester tester) =>
    tester.getRect(find.byType(GameWidget<LudoGame>));

Offset triangleOnScreen(
  WidgetTester tester,
  LudoColor color, {
  required bool diamond,
  int turns = 0,
}) {
  final board = boardRectOf(tester);
  final (fx, fy) = unturnedTriangle[color]!;
  final (x, y) = turnPoint(fx, fy, turns, diamond);
  return board.topLeft + Offset(x, y) * board.width;
}

/// Four local players (pass-and-play, board un-turned).
const fourHumans = LudoLocalMatchConfig(
  ruleset: LudoRuleset.quick,
  isComputerMatch: false,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.green, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: false),
    LudoSeatConfig(color: LudoColor.blue, isBot: false),
  ],
);

/// One human (red) against the computer (yellow).
const versusBot = LudoLocalMatchConfig(
  ruleset: LudoRuleset.quick,
  isComputerMatch: true,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: true, botDifficulty: 'easy'),
  ],
);

/// A quick match (tokens already on the track, so every roll waits for a
/// move) with [seat] up.
LudoMatchState stateWithSeatUp(LudoLocalMatchConfig config, int seat) {
  final initial = LudoMatchState.initial(
    ruleset: config.ruleset,
    subjects: [for (var i = 0; i < config.seats.length; i++) 'seat-$i'],
  );
  return LudoMatchState(
    ruleset: initial.ruleset,
    players: initial.players,
    currentPlayerIndex: seat,
    phase: LudoMatchPhase.awaitingRoll,
  );
}

Future<void> settleBoard(WidgetTester tester) async {
  for (var i = 0; i < 6; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

/// Pumps the real game screen on a 390x844 phone.
Future<void> pumpMatch(
  WidgetTester tester, {
  required LudoBoardLayout layout,
  LudoDicePositionSetting? dicePosition,
  LudoBoardLayoutSetting? layoutSetting,
  LudoLocalMatchConfig config = fourHumans,
  int seatUp = 0,
  bool reducedMotion = false,
  Duration botTurnDelay = const Duration(milliseconds: 500),
  Key? screenKey,
  Key? boundaryKey,
  bool settle = true,
  LudoMatchState? initialState,
  int diceSeed = 3,
}) async {
  tester.view.physicalSize = const Size(390, 844) * 3;
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      debugShowCheckedModeBanner: false,
      home: RepaintBoundary(
        key: boundaryKey,
        child: GameBoardScreen(
          key: screenKey,
          config: config,
          seatIdentities: [
            for (var i = 0; i < config.seats.length; i++)
              LudoSeatIdentity(
                name: 'Player ${i + 1}',
                avatarId: '${config.seats[i].color.name}-face',
              ),
          ],
          soundSettings: LudoSoundSettings(),
          diceSeed: diceSeed,
          autoMove: false,
          reducedMotion: ReducedMotionSetting(enabled: reducedMotion),
          boardLayout: layoutSetting ?? LudoBoardLayoutSetting(layout: layout),
          dicePosition: dicePosition,
          initialState: initialState ?? stateWithSeatUp(config, seatUp),
          botTurnDelay: botTurnDelay,
          localSave: LudoLocalSave(
            saveStore: MemorySaveStore(),
            appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
          ),
          telemetry: LudoTelemetry(sink: MemoryTelemetrySink()),
        ),
      ),
    ),
  );
  if (settle) await settleBoard(tester);
}
