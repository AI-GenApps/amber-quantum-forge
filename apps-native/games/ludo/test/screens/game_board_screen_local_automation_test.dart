// Local (vs Computer / Pass N Play) boards keep their behavior: the roll
// control gains its automation identifier in non-release builds (and only
// there), but no online-only marker (token hit targets, match id, local
// seat) is ever rendered.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo_rules/ludo_rules.dart';

Future<void> _pumpLocalBoard(WidgetTester tester) async {
  await tester.pumpWidget(
    MaterialApp(
      home: GameBoardScreen(
        config: const LudoLocalMatchConfig(
          ruleset: LudoRuleset.quick,
          isComputerMatch: true,
          seats: [
            LudoSeatConfig(color: LudoColor.red, isBot: false),
            LudoSeatConfig(
              color: LudoColor.green,
              isBot: true,
              botDifficulty: 'easy',
            ),
          ],
        ),
        seatIdentities: const [
          LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
          LudoSeatIdentity(name: 'Bot', avatarId: 'green-face'),
        ],
        soundSettings: LudoSoundSettings(),
        reducedMotion: ReducedMotionSetting(enabled: true),
        diceSeed: 1,
      ),
    ),
  );
  for (var i = 0; i < 6; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

void main() {
  tearDown(() => ludoAutomationEnabledOverride = null);

  testWidgets('non-release: roll control is identified, nothing online-only', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await _pumpLocalBoard(tester);
    final node = tester.getSemantics(
      find.bySemanticsIdentifier('ludo-roll-dice'),
    );
    expect(node.getSemanticsData().label, contains('Roll dice'));
    for (final id in [
      'ludo-match-id',
      'ludo-local-seat',
      'ludo-token-red-0',
      'ludo-token-green-0',
    ]) {
      expect(find.bySemanticsIdentifier(id), findsNothing, reason: id);
    }
    expect(find.byKey(const ValueKey('token-hit-red-0')), findsNothing);
    semantics.dispose();
  });

  testWidgets('release behavior: no identifier at all on a local board', (
    tester,
  ) async {
    ludoAutomationEnabledOverride = false;
    final semantics = tester.ensureSemantics();
    await _pumpLocalBoard(tester);
    expect(find.bySemanticsIdentifier('ludo-roll-dice'), findsNothing);
    semantics.dispose();
  });
}
