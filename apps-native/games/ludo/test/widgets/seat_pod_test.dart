import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_view.dart' show LudoScreenCorner;
import 'package:ludo/src/screens/board_layouts/board_layout_chrome.dart';
import 'package:ludo/src/screens/board_layouts/corner_pods_pod.dart';
import 'package:ludo/src/widgets/ludo_turn_countdown.dart';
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

  testWidgets('the ring and chip go gold, amber from 10 s and red from 5 s', (
    tester,
  ) async {
    final now = DateTime(2026, 1, 1, 12);
    Future<void> pumpAt(int seconds) => tester.pumpWidget(
      _wrap(
        SeatPod(
          data: _pod(
            isActive: true,
            deadline: now.add(Duration(seconds: seconds)),
            now: now,
          ),
        ),
      ),
    );
    Color ring() => tester
        .widget<CircularProgressIndicator>(
          find.byType(CircularProgressIndicator),
        )
        .color!;

    await pumpAt(25);
    expect(ring(), ludoCountdownGold);
    expect(find.text('25s'), findsOneWidget);
    await pumpAt(9);
    expect(ring(), ludoCountdownAmber);
    await pumpAt(4);
    expect(ring(), ludoCountdownRed);
    expect(find.text('4s'), findsOneWidget);
  });

  testWidgets('an active seat with no tracked deadline shows no countdown', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(SeatPod(data: _pod(isActive: true))));
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byType(LudoSecondsChip), findsNothing);
    expect(find.text('Your turn'), findsOneWidget);
  });

  testWidgets('the local human\'s inactive pod carries a You chip; others '
      'and Pass N Play seats do not', (tester) async {
    LudoSeatPodData seat({
      required bool isYou,
      bool isLocal = true,
      String name = 'Aarav',
    }) => LudoSeatPodData(
      corner: LudoScreenCorner.bottomLeft,
      color: LudoColor.red,
      name: name,
      avatarId: 'red-face',
      isLocal: isLocal,
      isYou: isYou,
    );
    await tester.pumpWidget(_wrap(SeatPod(data: seat(isYou: true))));
    expect(find.byKey(const Key('pod-you-chip')), findsOneWidget);

    // A seat already named "You" must not read "You You".
    await tester.pumpWidget(
      _wrap(SeatPod(data: seat(isYou: true, name: 'You'))),
    );
    expect(find.text('You'), findsOneWidget);
    expect(find.byKey(const Key('pod-you-chip')), findsNothing);

    await tester.pumpWidget(_wrap(SeatPod(data: seat(isYou: false))));
    expect(find.byKey(const Key('pod-you-chip')), findsNothing);

    await tester.pumpWidget(
      _wrap(SeatPod(data: seat(isYou: false, isLocal: false))),
    );
    expect(find.byKey(const Key('pod-you-chip')), findsNothing);
  });

  testWidgets('the semantic label names the level and home count, never the '
      'seconds', (tester) async {
    final handle = tester.ensureSemantics();
    final now = DateTime(2026, 1, 1, 12);
    await tester.pumpWidget(
      _wrap(
        SeatPod(
          data: LudoSeatPodData(
            corner: LudoScreenCorner.bottomLeft,
            color: LudoColor.red,
            name: 'Aarav',
            avatarId: 'red-face',
            isActive: true,
            isLocal: true,
            isYou: true,
            level: 7,
            tokensHome: 2,
            deadline: now.add(const Duration(seconds: 12)),
            now: now,
          ),
        ),
      ),
    );
    expect(
      find.bySemanticsLabel('Aarav, your move, level 7, 2 of 4 home'),
      findsOneWidget,
    );
    handle.dispose();
  });

  testWidgets('shows the last roll, tokens home and capture badge', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(SeatPod(data: _pod(lastRoll: 5, tokensHome: 2, hasCaptured: true))),
    );
    expect(find.byKey(const Key('pod-last-roll')), findsOneWidget);
    expect(find.byKey(const Key('capture-indicator-badge')), findsOneWidget);
    expect(find.byKey(const Key('pod-home-count')), findsOneWidget);
    expect(find.text('2/4'), findsOneWidget);
    expect(find.byIcon(Icons.home_rounded), findsOneWidget);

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
    expect(find.byKey(const Key('pod-home-count')), findsNothing);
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
