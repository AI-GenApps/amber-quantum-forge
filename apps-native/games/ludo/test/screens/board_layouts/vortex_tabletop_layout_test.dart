import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/screens/board_layouts/board_layout_chrome.dart';
import 'package:ludo/src/screens/board_layouts/vortex_tabletop_layout.dart';
import 'package:ludo/src/screens/board_layouts/vortex_tabletop_pod.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo_rules/ludo_rules.dart';

final _now = DateTime(2026, 1, 1, 12);

Map<LudoScreenCorner, LudoSeatPodData> _pods({required bool twoPlayers}) {
  return {
    LudoScreenCorner.topLeft: twoPlayers
        ? const LudoSeatPodData.empty(
            corner: LudoScreenCorner.topLeft,
            color: LudoColor.green,
          )
        : const LudoSeatPodData(
            corner: LudoScreenCorner.topLeft,
            color: LudoColor.green,
            name: 'Vega',
            avatarId: 'green-spark',
            lastRoll: 3,
          ),
    LudoScreenCorner.topRight: const LudoSeatPodData(
      corner: LudoScreenCorner.topRight,
      color: LudoColor.yellow,
      name: 'Kira',
      avatarId: 'yellow-face',
      lastRoll: 5,
      tokensHome: 1,
    ),
    LudoScreenCorner.bottomLeft: LudoSeatPodData(
      corner: LudoScreenCorner.bottomLeft,
      color: LudoColor.red,
      name: 'You',
      avatarId: 'red-face',
      isActive: true,
      isLocal: true,
      lastRoll: 6,
      tokensHome: 2,
      deadline: _now.add(const Duration(seconds: 10)),
      turnDuration: const Duration(seconds: 14),
      now: _now,
    ),
    LudoScreenCorner.bottomRight: twoPlayers
        ? const LudoSeatPodData.empty(
            corner: LudoScreenCorner.bottomRight,
            color: LudoColor.blue,
          )
        : const LudoSeatPodData(
            corner: LudoScreenCorner.bottomRight,
            color: LudoColor.blue,
            name: 'Orion',
            avatarId: 'blue-spark',
          ),
  };
}

LudoBoardChromeData _data({
  required bool twoPlayers,
  VoidCallback? onRoll,
  VoidCallback? onPause,
  bool canRoll = true,
  String? feed = 'Rolled a 6: move a token or bring one out',
}) {
  return LudoBoardChromeData(
    board: const ColoredBox(key: Key('placeholder-board'), color: Colors.teal),
    pods: _pods(twoPlayers: twoPlayers),
    boardSkin: LudoBoardSkin.vortexTabletop,
    view: const LudoBoardView(),
    canRoll: canRoll,
    onRoll: onRoll ?? () {},
    onPause: onPause ?? () {},
    currentRoll: 6,
    feedMessage: feed,
    activeColor: LudoColor.red,
  );
}

Future<void> _pump(
  WidgetTester tester,
  LudoBoardChromeData data, {
  Size size = const Size(390, 844),
}) async {
  tester.view.physicalSize = size * 3;
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(home: Scaffold(body: buildVortexTabletopLayout(data))),
  );
}

Finder _pod(String corner) => find.byKey(ValueKey('seat-pod-$corner'));

