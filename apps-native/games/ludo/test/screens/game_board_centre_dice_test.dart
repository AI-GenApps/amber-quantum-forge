/// The "Centre" dice position on the real game screen: a die is thrown from
/// the roller's side to the middle of the board and parks on their home
/// triangle, in every board layout; "By player" keeps the in-place dice.
library;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_view.dart';
import 'package:ludo/src/game/ludo_board_component.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_dice_position_setting.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo/src/widgets/ludo_centre_dice_overlay.dart';
import 'package:ludo/src/widgets/ludo_rolling_die.dart';
import 'package:ludo_rules/ludo_rules.dart';

import '../support/board_orientation_support.dart' show turnsToBottomLeft;
import '../support/centre_dice_support.dart';

const _layouts = LudoBoardLayout.values;

/// Every die on screen other than the centre one.
Iterable<LudoRollingDie> _otherDice(WidgetTester tester) => tester
    .widgetList<LudoRollingDie>(find.byType(LudoRollingDie))
    .where((die) => die.key != const Key('centre-die'));

double _cell(WidgetTester tester, LudoBoardLayout layout) =>
    LudoBoardView(diamond: layout == LudoBoardLayout.astralDiamond)
        .cellSize(Offset.zero & boardRectOf(tester).size);

Future<void> _roll(WidgetTester tester) async {
  await tester.tap(find.byType(DiceZone));
  await tester.pump();
}

/// Past the throw, the hold and the shrink, and past the hidden board die.
Future<void> _finishShow(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 200));
  }
}

Future<void> _unmount(WidgetTester tester) =>
    tester.pumpWidget(const SizedBox.shrink());

void _expectNear(Offset actual, Offset expected, {double within = 0.5}) {
  expect(
    (actual - expected).distance,
    lessThan(within),
    reason: '$actual is not at $expected',
  );
}

