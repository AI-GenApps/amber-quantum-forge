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
  testWidgets('a new roll tumbles for the full roll time, then lands', (
    tester,
  ) async {
    await tester.pumpWidget(_host(3, 0));
    expect(_painter(tester).progress, 1.0);

    await tester.pumpWidget(_host(5, 1));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 80));
      expect(
        _painter(tester).progress,
        lessThan(1.0),
        reason: 'still tumbling at step $i',
      );
    }

    await tester.pump(LudoRollingDie.duration);
    expect(_painter(tester).progress, 1.0);
    expect(_painter(tester).face, 5);
  });

  testWidgets('the same value rolled again still tumbles', (tester) async {
    await tester.pumpWidget(_host(6, 1));
    await tester.pumpWidget(_host(6, 2));
    await tester.pump(const Duration(milliseconds: 100));
    expect(_painter(tester).progress, lessThan(1.0));
    await tester.pumpAndSettle();
    expect(_painter(tester).progress, 1.0);
  });

  testWidgets('no tumble without a new roll or with animations off', (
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
    expect(_painter(tester).face, 4);
  });
}