void main() {
  testWidgets('4 players: four pods in their corners, none empty', (
    tester,
  ) async {
    await _pump(tester, _data(twoPlayers: false));

    expect(find.byType(VortexTabletopPod), findsNWidgets(4));
    expect(find.text('Empty seat'), findsNothing);
    for (final entry in {
      'topLeft': 'Vega',
      'topRight': 'Kira',
      'bottomLeft': 'You',
      'bottomRight': 'Orion',
    }.entries) {
      expect(
        find.descendant(of: _pod(entry.key), matching: find.text(entry.value)),
        findsOneWidget,
        reason: entry.key,
      );
    }
    // Top pods sit above the board slab, bottom pods below it.
    final slab = tester.getRect(find.byKey(const Key('vortex-slab')));
    expect(tester.getBottomLeft(_pod('topLeft')).dy, lessThan(slab.top));
    expect(tester.getTopLeft(_pod('bottomLeft')).dy, greaterThan(slab.bottom));
    expect(
      tester.getCenter(_pod('topLeft')).dx,
      lessThan(tester.getCenter(_pod('topRight')).dx),
    );
  });

  testWidgets('2 players: the same layout with two "Empty seat" pods', (
    tester,
  ) async {
    await _pump(tester, _data(twoPlayers: true));

    expect(find.byType(VortexTabletopPod), findsNWidgets(4));
    expect(find.text('Empty seat'), findsNWidgets(2));
    expect(
      find.descendant(of: _pod('topLeft'), matching: find.text('Empty seat')),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: _pod('bottomRight'),
        matching: find.text('Empty seat'),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(of: _pod('topRight'), matching: find.text('Kira')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: _pod('bottomLeft'), matching: find.text('You')),
      findsOneWidget,
    );
    // Only the two seated colours race.
    expect(
      find.descendant(
        of: find.byKey(const Key('vortex-race')),
        matching: find.textContaining('/4'),
      ),
      findsNWidgets(2),
    );
  });

  testWidgets('board is rendered exactly once, in a square box', (
    tester,
  ) async {
    await _pump(tester, _data(twoPlayers: false));

    expect(find.byKey(const Key('placeholder-board')), findsOneWidget);
    final size = tester.getSize(find.byKey(const Key('vortex-tabletop-board')));
    expect(size.width, size.height);
    expect(size.width, greaterThan(300));
  });

  testWidgets('exactly one DiceZone that rolls, and the pause button', (
    tester,
  ) async {
    var rolls = 0;
    var pauses = 0;
    await _pump(
      tester,
      _data(twoPlayers: false, onRoll: () => rolls++, onPause: () => pauses++),
    );

    expect(find.byType(DiceZone), findsOneWidget);
    expect(tester.widget<DiceZone>(find.byType(DiceZone)).enabled, isTrue);
    await tester.tap(find.byType(DiceZone));
    expect(rolls, 1);

    expect(find.byKey(const Key('game-board-menu-button')), findsOneWidget);
    await tester.tap(find.byKey(const Key('game-board-menu-button')));
    expect(pauses, 1);
  });

  testWidgets('a disabled roll does not fire and drops the tap tag', (
    tester,
  ) async {
    var rolls = 0;
    await _pump(
      tester,
      _data(twoPlayers: false, canRoll: false, onRoll: () => rolls++),
    );

    expect(tester.widget<DiceZone>(find.byType(DiceZone)).enabled, isFalse);
    await tester.tap(find.byType(DiceZone), warnIfMissed: false);
    expect(rolls, 0);
    expect(find.byKey(const Key('vortex-roll-tag')), findsNothing);
  });

  testWidgets('only the active pod shows the countdown, the dock shows the '
      'turn, timer and feed', (tester) async {
    await _pump(tester, _data(twoPlayers: false));

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(
      find.descendant(
        of: _pod('bottomLeft'),
        matching: find.byType(CircularProgressIndicator),
      ),
      findsOneWidget,
    );
    expect(find.byKey(const Key('pod-seconds-chip')), findsOneWidget);
    expect(find.text('10s'), findsNWidgets(2)); // pod chip and dock timer
    expect(find.text('YOUR TURN'), findsOneWidget);
    expect(find.byKey(const Key('vortex-timer-bar')), findsOneWidget);
    expect(
      tester.widget<Text>(find.byKey(const Key('board-feed'))).data,
      'Rolled a 6: move a token or bring one out',
    );
  });

  testWidgets('no deadline: no countdown ring and no timer bar', (
    tester,
  ) async {
    final pods = _pods(twoPlayers: false);
    pods[LudoScreenCorner.bottomLeft] = const LudoSeatPodData(
      corner: LudoScreenCorner.bottomLeft,
      color: LudoColor.red,
      name: 'You',
      avatarId: 'red-face',
      isActive: true,
      isLocal: true,
    );
    await _pump(
      tester,
      LudoBoardChromeData(
        board: const SizedBox.expand(),
        pods: pods,
        boardSkin: LudoBoardSkin.vortexTabletop,
        view: const LudoBoardView(),
        canRoll: true,
        onRoll: () {},
        onPause: () {},
      ),
    );

    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byKey(const Key('vortex-timer-bar')), findsNothing);
    expect(find.byKey(const Key('board-feed')), findsNothing);
    expect(find.text('YOUR TURN'), findsOneWidget);
  });

  testWidgets('last-roll dice appear only for seats that rolled', (
    tester,
  ) async {
    await _pump(tester, _data(twoPlayers: false));

    expect(find.byKey(const Key('pod-last-roll')), findsNWidgets(3));
    expect(find.byKey(const Key('pod-last-roll-empty')), findsOneWidget);
  });

  for (final size in const [Size(360, 640), Size(375, 667), Size(430, 932)]) {
    for (final twoPlayers in [false, true]) {
      testWidgets('no overflow at ${size.width.toInt()}x${size.height.toInt()} '
          '(${twoPlayers ? 2 : 4} players)', (tester) async {
        await _pump(tester, _data(twoPlayers: twoPlayers), size: size);

        expect(tester.takeException(), isNull);
        final slab = tester.getRect(find.byKey(const Key('vortex-slab')));
        expect(slab.left, greaterThanOrEqualTo(0));
        expect(slab.right, lessThanOrEqualTo(size.width));
        final dock = tester.getRect(find.byKey(const Key('vortex-dock')));
        expect(dock.bottom, lessThanOrEqualTo(size.height));
        expect(dock.top, greaterThanOrEqualTo(slab.bottom));
        final bottomPod = tester.getRect(_pod('bottomLeft'));
        expect(bottomPod.bottom, lessThanOrEqualTo(dock.top));
      });
    }
  }
}
