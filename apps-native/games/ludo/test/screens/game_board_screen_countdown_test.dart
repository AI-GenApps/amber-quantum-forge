/// Local matches show no turn countdown: nothing enforces a local turn's
/// 30 s clock, so a timer running to zero would be an empty threat. The
/// online countdown is covered by `ludo_turn_countdown_test.dart` and
/// `game_board_screen_test.dart`.
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_local_save.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

const _config = LudoLocalMatchConfig(
  ruleset: LudoRuleset.quick,
  isComputerMatch: true,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: true, botDifficulty: 'easy'),
  ],
);

const _identities = [
  LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Bot', avatarId: 'yellow-face'),
];

void main() {
  testWidgets('a local human turn shows no countdown', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: GameBoardScreen(
          config: _config,
          seatIdentities: _identities,
          soundSettings: LudoSoundSettings(),
          diceSeed: 7,
          reducedMotion: ReducedMotionSetting(enabled: true),
          boardLayout: LudoBoardLayoutSetting(
            layout: LudoBoardLayout.orbitArena,
          ),
          botTurnDelay: Duration.zero,
          localSave: LudoLocalSave(
            saveStore: MemorySaveStore(),
            appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
          ),
          telemetry: LudoTelemetry(sink: MemoryTelemetrySink()),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Your turn'), findsOneWidget);
    expect(find.byKey(const Key('orbit-pod-countdown')), findsNothing);
  });
}
