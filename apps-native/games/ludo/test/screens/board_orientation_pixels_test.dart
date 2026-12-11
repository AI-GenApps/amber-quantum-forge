/// Pixel-level regression tests for the board orientation rule: in a vs
/// computer or online match the board is turned so the LOCAL player's yard is
/// at the bottom-left of the screen (the bottom apex of a diamond), every
/// seat's pod sits at the screen corner of that seat's yard, and tokens,
/// highlights and hit targets line up with the rendered cells.
///
/// The expectations here are computed with their own tiny rotation helper
/// (not `LudoBoardView`) and checked against rendered pixels, so a wrong
/// turning direction in the helpers, the Flame transform or the pods cannot
/// hide behind a test that shares the same assumption.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo_rules/ludo_rules.dart';

import '../support/board_orientation_support.dart';

void main() {
  tearDown(() => ludoAutomationEnabledOverride = null);

  for (final diamond in [false, true]) {
    for (final local in LudoColor.values) {
      final shape = diamond ? 'diamond' : 'square';

      testWidgets('vs computer, $shape, local ${local.name}: the local yard is '
          'rendered bottom-left and every yard, pod, glow and token agrees', (
        tester,
      ) async {
        final colors = colorsWithLocalFirst(local);
        final turns = turnsToBottomLeft(local, diamond);
        final shotKey = await pumpVsComputer(
          tester,
          colors: colors,
          diamond: diamond,
          state: stateWith(colors),
        );
        final game = gameOf(tester);
        expect(game.view.quarterTurns, turns);
        expect(game.view.diamond, diamond);
        final board = boardRect(tester);
        final shot = await capture(tester, shotKey);

        for (final color in LudoColor.values) {
          final unturned = unturnedYard[color]!;
          final center = turnPoint(unturned.$1, unturned.$2, turns, diamond);
          // Four points in the yard's coloured frame (2.5 cells from the
          // yard center along its own axes), wherever the turn puts them.
          for (final axis in const [
            (1.0, 0.0),
            (-1.0, 0.0),
            (0.0, 1.0),
            (0.0, -1.0),
          ]) {
            final (vx, vy) = turnVector(
              axis.$1 * 2.5 / 15,
              axis.$2 * 2.5 / 15,
              turns,
              diamond,
            );
            final pixel = shot.at(
              board.left + (center.$1 + vx) * board.width,
              board.top + (center.$2 + vy) * board.width,
            );
            expect(
              nearestSeatColor(pixel),
              color,
              reason:
                  '${color.name} yard frame near $center (axis $axis) should '
                  'be ${color.name}, pixel $pixel',
            );
          }

          // The pod in that yard's corner belongs to that seat. (Only the
          // Corner Pods layout is asserted: a diamond layout owns its own
          // chrome; the corner mapping itself is covered in
          // `ludo_board_view_test.dart`.)
          if (!diamond) {
            final seat = colors.indexOf(color);
            final pod = podAt(tester, cornerAt(center, diamond)).data;
            expect(pod.color, color);
            expect(pod.name, seat == 0 ? 'You' : 'Bot $seat');
            expect(pod.avatarId, '${color.name}-face');
            expect(pod.isLocal, seat == 0);
            expect(pod.isActive, seat == 0);
          }
        }

        if (!diamond) {
          // The local seat's pod really is the bottom-left one, left of
          // the board's middle and below the board.
          final localPod = tester.getRect(
            find.byKey(const ValueKey('seat-pod-bottomLeft')),
          );
          expect(localPod.center.dx, lessThan(board.center.dx));
          expect(localPod.top, greaterThanOrEqualTo(board.bottom - 1));
          expect(podAt(tester, 'bottomLeft').data.color, local);
          expect(podAt(tester, 'bottomLeft').data.name, 'You');
        }

        // The turn glow (seat 0 is up) is drawn around the local yard.
        final unturnedLocal = unturnedYard[local]!;
        final localYard = turnPoint(
          unturnedLocal.$1,
          unturnedLocal.$2,
          turns,
          diamond,
        );
        game.turnHighlight.updateActiveColor(null);
        final withoutGlow = await capture(tester, shotKey);
        // The glow hugs the yard but is clipped by the board edge the yard
        // touches, which biases its centroid inward; it must still be
        // nearer the local yard than any other yard.
        final glow = changedCentroid(shot, withoutGlow, board);
        expect(glow, isNotNull, reason: 'turn glow must be drawn');
        double gap((double, double) a, (double, double) b) =>
            math.sqrt(math.pow(a.$1 - b.$1, 2) + math.pow(a.$2 - b.$2, 2));
        for (final other in LudoColor.values.where((c) => c != local)) {
          final otherYard = turnPoint(
            unturnedYard[other]!.$1,
            unturnedYard[other]!.$2,
            turns,
            diamond,
          );
          expect(
            gap(glow!, localYard),
            lessThan(gap(glow, otherYard)),
            reason:
                'turn glow $glow belongs to ${local.name}, not ${other.name}',
          );
        }

        // Yard tokens are drawn where their cells are rendered: tap each
        // local token at the independently computed spot.
        final taps = <(LudoColor, int)>[];
        game.onTokenTap = (color, id) => taps.add((color, id));
        final placements = LudoGame.placementsFor(game.matchState!);
        for (final placement in placements.where(
          (p) => p.color == local || p.color == colors[2],
        )) {
          final spot = turnPoint(
            cellFraction(placement.cell).$1,
            cellFraction(placement.cell).$2,
            turns,
            diamond,
          );
          await tester.tapAt(global(board, spot));
          await tester.pump(const Duration(milliseconds: 20));
          expect(taps.last, (
            placement.color,
            placement.tokenId,
          ), reason: 'tap on ${placement.color.name} ${placement.tokenId}');
        }
        // Let the gesture recognizers' timers expire before teardown.
        await tester.pump(const Duration(seconds: 1));
        await tester.pumpWidget(const SizedBox());
      });

      testWidgets('vs computer, $shape, local ${local.name}: the legal-move '
          'ring is drawn on the rendered token', (tester) async {
        final colors = colorsWithLocalFirst(local);
        final turns = turnsToBottomLeft(local, diamond);
        // Roll 3: only token 0 (on the track) can move.
        final moving = stateWith(
          colors,
          phase: LudoMatchPhase.awaitingMove,
          roll: 3,
          seat0Tokens: const [10, -1, -1, -1],
        );
        final shotKey = await pumpVsComputer(
          tester,
          colors: colors,
          diamond: diamond,
          state: moving,
        );
        final game = gameOf(tester);
        final board = boardRect(tester);
        final withRing = await capture(tester, shotKey);
        game.legalMoveHighlight.updateFromState(null);
        final withoutRing = await capture(tester, shotKey);

        final cell = LudoGame.placementsFor(moving)
            .firstWhere((p) => p.color == local && p.tokenId == 0)
            .cell;
        final fraction = cellFraction(cell);
        expectNearPoint(
          changedCentroid(withRing, withoutRing, board),
          turnPoint(fraction.$1, fraction.$2, turns, diamond),
          tolerance: 0.02,
          reason: 'legal-move ring for ${local.name} token 0',
        );
        await tester.pumpWidget(const SizedBox());
      });
    }
  }

  testWidgets('the real vs-computer setup (human seat 0 = red) puts red '
      'bottom-left, green top-left, yellow top-right, blue bottom-right', (
    tester,
  ) async {
    final colors = LudoColor.values;
    final shotKey = await pumpVsComputer(
      tester,
      colors: colors,
      diamond: false,
      state: stateWith(colors),
    );
    final board = boardRect(tester);
    final shot = await capture(tester, shotKey);
    final expected = {
      (0.2, 0.8): LudoColor.red,
      (0.2, 0.2): LudoColor.green,
      (0.8, 0.2): LudoColor.yellow,
      (0.8, 0.8): LudoColor.blue,
    };
    for (final entry in expected.entries) {
      final pixel = shot.at(
        board.left + (entry.key.$1 + 2.5 / 15) * board.width,
        board.top + entry.key.$2 * board.width,
      );
      expect(nearestSeatColor(pixel), entry.value);
    }
    expect(podAt(tester, 'bottomLeft').data.name, 'You');
    expect(podAt(tester, 'bottomLeft').data.color, LudoColor.red);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('a 2-player vs-computer match puts the opponent in the '
      'opposite corner: red bottom-left, yellow top-right, green and blue '
      'empty', (tester) async {
    final colors = ludoSeatColors(2);
    final state = LudoMatchState.initial(
      ruleset: LudoRuleset.classic,
      subjects: const ['local-0', 'bot-1'],
    );
    expect(state.players.map((p) => p.color), colors);
    final shotKey = await pumpVsComputer(
      tester,
      colors: colors,
      diamond: false,
      state: state,
    );
    final board = boardRect(tester);
    final shot = await capture(tester, shotKey);
    final expected = {(0.2, 0.8): LudoColor.red, (0.8, 0.2): LudoColor.yellow};
    for (final entry in expected.entries) {
      final pixel = shot.at(
        board.left + (entry.key.$1 + 2.5 / 15) * board.width,
        board.top + entry.key.$2 * board.width,
      );
      expect(nearestSeatColor(pixel), entry.value);
    }
    expect(podAt(tester, 'bottomLeft').data.color, LudoColor.red);
    expect(podAt(tester, 'bottomLeft').data.name, 'You');
    expect(podAt(tester, 'topRight').data.color, LudoColor.yellow);
    expect(podAt(tester, 'topRight').data.isEmpty, isFalse);
    expect(podAt(tester, 'topLeft').data.color, LudoColor.green);
    expect(podAt(tester, 'topLeft').data.isEmpty, isTrue);
    expect(podAt(tester, 'bottomRight').data.color, LudoColor.blue);
    expect(podAt(tester, 'bottomRight').data.isEmpty, isTrue);
    expect(gameOf(tester).dimmedColors, {LudoColor.green, LudoColor.blue});
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('pass and play never rotates: red top-left, pods unchanged', (
    tester,
  ) async {
    const colors = LudoColor.values;
    useCrispPhone(tester);
    final shotKey = GlobalKey();
    await tester.pumpWidget(
      RepaintBoundary(
        key: shotKey,
        child: MaterialApp(
          home: GameBoardScreen(
            autoMove: false,
            config: const LudoLocalMatchConfig(
              ruleset: LudoRuleset.classic,
              isComputerMatch: false,
              seats: [
                LudoSeatConfig(color: LudoColor.red, isBot: false),
                LudoSeatConfig(color: LudoColor.green, isBot: false),
                LudoSeatConfig(color: LudoColor.yellow, isBot: false),
                LudoSeatConfig(color: LudoColor.blue, isBot: false),
              ],
            ),
            seatIdentities: identities(colors),
            soundSettings: LudoSoundSettings(),
            diceSeed: 1,
            reducedMotion: ReducedMotionSetting(enabled: true),
          ),
        ),
      ),
    );
    await pumpFrames(tester);
    final board = boardRect(tester);
    final shot = await capture(tester, shotKey);
    expect(gameOf(tester).view.isIdentity, isTrue);
    for (final entry in unturnedYard.entries) {
      final pixel = shot.at(
        board.left + (entry.value.$1 + 2.5 / 15) * board.width,
        board.top + entry.value.$2 * board.width,
      );
      expect(nearestSeatColor(pixel), entry.key);
      expect(podAt(tester, cornerAt(entry.value, false)).data.color, entry.key);
    }
    await tester.pumpWidget(const SizedBox());
  });
}
