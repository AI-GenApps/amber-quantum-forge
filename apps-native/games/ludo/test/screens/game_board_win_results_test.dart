/// A 2-player match ends on the results screen as soon as Red brings the
/// last token home, in both rulesets, including the Quick case where Red
/// never captured but the opponent had. Against the Computer Red is the
/// local player, so the header reads "You win!"; in Pass N Play nobody is
/// "you", so it names the winner ("Red wins!").
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/screens/results_screen.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo_rules/ludo_rules.dart';
import 'package:platform_core/platform_core.dart';
import 'package:ludo/src/state/ludo_local_save.dart';

LudoMatchState _state(
  LudoRuleset r, {
  int oppCaptures = 0,
  int redCaptures = 0,
}) {
  final base = LudoMatchState.initial(ruleset: r, subjects: ['a', 'b']);
  final colors = [LudoColor.red, LudoColor.yellow];
  return base.copyWith(
    phase: LudoMatchPhase.awaitingMove,
    currentRoll: 1,
    players: [
      for (var i = 0; i < 2; i++)
        LudoPlayerState(
          seat: i,
          subject: base.players[i].subject,
          color: colors[i],
          captureCount: i == 0 ? redCaptures : oppCaptures,
          tokens: i == 0
              ? [
                  for (var id = 0; id < 3; id++)
                    LudoToken(id: id, pathPosition: r.pathLength),
                  LudoToken(id: 3, pathPosition: r.pathLength - 1),
                ]
              : base.players[i].tokens,
        ),
    ],
  );
}

Future<void> _run(
  WidgetTester tester,
  LudoRuleset r,
  bool bot, {
  int opp = 0,
  int red = 0,
}) async {
  final config = LudoLocalMatchConfig(
    ruleset: r,
    isComputerMatch: bot,
    seats: [
      const LudoSeatConfig(color: LudoColor.red, isBot: false),
      LudoSeatConfig(
        color: LudoColor.yellow,
        isBot: bot,
        botDifficulty: bot ? 'easy' : null,
      ),
    ],
  );
  await tester.pumpWidget(
    MaterialApp(
      home: GameBoardScreen(
        config: config,
        seatIdentities: const [
          LudoSeatIdentity(name: 'Red', avatarId: 'red-face'),
          LudoSeatIdentity(name: 'Yellow', avatarId: 'yellow-face'),
        ],
        soundSettings: LudoSoundSettings(),
        diceSeed: 1,
        reducedMotion: ReducedMotionSetting(enabled: true),
        localSave: LudoLocalSave(
          saveStore: MemorySaveStore(),
          appContext: runtimeAppContext(identity: ludoLocalMatchIdentity),
        ),
        initialState: _state(r, oppCaptures: opp, redCaptures: red),
      ),
    ),
  );
  for (var i = 0; i < 40; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
  expect(find.byType(ResultsScreen), findsOneWidget);
  expect(find.text(bot ? 'You win!' : 'Red wins!'), findsOneWidget);
  expect(find.text(bot ? 'Red wins!' : 'You win!'), findsNothing);
  final results = tester.widget<ResultsScreen>(find.byType(ResultsScreen));
  expect(results.localSeat, bot ? 0 : isNull);
  expect(results.isOnline, isFalse);
  // This board was handed a mid-game state, not played from its first move,
  // so it has no honest match time to show.
  expect(results.matchDuration, isNull);
  await tester.pumpWidget(const SizedBox());
}

void main() {
  testWidgets('classic vs computer', (t) => _run(t, LudoRuleset.classic, true));
  testWidgets(
    'classic pass and play',
    (t) => _run(t, LudoRuleset.classic, false),
  );
  testWidgets(
    'quick, Red has a capture',
    (t) => _run(t, LudoRuleset.quick, true, red: 1),
  );
  testWidgets(
    'quick, nobody captured',
    (t) => _run(t, LudoRuleset.quick, true),
  );
  testWidgets(
    'quick, only the opponent captured (all four home still wins)',
    (t) => _run(t, LudoRuleset.quick, true, opp: 1),
  );
}
