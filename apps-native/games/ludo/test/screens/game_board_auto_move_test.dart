/// Auto-move (local matches): when the human's roll leaves one real
/// choice, the screen plays it without a tap; with a real choice it waits.
library;

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_rules/ludo_rules.dart';

import '../support/board_orientation_support.dart';

void main() {
  final colors = colorsWithLocalFirst(LudoColor.red);

  List<int> seat0Positions(WidgetTester tester) => [
    for (final token in gameOf(tester).matchState!.players[0].tokens)
      token.pathPosition,
  ];

  testWidgets('a lone legal token moves by itself', (tester) async {
    // Roll 3: only token 0 (on the track) can move.
    await pumpVsComputer(
      tester,
      colors: colors,
      diamond: false,
      autoMove: true,
      state: stateWith(
        colors,
        phase: LudoMatchPhase.awaitingMove,
        roll: 3,
        seat0Tokens: const [10, -1, -1, -1],
      ),
    );
    await pumpFrames(tester, ms: 600);
    expect(seat0Positions(tester), [13, -1, -1, -1]);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('several legal tokens on the same square count as one choice: '
      'a 6 with every token in the yard brings one out', (tester) async {
    await pumpVsComputer(
      tester,
      colors: colors,
      diamond: false,
      autoMove: true,
      state: stateWith(
        colors,
        phase: LudoMatchPhase.awaitingMove,
        roll: 6,
        seat0Tokens: const [-1, -1, -1, -1],
      ),
    );
    await pumpFrames(tester, ms: 600);
    final state = gameOf(tester).matchState!;
    expect(seat0Positions(tester).where((p) => p >= 0).length, 1);
    // A 6 earns another roll for the same seat.
    expect(state.currentPlayerIndex, 0);
    expect(state.phase, LudoMatchPhase.awaitingRoll);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('a real choice waits for the player', (tester) async {
    // Roll 3: tokens on two different squares can both move.
    await pumpVsComputer(
      tester,
      colors: colors,
      diamond: false,
      autoMove: true,
      state: stateWith(
        colors,
        phase: LudoMatchPhase.awaitingMove,
        roll: 3,
        seat0Tokens: const [10, 20, -1, -1],
      ),
    );
    await pumpFrames(tester, ms: 1500);
    expect(gameOf(tester).matchState!.phase, LudoMatchPhase.awaitingMove);
    expect(seat0Positions(tester), [10, 20, -1, -1]);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('autoMove: false leaves a lone legal token for the player', (
    tester,
  ) async {
    await pumpVsComputer(
      tester,
      colors: colors,
      diamond: false,
      state: stateWith(
        colors,
        phase: LudoMatchPhase.awaitingMove,
        roll: 3,
        seat0Tokens: const [10, -1, -1, -1],
      ),
    );
    await pumpFrames(tester, ms: 1500);
    expect(gameOf(tester).matchState!.phase, LudoMatchPhase.awaitingMove);
    expect(seat0Positions(tester), [10, -1, -1, -1]);
    await tester.pumpWidget(const SizedBox());
  });
}
