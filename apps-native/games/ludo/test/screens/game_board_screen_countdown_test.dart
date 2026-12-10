/// The turn countdown text ("27s") used to repaint only in online matches
/// (the 1-second `_ringTicker` ran only for them). Local matches now tick
/// whenever a human seat is up with a deadline set.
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

int _secondsShown(WidgetTester tester) {
  final text = tester.widget<Text>(
    find.descendant(
      of: find.byKey(const Key('orbit-pod-countdown')),
      matching: find.byType(Text),
    ),
  );
  return int.parse(text.data!.replaceAll('s', ''));
}

void main() {
  testWidgets('the countdown text ticks down in a local vs-computer human '
      'turn', (tester) async {
    // The deadline is armed from the real clock; the fake clock shifts the
    // chrome's notion of "now" forward without waiting in real time.
    var elapsed = Duration.zero;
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
          nowForTest: () => DateTime.now().add(elapsed),
          localSave: LudoLocalSave(
            saveStore: MemorySaveStore(),
            appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
          ),
          telemetry: LudoTelemetry(sink: MemoryTelemetrySink()),
        ),
      ),
    );
    await tester.pump();

    final before = _secondsShown(tester);
    expect(before, inInclusiveRange(29, 30));

    elapsed = const Duration(seconds: 6);
    // No state change, no tap: only the 1-second ticker can repaint.
    await tester.pump(const Duration(seconds: 1));
    final after = _secondsShown(tester);
    expect(after, lessThan(before));
    expect(after, inInclusiveRange(23, 25));

    elapsed = const Duration(seconds: 12);
    await tester.pump(const Duration(seconds: 1));
    expect(_secondsShown(tester), lessThan(after));

    // Disposing the board cancels the ticker (the framework fails a test
    // that leaves a periodic timer pending).
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
