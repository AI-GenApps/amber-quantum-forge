import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/screens/board_layouts/board_layout_chrome.dart';
import 'package:ludo/src/screens/board_layouts/orbit_arena_layout.dart';
import 'package:ludo/src/screens/board_layouts/orbit_arena_pod.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo_rules/ludo_rules.dart';

final _now = DateTime(2026, 1, 1);

LudoSeatPodData _seat(
  LudoScreenCorner corner,
  LudoColor color,
  String name, {
  bool active = false,
  int? roll,
  int home = 0,
}) => LudoSeatPodData(
  corner: corner,
  color: color,
  name: name,
  avatarId: 'red-face',
  isActive: active,
  isLocal: active,
  deadline: active ? _now.add(const Duration(seconds: 18)) : null,
  now: _now,
  lastRoll: roll,
  tokensHome: home,
);

LudoBoardChromeData _data({
  required bool twoPlayers,
  bool canRoll = true,
  String? feed = 'Your lucky six.',
  VoidCallback? onRoll,
  VoidCallback? onPause,
}) {
  const tl = LudoScreenCorner.topLeft;
  const tr = LudoScreenCorner.topRight;
  const bl = LudoScreenCorner.bottomLeft;
  const br = LudoScreenCorner.bottomRight;
  return LudoBoardChromeData(
    board: const ColoredBox(key: Key('placeholder-board'), color: Colors.teal),
    boardSkin: LudoBoardSkin.orbitArena,
    view: const LudoBoardView(),
    canRoll: canRoll,
    currentRoll: 6,
    feedMessage: feed,
    onRoll: onRoll ?? () {},
    onPause: onPause ?? () {},
    activeColor: LudoColor.red,
    pods: {
      tl: _seat(tl, LudoColor.red, 'You', active: true, roll: 6, home: 1),
      tr: twoPlayers
          ? const LudoSeatPodData.empty(corner: tr, color: LudoColor.green)
          : _seat(tr, LudoColor.green, 'Nova', roll: 3),
      bl: twoPlayers
          ? const LudoSeatPodData.empty(corner: bl, color: LudoColor.blue)
          : _seat(bl, LudoColor.blue, 'Kai', roll: 5),
      br: _seat(br, LudoColor.yellow, 'Mira', roll: 4, home: 1),
    },
  );
}

Future<void> _pump(
  WidgetTester tester,
  LudoBoardChromeData data, {
  Size size = const Size(390, 844),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(home: Scaffold(body: buildOrbitArenaLayout(data))),
  );
  await tester.pump();
}

Finder _pod(String corner) => find.byKey(ValueKey('seat-pod-$corner'));

