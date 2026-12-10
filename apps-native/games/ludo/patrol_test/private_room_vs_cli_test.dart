/// Test B: the phone joins a private room that a CLI player created, then
/// plays the online match to the end (or to a turn cap).
///
/// Inputs (`--dart-define`):
/// - `LUDO_ROOM_CODE` (required): the 6-character room code.
/// - `LUDO_MAX_TURNS` (optional, default 0 = play to the end): stop after the
///   phone seat has rolled this many times (finishing the move that follows
///   the last roll) and assert progress was made.
/// - `LUDO_MAX_SECONDS` (optional, default 900): hard wall-clock limit.
///
/// The other seat is played by `bun run ludo:admin -- play`, started by
/// `bun run ludo:patrol -- room-match` (see docs-internal/gaming/ludo-patrol.md).
library;

import 'package:flutter/material.dart' show GestureDetector;
import 'package:flutter/widgets.dart' show Key, ValueKey;
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/onboarding_welcome_screen.dart';
import 'package:ludo/src/screens/results_screen.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;
import 'package:patrol/patrol.dart';

import 'support/ludo_patrol.dart';

const _roomCode = String.fromEnvironment('LUDO_ROOM_CODE');
const _maxTurns = int.fromEnvironment('LUDO_MAX_TURNS');
const _maxSeconds = int.fromEnvironment('LUDO_MAX_SECONDS', defaultValue: 900);

/// An enabled roll control (a DiceZone with `enabled == true` means it is the
/// local seat's turn to roll).
final _enabledDice = find.byWidgetPredicate(
  (widget) => widget is DiceZone && widget.enabled,
);

/// An enabled token hit target: `GameBoardScreen._tokenHitTarget` only builds
/// a `GestureDetector` inside the keyed target while the token is a legal
/// move; a disabled one is an `IgnorePointer` instead.
Finder _enabledToken(LudoColor color, int tokenId) => find.descendant(
  of: find.byKey(ValueKey('token-hit-${color.name}-$tokenId')),
  matching: find.byType(GestureDetector),
);

Finder? _firstEnabledToken() {
  for (final color in LudoColor.values) {
    for (var id = 0; id < 4; id++) {
      final finder = _enabledToken(color, id);
      if (finder.evaluate().isNotEmpty) return finder;
    }
  }
  return null;
}

void main() {
  patrolTest(
    'joins a CLI-created private room and plays the match',
    config: ludoPatrolConfig,
    ($) async {
      expect(
        _roomCode,
        isNotEmpty,
        reason: 'pass --dart-define LUDO_ROOM_CODE=<code>',
      );

      await resetLudoProfile();
      await launchLudo($);

      await $(OnboardingWelcomeScreen).waitUntilVisible();
      await dismissNativePermissionDialog($);
      await $('Skip').tap();
      ludoStep('onboarding skipped');

      // Online tiles enable once Firebase + the API client have resolved.
      await $('Create or join a room')
          .waitUntilVisible(timeout: const Duration(seconds: 30));
      await $('Play with Friends').tap();

      // Sheet opens on the Create tab; switch to Join and enter the code.
      await $('Join Room').tap();
      await $(const Key('friends-setup-code-field')).enterText(_roomCode);
      await $(const Key('friends-setup-join-button')).tap();
      ludoStep('join submitted ($_roomCode)');

      // The board mounts once the join resolves (the CLI creator already sits
      // in the room, so the match starts as soon as the phone joins).
      final matchMarker = find.bySemanticsIdentifier(ludoMatchIdId);
      await $(GameBoardScreen)
          .waitUntilExists(timeout: const Duration(seconds: 45));
      await $(matchMarker)
          .waitUntilExists(timeout: const Duration(seconds: 45));
      final matchId = $.tester.getSemantics(matchMarker).label;
      final seat = $.tester.getSemantics(
        find.bySemanticsIdentifier(ludoLocalSeatId),
      );
      ludoStep('board visible match=$matchId seat=${seat.label}');

      var rolls = 0;
      var moves = 0;
      var finished = false;
      var lastAction = Stopwatch()..start();
      final total = Stopwatch()..start();

      while (!finished) {
        if (total.elapsed.inSeconds > _maxSeconds) {
          fail(
            'hard limit ${_maxSeconds}s reached: rolls=$rolls moves=$moves '
            '(match $matchId)',
          );
        }
        if ($(ResultsScreen).exists) {
          finished = true;
          break;
        }
        final capReached = _maxTurns > 0 && rolls >= _maxTurns;

        final token = _firstEnabledToken();
        if (token != null) {
          await $.tester.tap(token.first);
          moves++;
          lastAction = Stopwatch()..start();
          ludoStep('move #$moves (after roll #$rolls)');
          await pumpFor($, const Duration(milliseconds: 700));
          if (capReached) break;
          continue;
        }
        if (_enabledDice.evaluate().isNotEmpty) {
          if (capReached) break;
          await $.tester.tap(_enabledDice.first);
          rolls++;
          lastAction = Stopwatch()..start();
          ludoStep('roll #$rolls');
          await pumpFor($, const Duration(milliseconds: 700));
          continue;
        }

        // Not our turn (or a roll/move animation is in flight): wait a little.
        if (lastAction.elapsed.inSeconds > 120) {
          fail(
            'stalled: no actionable control for 120s '
            '(rolls=$rolls moves=$moves, match $matchId)',
          );
        }
        await $.pump(const Duration(milliseconds: 250));
        await dismissNativePermissionDialog(
          $,
          timeout: const Duration(milliseconds: 100),
        );
      }

      ludoStep(
        'done finished=$finished rolls=$rolls moves=$moves '
        'elapsed=${total.elapsed.inSeconds}s',
      );
      if (finished) {
        expect($(ResultsScreen), findsOneWidget);
      } else {
        // Capped run: it is enough that the phone seat actually played.
        expect(rolls, greaterThan(0), reason: 'phone seat never rolled');
        expect(moves, greaterThan(0), reason: 'phone seat never moved a token');
      }
    },
  );
}
