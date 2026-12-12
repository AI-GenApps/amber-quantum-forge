/// Centre dice: a roll with no legal move hands the turn on at once, so the
/// game waits for the centre die to hold and settle before the computer
/// rolls; otherwise the player never sees their own result.
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/screens/pass_and_play_interstitial.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_dice_position_setting.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo/src/widgets/ludo_rolling_die.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';

import '../support/centre_dice_support.dart';

/// A classic match with every token in its yard: any roll but a 6 has no
/// legal move and passes the turn.
LudoMatchState _allInYard() {
  final initial = LudoMatchState.initial(
    ruleset: LudoRuleset.classic,
    subjects: const ['seat-0', 'seat-1'],
  );
  return LudoMatchState(
    ruleset: initial.ruleset,
    players: initial.players,
    currentPlayerIndex: 0,
    phase: LudoMatchPhase.awaitingRoll,
  );
}

/// A seed whose first roll is not a 6.
int _seedWithoutSix() {
  for (var seed = 1; ; seed++) {
    if (DeterministicRng(seed).nextInt(6) + 1 != 6) return seed;
  }
}

const _classicVersusBot = LudoLocalMatchConfig(
  ruleset: LudoRuleset.classic,
  isComputerMatch: true,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: true, botDifficulty: 'easy'),
  ],
);

int _throwSerial(WidgetTester tester) =>
    tester.widget<LudoRollingDie>(centreDie).rollSerial;

Future<void> _pumpFor(WidgetTester tester, int ms) async {
  for (var t = 0; t < ms; t += 100) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  testWidgets('centre: the computer waits for the player\'s die to settle '
      'after a roll with no move', (tester) async {
    await pumpMatch(
      tester,
      layout: LudoBoardLayout.cornerPods,
      config: _classicVersusBot,
      initialState: _allInYard(),
      diceSeed: _seedWithoutSix(),
    );
    await tester.tap(find.byType(DiceZone));
    await tester.pump();
    expect(_throwSerial(tester), 1);

    // Throw (~1000ms) plus most of the hold: still the player's die.
    await _pumpFor(tester, 1700);
    expect(_throwSerial(tester), 1);

    // After the hold and settle, the computer throws.
    await _pumpFor(tester, 800);
    expect(_throwSerial(tester), 2);
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('by player: no extra wait before the computer rolls', (
    tester,
  ) async {
    await pumpMatch(
      tester,
      layout: LudoBoardLayout.cornerPods,
      config: _classicVersusBot,
      initialState: _allInYard(),
      diceSeed: _seedWithoutSix(),
      dicePosition: LudoDicePositionSetting(
        position: LudoDicePosition.byPlayer,
      ),
    );
    final before = tester
        .widgetList<LudoRollingDie>(find.byType(LudoRollingDie))
        .map((d) => d.rollSerial)
        .fold<int>(0, (a, b) => a + b);
    await tester.tap(find.byType(DiceZone));
    await _pumpFor(tester, 1700);
    final after = tester
        .widgetList<LudoRollingDie>(find.byType(LudoRollingDie))
        .map((d) => d.rollSerial)
        .fold<int>(0, (a, b) => a + b);
    // The player's roll and the computer's roll have both been thrown.
    expect(after - before, greaterThanOrEqualTo(3));
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('pass and play: the next player cannot roll during the '
      'settle pause, and the hand-over shows once', (tester) async {
    const passAndPlay = LudoLocalMatchConfig(
      ruleset: LudoRuleset.classic,
      isComputerMatch: false,
      seats: [
        LudoSeatConfig(color: LudoColor.red, isBot: false),
        LudoSeatConfig(color: LudoColor.yellow, isBot: false),
      ],
    );
    await pumpMatch(
      tester,
      layout: LudoBoardLayout.cornerPods,
      config: passAndPlay,
      initialState: _allInYard(),
      diceSeed: _seedWithoutSix(),
    );
    await tester.tap(find.byType(DiceZone));
    await tester.pump();
    // Past the throw, inside the settle pause: a second tap does nothing.
    await _pumpFor(tester, 1300);
    await tester.tap(find.byType(DiceZone), warnIfMissed: false);
    await tester.pump();
    expect(_throwSerial(tester), 1);

    await _pumpFor(tester, 1200);
    expect(find.byType(PassAndPlayInterstitial), findsOneWidget);
    expect(_throwSerial(tester), 1);
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 5));
  });
}
