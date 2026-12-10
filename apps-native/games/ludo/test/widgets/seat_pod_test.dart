import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_view.dart' show LudoScreenCorner;
import 'package:ludo/src/screens/board_layouts/board_layout_chrome.dart';
import 'package:ludo/src/screens/board_layouts/corner_pods_pod.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

Widget _wrap(Widget child) => MaterialApp(
  theme: ThemeData(useMaterial3: true, brightness: Brightness.dark),
  home: Scaffold(body: Center(child: child)),
);

LudoSeatPodData _pod({
  bool isActive = false,
  DateTime? deadline,
  DateTime? now,
  int? lastRoll,
  int tokensHome = 0,
  bool hasCaptured = false,
  String name = 'You',
}) => LudoSeatPodData(
  corner: LudoScreenCorner.bottomLeft,
  color: LudoColor.red,
  name: name,
  avatarId: 'red-face',
  isActive: isActive,
  isLocal: true,
  deadline: deadline,
  now: now,
  lastRoll: lastRoll,
  tokensHome: tokensHome,
  hasCaptured: hasCaptured,
);

void main() {
  testWidgets('the countdown ring shows the remaining fraction, only while '
      'active', (tester) async {
    final now = DateTime(2026, 1, 1, 12);
    final deadline = now.add(const Duration(seconds: 20));

    await tester.pumpWidget(
      _wrap(
        SeatPod(
          data: _pod(isActive: true, deadline: deadline, now: now),
        ),
      ),
    );
    final indicator = tester.widget<CircularProgressIndicator>(
      find.byType(CircularProgressIndicator),
    );
    expect(indicator.value, closeTo(20 / 30, 0.001));
    expect(find.text('Your turn'), findsOneWidget);

    await tester.pumpWidget(
      _wrap(
        SeatPod(
          data: _pod(deadline: deadline, now: now),
        ),
      ),
    );
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });

  testWidgets('shows the last roll, tokens home and capture badge', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(SeatPod(data: _pod(lastRoll: 5, tokensHome: 2, hasCaptured: true))),
    );
    expect(find.byKey(const Key('pod-last-roll')), findsOneWidget);
    expect(find.byKey(const Key('capture-indicator-badge')), findsOneWidget);
    final dots = find.descendant(
      of: find.byKey(const Key('pod-home-dots')),
      matching: find.byType(Container),
    );
    expect(dots, findsNWidgets(4));
    final filled = tester
        .widgetList<Container>(dots)
        .where(
          (c) =>
              (c.decoration! as BoxDecoration).color != const Color(0x26FFFFFF),
        )
        .length;
    expect(filled, 2);

    await tester.pumpWidget(_wrap(SeatPod(data: _pod())));
    expect(find.byKey(const Key('pod-last-roll')), findsNothing);
    expect(find.byKey(const Key('capture-indicator-badge')), findsNothing);
  });

  testWidgets('an empty seat is a dashed "Empty seat" pod', (tester) async {
    await tester.pumpWidget(
      _wrap(
        const SeatPod(
          data: LudoSeatPodData.empty(
            corner: LudoScreenCorner.topRight,
            color: LudoColor.green,
          ),
        ),
      ),
    );
    expect(find.text('Empty seat'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byKey(const Key('pod-home-dots')), findsNothing);
  });

  testWidgets('long names are ellipsized, never overflow', (tester) async {
    await tester.pumpWidget(
      _wrap(
        SizedBox(
          width: 150,
          child: SeatPod(
            data: _pod(name: 'A Very Long Player Name That Overflows'),
          ),
        ),
      ),
    );
    final text = tester.widget<Text>(
      find.text('A Very Long Player Name That Overflows'),
    );
    expect(text.overflow, TextOverflow.ellipsis);
    expect(text.maxLines, 1);
    expect(tester.takeException(), isNull);
  });
}
