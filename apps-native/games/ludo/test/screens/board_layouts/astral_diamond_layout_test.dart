import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/screens/board_layouts/astral_diamond_compass.dart';
import 'package:ludo/src/screens/board_layouts/astral_diamond_layout.dart';
import 'package:ludo/src/screens/board_layouts/board_layout_chrome.dart';
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo_rules/ludo_rules.dart';

/// The local seat (red) sits at the bottom apex.
final _view = LudoBoardView.forLocalColor(LudoColor.red, diamond: true);

LudoBoardChromeData _data({
  required bool four,
  LudoBoardView? view,
  bool withDeadline = true,
  VoidCallback? onRoll,
  VoidCallback? onPause,
  bool canRoll = true,
  LudoColor active = LudoColor.red,
}) {
  final v = view ?? _view;
  LudoSeatPodData seat(
    LudoColor color,
    String name, {
    bool local = false,
    int home = 0,
    int? roll,
  }) => LudoSeatPodData(
    corner: v.screenCornerOf(color),
    color: color,
    name: name,
    avatarId: '${color.name}-face',
    isActive: color == active,
    isLocal: local,
    deadline: color == active && withDeadline
        ? DateTime(2030, 1, 1, 0, 0, 20)
        : null,
    now: DateTime(2030),
    tokensHome: home,
    lastRoll: roll,
  );
  LudoSeatPodData empty(LudoColor color) =>
      LudoSeatPodData.empty(corner: v.screenCornerOf(color), color: color);
  final pods = [
    seat(LudoColor.red, 'Ravi', local: true, home: 1, roll: 6),
    four ? seat(LudoColor.green, 'Vega', roll: 3) : empty(LudoColor.green),
    seat(LudoColor.yellow, 'Kira', home: 2),
    four ? seat(LudoColor.blue, 'Orion') : empty(LudoColor.blue),
  ];
  return LudoBoardChromeData(
    board: const ColoredBox(key: Key('test-board'), color: Color(0xFFF1F5FF)),
    pods: {for (final p in pods) p.corner: p},
    boardSkin: LudoBoardSkin.astralDiamond,
    view: v,
    canRoll: canRoll,
    currentRoll: 6,
    onRoll: onRoll ?? () {},
    onPause: onPause ?? () {},
    feedMessage: 'Rolled a 6: move a token or bring one out',
    activeColor: active,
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
    MaterialApp(home: Scaffold(body: buildAstralDiamondLayout(data))),
  );
  await tester.pump();
}

Finder _pod(String point) => find.byKey(ValueKey('astral-pod-$point'));