void main() {
  for (final layout in _layouts) {
    final diamond = layout == LudoBoardLayout.astralDiamond;

    testWidgets('${layout.name}: the die travels from the pad to the centre, '
        'holds, then parks on the roller\'s triangle', (tester) async {
      await pumpMatch(tester, layout: layout);
      expect(centreDie, findsNothing);
      final pad = tester.getCenter(find.byType(DiceZone));

      await _roll(tester);
      final full = _cell(tester, layout) * 3;
      final centre = boardRectOf(tester).center;
      _expectNear(tester.getCenter(centreDie), pad, within: 2);
      expect(tester.getRect(centreDie).width, closeTo(full * 0.6, 0.5));
      // No second die tumbles on the pad or the pods.
      expect(_otherDice(tester), isNotEmpty);
      expect(_otherDice(tester).every((die) => die.rollSerial == 0), isTrue);
      expect(tester.widget<LudoRollingDie>(centreDie).rollSerial, 1);

      await tester.pump(const Duration(milliseconds: 500));
      final midway = tester.getCenter(centreDie);
      expect((midway - centre).distance, lessThan((pad - centre).distance));

      await tester.pump(const Duration(milliseconds: 600));
      _expectNear(tester.getCenter(centreDie), centre);
      expect(tester.getRect(centreDie).width, closeTo(full, 0.5));
      await tester.pump(const Duration(milliseconds: 500));
      _expectNear(tester.getCenter(centreDie), centre);

      await _finishShow(tester);
      _expectNear(
        tester.getCenter(centreDie),
        triangleOnScreen(tester, LudoColor.red, diamond: diamond),
      );
      expect(tester.getRect(centreDie).width, closeTo(full * 0.45, 0.5));
      await _unmount(tester);
    });

    testWidgets('${layout.name}: By player has no centre die and the pad die '
        'tumbles as before', (tester) async {
      await pumpMatch(
        tester,
        layout: layout,
        dicePosition: LudoDicePositionSetting(
          position: LudoDicePosition.byPlayer,
        ),
      );
      await _roll(tester);
      expect(find.byType(LudoCentreDiceOverlay), findsNothing);
      expect(centreDie, findsNothing);
      final pad = tester.widget<LudoRollingDie>(
        find.descendant(
          of: find.byType(DiceZone),
          matching: find.byType(LudoRollingDie),
        ),
      );
      expect(pad.rollSerial, 1);
      await _finishShow(tester);
      await _unmount(tester);
    });

    testWidgets('${layout.name}: with Reduce Motion the die appears directly '
        'as the badge', (tester) async {
      await pumpMatch(tester, layout: layout, reducedMotion: true);
      await _roll(tester);
      _expectNear(
        tester.getCenter(centreDie),
        triangleOnScreen(tester, LudoColor.red, diamond: diamond),
      );
      expect(
        tester.getRect(centreDie).width,
        closeTo(_cell(tester, layout) * 3 * 0.45, 0.5),
      );
      final die = tester.widget<LudoRollingDie>(centreDie);
      expect(die.rollSerial, 0);
      expect(die.throwOnMount, isFalse);
      // The pad shows the same face, still.
      expect(_otherDice(tester).any((d) => d.face == die.face), isTrue);
      await _finishShow(tester);
      await _unmount(tester);
    });
  }

  for (final layout in [
    LudoBoardLayout.cornerPods,
    LudoBoardLayout.astralDiamond,
  ]) {
    final diamond = layout == LudoBoardLayout.astralDiamond;
    for (var seat = 0; seat < 4; seat++) {
      final color = fourHumans.seats[seat].color;
      testWidgets('${layout.name}: ${color.name}\'s badge lands on the '
          '${color.name} triangle', (tester) async {
        await pumpMatch(tester, layout: layout, seatUp: seat);
        await _roll(tester);
        await _finishShow(tester);
        final expected = triangleOnScreen(tester, color, diamond: diamond);
        _expectNear(tester.getCenter(centreDie), expected);
        await _unmount(tester);
      });
    }

    testWidgets('${layout.name}: a computer seat throws from its pod, onto '
        'its triangle on the turned board', (tester) async {
      await pumpMatch(
        tester,
        layout: layout,
        config: versusBot,
        seatUp: 1,
        settle: false,
      );
      // The computer rolls straight away; this is the throw's first frame.
      await tester.pump();
      final pod = layout == LudoBoardLayout.cornerPods
          ? find.ancestor(
              of: find.text('Player 2'),
              matching: find.byWidgetPredicate(
                (w) =>
                    w.key is ValueKey<String> &&
                    (w.key! as ValueKey<String>).value.startsWith('seat-pod-'),
              ),
            )
          : find.byKey(const ValueKey('astral-pod-north'));
      _expectNear(
        tester.getCenter(centreDie),
        tester.getCenter(pod.first),
        within: 3,
      );
      await _finishShow(tester);
      _expectNear(
        tester.getCenter(centreDie),
        triangleOnScreen(
          tester,
          LudoColor.yellow,
          diamond: diamond,
          turns: turnsToBottomLeft(LudoColor.red, diamond),
        ),
      );
      await _unmount(tester);
    });
  }

  test('each centroid lies inside that colour\'s painted triangle', () {
    const board = Rect.fromLTWH(0, 0, 300, 300);
    final home = Rect.fromLTWH(120, 120, 60, 60);
    for (final color in LudoColor.values) {
      final centroid = ludoHomeTriangleCentroid(
        color,
        const LudoBoardView(),
        board,
      );
      expect(
        ludoCenterTrianglePath(color, home).contains(centroid),
        isTrue,
        reason: color.name,
      );
    }
  });

  testWidgets('the die never takes a tap', (tester) async {
    await pumpMatch(tester, layout: LudoBoardLayout.cornerPods);
    await _roll(tester);
    await tester.pump(const Duration(milliseconds: 1100));
    final die = tester.renderObject(centreDie);
    final hits = tester.hitTestOnBinding(boardRectOf(tester).center);
    expect(hits.path.any((entry) => entry.target == die), isFalse);
    expect(
      hits.path.any((entry) => entry.target is RenderPointerListener),
      isTrue,
      reason: 'the board underneath still gets the tap',
    );
    await _finishShow(tester);
    await _unmount(tester);
  });

  testWidgets('switching the setting mid-match swaps the dice without a '
      'second throw', (tester) async {
    final setting = LudoDicePositionSetting();
    await pumpMatch(
      tester,
      layout: LudoBoardLayout.cornerPods,
      dicePosition: setting,
    );
    await _roll(tester);
    await _finishShow(tester);

    setting.value = LudoDicePosition.byPlayer;
    await tester.pump();
    expect(centreDie, findsNothing);
    expect(_otherDice(tester).every((die) => die.rollSerial == 0), isTrue);

    setting.value = LudoDicePosition.centre;
    await tester.pump();
    await tester.pump();
    expect(tester.widget<LudoRollingDie>(centreDie).throwOnMount, isFalse);
    _expectNear(
      tester.getCenter(centreDie),
      triangleOnScreen(tester, LudoColor.red, diamond: false),
    );
    await _unmount(tester);
  });

  testWidgets('the badge follows a layout change mid-match', (tester) async {
    final layout = LudoBoardLayoutSetting();
    await pumpMatch(
      tester,
      layout: LudoBoardLayout.cornerPods,
      layoutSetting: layout,
    );
    await _roll(tester);
    await _finishShow(tester);
    for (final next in _layouts.reversed) {
      layout.value = next;
      await settleBoard(tester);
      _expectNear(
        tester.getCenter(centreDie),
        triangleOnScreen(
          tester,
          LudoColor.red,
          diamond: next == LudoBoardLayout.astralDiamond,
        ),
      );
    }
    expect(tester.takeException(), isNull);
    await _unmount(tester);
  });
}
