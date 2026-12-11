import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/widgets/ludo_rolling_die.dart';

Widget _host(int face, int serial, {bool disableAnimations = false}) =>
    MediaQuery(
      data: MediaQueryData(disableAnimations: disableAnimations),
      child: Center(
        child: SizedBox(
          width: 60,
          height: 60,
          child: LudoRollingDie(face: face, rollSerial: serial),
        ),
      ),
    );

/// The private painter's state, read dynamically.
dynamic _painter(WidgetTester tester) => tester
    .widget<CustomPaint>(
      find.descendant(
        of: find.byType(LudoRollingDie),
        matching: find.byType(CustomPaint),
      ),
    )
    .painter;

void main() {
  group('3D die geometry', () {
    test('each resting pose shows its own face to the player', () {
      for (var face = 1; face <= 6; face++) {
        final rest = ludoDieRestAngles(face);
        final pose = LudoDiePose(rest.$1, rest.$2, 0);
        expect(ludoDieFrontFace(pose), face);
        expect(ludoDieFacing(pose)[face], closeTo(1, 1e-9));
        // Opposite faces add up to 7, as on a real die.
        expect(ludoDieFacing(pose)[7 - face], closeTo(-1, 1e-9));
      }
    });

    test('every throw lands exactly on the rolled face', () {
      for (var face = 1; face <= 6; face++) {
        for (var seed = 0; seed < 20; seed++) {
          final thrown = LudoDieThrow.random(face, math.Random(seed));
          final end = thrown.poseAt(1);
          expect(ludoDieFrontFace(end), face);
          expect(end.lift, 0);
          expect(end.drift, 0);
        }
      }
    });

    test('mid-throw the die is airborne and turned to other faces', () {
      final thrown = LudoDieThrow.random(4, math.Random(3));
      final early = thrown.poseAt(0.2);
      expect(early.lift, greaterThan(0.3));
      final fronts = {
        for (var i = 0; i < 20; i++) ludoDieFrontFace(thrown.poseAt(i / 25)),
      };
      expect(fronts.length, greaterThanOrEqualTo(3));
    });
  });

  testWidgets('a new roll throws for the full roll time, then lands', (
    tester,
  ) async {
    await tester.pumpWidget(_host(3, 0));
    expect(_painter(tester).progress, 1.0);

    await tester.pumpWidget(_host(5, 1));
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 90));
      expect(
        _painter(tester).progress,
        lessThan(1.0),
        reason: 'still rolling at step $i',
      );
    }
    await tester.pump(LudoRollingDie.duration);
    expect(_painter(tester).progress, 1.0);
    expect(ludoDieFrontFace(_painter(tester).pose as LudoDiePose), 5);
  });

  testWidgets('the same value rolled again still throws', (tester) async {
    await tester.pumpWidget(_host(6, 1));
    await tester.pumpWidget(_host(6, 2));
    await tester.pump(const Duration(milliseconds: 100));
    expect(_painter(tester).progress, lessThan(1.0));
    await tester.pumpAndSettle();
    expect(_painter(tester).progress, 1.0);
  });

  testWidgets('no throw without a new roll or with animations off', (
    tester,
  ) async {
    await tester.pumpWidget(_host(2, 4));
    await tester.pumpWidget(_host(2, 4));
    await tester.pump(const Duration(milliseconds: 50));
    expect(_painter(tester).progress, 1.0);

    await tester.pumpWidget(_host(2, 4, disableAnimations: true));
    await tester.pumpWidget(_host(4, 5, disableAnimations: true));
    await tester.pump(const Duration(milliseconds: 50));
    expect(_painter(tester).progress, 1.0);
    expect(ludoDieFrontFace(_painter(tester).pose as LudoDiePose), 4);
  });
}