void main() {
  const points = ['north', 'east', 'south', 'west'];

  group('compass mapping', () {
    test('the local seat is at the south apex for every colour', () {
      for (final color in LudoColor.values) {
        final view = LudoBoardView.forLocalColor(color, diamond: true);
        expect(astralPointOfColor(view, color), AstralPoint.south);
      }
    });

    test('yard geometry agrees with the view\'s screen corners', () {
      for (var turns = 0; turns < 4; turns++) {
        final view = LudoBoardView(quarterTurns: turns, diamond: true);
        for (final color in LudoColor.values) {
          expect(
            astralPointOfColor(view, color),
            astralPointOfCorner(view.screenCornerOf(color)),
            reason: '$color at $turns quarter turns',
          );
        }
      }
    });

    test('red-bottom view puts yellow north, green west, blue east', () {
      expect(astralPointOfColor(_view, LudoColor.yellow), AstralPoint.north);
      expect(astralPointOfColor(_view, LudoColor.green), AstralPoint.west);
      expect(astralPointOfColor(_view, LudoColor.blue), AstralPoint.east);
    });

    test('a non-diamond view has no apex', () {
      expect(astralPointOfColor(const LudoBoardView(), LudoColor.red), isNull);
    });
  });

  group('4 players', () {
    testWidgets('four pods, one board, one dice zone, pause button', (
      tester,
    ) async {
      await _pump(tester, _data(four: true));

      for (final point in points) {
        expect(_pod(point), findsOneWidget);
      }
      expect(find.text('Empty seat'), findsNothing);
      expect(find.byKey(const Key('test-board')), findsOneWidget);
      expect(find.byType(DiceZone), findsOneWidget);
      expect(find.byKey(const Key('game-board-menu-button')), findsOneWidget);
      // Yellow north, green west, blue east, red (local) south.
      expect(
        find.descendant(of: _pod('north'), matching: find.text('Kira')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: _pod('west'), matching: find.text('Vega')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: _pod('east'), matching: find.text('Orion')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: _pod('south'), matching: find.text('Ravi')),
        findsOneWidget,
      );
    });

    testWidgets('the pods sit around a square board: local pod at the bottom '
        'beside the dice', (tester) async {
      await _pump(tester, _data(four: true));

      final board = tester.getRect(
        find.byKey(const Key('astral-diamond-board')),
      );
      expect(board.width, board.height);
      final north = tester.getRect(_pod('north'));
      final south = tester.getRect(_pod('south'));
      final west = tester.getRect(_pod('west'));
      final east = tester.getRect(_pod('east'));
      final dice = tester.getRect(find.byType(DiceZone));

      expect(north.bottom, lessThanOrEqualTo(board.top + 12));
      expect(south.top, greaterThan(board.bottom));
      expect(south.center.dy, greaterThan(board.center.dy));
      expect(south.center.dy, greaterThan(north.center.dy));
      // West and east flank the board's upper corners, left and right.
      expect(west.center.dx, lessThan(board.center.dx));
      expect(east.center.dx, greaterThan(board.center.dx));
      expect(west.center.dy, lessThan(board.center.dy));
      // The dice reactor sits beside the local pod, on its right.
      expect(dice.left, greaterThanOrEqualTo(south.right));
      expect(dice.center.dy, greaterThan(south.top));
      expect(dice.center.dy, lessThan(south.bottom));
      // Nothing off screen.
      for (final r in [north, south, west, east, dice]) {
        expect(r.left, greaterThanOrEqualTo(0));
        expect(r.right, lessThanOrEqualTo(390));
        expect(r.bottom, lessThanOrEqualTo(844));
      }
    });

    testWidgets('only the active seat shows a countdown ring', (tester) async {
      await _pump(tester, _data(four: true));

      expect(find.byKey(const Key('astral-countdown-ring')), findsOneWidget);
      expect(
        find.descendant(
          of: _pod('south'),
          matching: find.byKey(const Key('astral-countdown-ring')),
        ),
        findsOneWidget,
      );
      expect(find.byKey(const Key('astral-seconds-pill')), findsOneWidget);
      expect(find.text('20s'), findsOneWidget);
      expect(find.byKey(const Key('astral-callout-timer')), findsOneWidget);
      expect(find.text('YOUR TURN'), findsOneWidget);
    });

    testWidgets('the "Rolled a X" callout takes the active seat\'s colour, '
        'not a fixed yellow', (tester) async {
      Color calloutBorder() {
        final box = tester.widget<Container>(
          find.byKey(const Key('board-feed')),
        );
        final decoration = box.decoration! as BoxDecoration;
        return (decoration.border! as Border).top.color;
      }

      final seen = <Color>{};
      for (final color in LudoColor.values) {
        await _pump(tester, _data(four: true, active: color));
        final expected = LudoBoardSkin.astralDiamond.seat(color).lightShade();
        expect(calloutBorder(), expected, reason: color.name);
        seen.add(calloutBorder());
      }
      expect(seen.length, 4, reason: 'one shade per seat colour');
    });

    testWidgets('no ring when the turn has no deadline', (tester) async {
      await _pump(tester, _data(four: true, withDeadline: false));

      expect(find.byKey(const Key('astral-countdown-ring')), findsNothing);
      expect(find.byKey(const Key('astral-seconds-pill')), findsNothing);
    });

    testWidgets('the roll reactor rolls, pause pauses, feed is shown', (
      tester,
    ) async {
      var rolls = 0;
      var pauses = 0;
      await _pump(
        tester,
        _data(four: true, onRoll: () => rolls++, onPause: () => pauses++),
      );

      await tester.tap(find.byType(DiceZone));
      await tester.tap(find.byKey(const Key('game-board-menu-button')));
      expect(rolls, 1);
      expect(pauses, 1);
      expect(
        find.text('Rolled a 6: move a token or bring one out'),
        findsOneWidget,
      );
      expect(find.text('TAP TO ROLL'), findsOneWidget);
    });

    testWidgets('a disabled roll shows the dice disabled', (tester) async {
      await _pump(tester, _data(four: true, canRoll: false));

      expect(tester.widget<DiceZone>(find.byType(DiceZone)).enabled, isFalse);
      expect(find.text('TAP TO ROLL'), findsNothing);
    });

    testWidgets('pods follow the view, not the seat order: yellow local', (
      tester,
    ) async {
      final view = LudoBoardView.forLocalColor(LudoColor.yellow, diamond: true);
      await _pump(tester, _data(four: true, view: view));

      // Yellow is now at the bottom; red (the data's "local") moves away.
      expect(
        find.descendant(of: _pod('south'), matching: find.text('Kira')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: _pod('north'), matching: find.text('Ravi')),
        findsOneWidget,
      );
    });
  });

  group('2 players', () {
    testWidgets('same layout, two dashed "Empty seat" pods', (tester) async {
      await _pump(tester, _data(four: false));

      for (final point in points) {
        expect(_pod(point), findsOneWidget);
      }
      expect(find.text('Empty seat'), findsNWidgets(2));
      expect(
        find.descendant(of: _pod('west'), matching: find.text('Empty seat')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: _pod('east'), matching: find.text('Empty seat')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: _pod('north'), matching: find.text('Kira')),
        findsOneWidget,
      );
      expect(
        find.descendant(of: _pod('south'), matching: find.text('Ravi')),
        findsOneWidget,
      );
      expect(find.byType(DiceZone), findsOneWidget);
      expect(find.byKey(const Key('game-board-menu-button')), findsOneWidget);
      expect(find.byKey(const Key('astral-countdown-ring')), findsOneWidget);
    });

    testWidgets('pods stay where they are as in the 4-player layout', (
      tester,
    ) async {
      await _pump(tester, _data(four: true));
      final four = {for (final p in points) p: tester.getRect(_pod(p))};
      await _pump(tester, _data(four: false));
      for (final p in points) {
        expect(tester.getRect(_pod(p)), four[p], reason: p);
      }
    });
  });

  group('no overflow', () {
    for (final size in const [
      Size(360, 640),
      Size(375, 667),
      Size(390, 844),
      Size(430, 932),
    ]) {
      for (final four in [true, false]) {
        testWidgets('${size.width.toInt()}x${size.height.toInt()} '
            '${four ? 4 : 2}p', (tester) async {
          await _pump(tester, _data(four: four), size: size);

          expect(tester.takeException(), isNull);
          final board = tester.getRect(
            find.byKey(const Key('astral-diamond-board')),
          );
          expect(board.width, board.height);
          expect(board.right, lessThanOrEqualTo(size.width + 0.01));
          for (final finder in [
            find.byType(DiceZone),
            find.byKey(const Key('game-board-menu-button')),
            _pod('south'),
            _pod('north'),
          ]) {
            final r = tester.getRect(finder);
            expect(r.bottom, lessThanOrEqualTo(size.height + 0.01));
            expect(r.right, lessThanOrEqualTo(size.width + 0.01));
            expect(r.left, greaterThanOrEqualTo(0));
          }
        });
      }
    }
  });
}