void main() {
  testWidgets('4 players: four pods in their corners, board placed once', (
    tester,
  ) async {
    await _pump(tester, _data(twoPlayers: false));

    expect(find.byType(OrbitSeatPod), findsNWidgets(4));
    expect(find.text('Empty seat'), findsNothing);
    expect(find.byKey(const Key('placeholder-board')), findsOneWidget);
    expect(find.text('FULL TABLE · 4 PLAYERS'), findsOneWidget);

    final board = tester.getRect(find.byKey(const Key('orbit-arena-board')));
    expect(board.width, board.height);
    final tl = tester.getRect(_pod('topLeft'));
    final tr = tester.getRect(_pod('topRight'));
    final bl = tester.getRect(_pod('bottomLeft'));
    final br = tester.getRect(_pod('bottomRight'));
    expect(tl.bottom, lessThanOrEqualTo(board.top));
    expect(tr.bottom, lessThanOrEqualTo(board.top));
    expect(bl.top, greaterThanOrEqualTo(board.bottom));
    expect(br.top, greaterThanOrEqualTo(board.bottom));
    expect(tl.right, lessThan(tr.left));
    expect(bl.right, lessThan(br.left));
    expect(tl.left, closeTo(board.left, 0.5));
    expect(tr.right, closeTo(board.right, 0.5));
    for (final (corner, name) in [
      ('topLeft', 'You'),
      ('topRight', 'Nova'),
      ('bottomLeft', 'Kai'),
      ('bottomRight', 'Mira'),
    ]) {
      expect(
        find.descendant(of: _pod(corner), matching: find.text(name)),
        findsOneWidget,
      );
    }
  });

  testWidgets('2 players: same corners, two dashed "Empty seat" pods', (
    tester,
  ) async {
    await _pump(tester, _data(twoPlayers: true));

    expect(find.byType(OrbitSeatPod), findsNWidgets(4));
    expect(find.text('Empty seat'), findsNWidgets(2));
    expect(find.text('2 PLAYERS'), findsOneWidget);
    expect(
      find.descendant(of: _pod('topRight'), matching: find.text('Empty seat')),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: _pod('bottomLeft'),
        matching: find.text('Empty seat'),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(of: _pod('topLeft'), matching: find.text('You')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: _pod('bottomRight'), matching: find.text('Mira')),
      findsOneWidget,
    );
  });

  testWidgets('exactly one DiceZone that rolls; pause button calls onPause', (
    tester,
  ) async {
    var rolls = 0;
    var pauses = 0;
    await _pump(
      tester,
      _data(twoPlayers: false, onRoll: () => rolls++, onPause: () => pauses++),
    );

    expect(find.byType(DiceZone), findsOneWidget);
    await tester.tap(find.byType(DiceZone));
    expect(rolls, 1);

    expect(find.byKey(const Key('game-board-menu-button')), findsOneWidget);
    await tester.tap(find.byKey(const Key('game-board-menu-button')));
    expect(pauses, 1);
  });

  testWidgets('a disabled roll control does not roll', (tester) async {
    var rolls = 0;
    await _pump(
      tester,
      _data(twoPlayers: false, canRoll: false, onRoll: () => rolls++),
    );
    await tester.tap(find.byType(DiceZone), warnIfMissed: false);
    expect(rolls, 0);
  });

  testWidgets('only the active pod shows a countdown and timer bar', (
    tester,
  ) async {
    await _pump(tester, _data(twoPlayers: false));

    expect(find.byKey(const Key('orbit-pod-countdown')), findsOneWidget);
    expect(find.byKey(const Key('orbit-pod-timer')), findsOneWidget);
    expect(
      find.descendant(
        of: _pod('topLeft'),
        matching: find.byKey(const Key('orbit-pod-countdown')),
      ),
      findsOneWidget,
    );
    expect(find.text('18s'), findsOneWidget);
    expect(find.text('YOUR TURN'), findsOneWidget);
    expect(find.text('1/4 home'), findsNWidgets(2));
  });

  testWidgets('the dock shows the feed message, with fallbacks', (
    tester,
  ) async {
    await _pump(tester, _data(twoPlayers: false));
    expect(find.text('Your lucky six.'), findsOneWidget);
    expect(find.byKey(const Key('board-feed')), findsOneWidget);

    await _pump(tester, _data(twoPlayers: false, feed: null));
    await tester.pumpAndSettle();
    expect(find.text('Your roll.'), findsOneWidget);
    expect(find.byKey(const Key('board-feed')), findsNothing);
  });

  for (final size in const [Size(360, 640), Size(430, 932), Size(375, 667)]) {
    for (final two in [false, true]) {
      testWidgets('no overflow at ${size.width.toInt()}x${size.height.toInt()} '
          '(${two ? 2 : 4} players)', (tester) async {
        await _pump(tester, _data(twoPlayers: two), size: size);
        expect(tester.takeException(), isNull);
        final board = tester.getRect(
          find.byKey(const Key('orbit-arena-board')),
        );
        final dock = tester.getRect(find.byKey(const Key('orbit-arena-dock')));
        expect(board.left, greaterThanOrEqualTo(0));
        expect(board.right, lessThanOrEqualTo(size.width));
        expect(dock.bottom, lessThanOrEqualTo(size.height));
        expect(dock.top, greaterThanOrEqualTo(board.bottom));
        expect(find.byType(DiceZone), findsOneWidget);
      });
    }
  }
}
