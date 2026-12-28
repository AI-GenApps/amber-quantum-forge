/// What a seat pod shows in every board layout: the labelled home count, the
/// "You" chip (only for the one local human), the level badge (only for the
/// local player once the wallet has synced), the seconds chip on the active
/// pod, a 13 sp status line and the "+1" pop.
library;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/screens/board_layouts/board_layout_chrome.dart';
import 'package:ludo/src/screens/board_layouts/board_layout_registry.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/widgets/ludo_turn_countdown.dart';
import 'package:ludo_rules/ludo_rules.dart';

final _now = DateTime(2030, 1, 1, 12);

LudoBoardChromeData _data(
  LudoBoardLayout layout, {
  bool four = true,
  LudoColor active = LudoColor.green,
  bool youSeat = true,
  int? level = 7,
  int secondsLeft = 20,
  bool withDeadline = true,
  bool reducedMotion = true,
  int popSerial = 0,
  LudoPodPopKind? popKind,
  LudoColor popSeat = LudoColor.red,
}) {
  final view = LudoBoardView.forLocalColor(
    LudoColor.red,
    diamond: isDiamond(layout),
  );
  LudoSeatPodData seat(LudoColor color, String name, {int home = 0}) {
    final local = color == LudoColor.red;
    final isActive = color == active;
    return LudoSeatPodData(
      corner: view.screenCornerOf(color),
      color: color,
      name: name,
      avatarId: '${color.name}-face',
      isActive: isActive,
      isLocal: local,
      isYou: local && youSeat,
      level: local && youSeat ? level : null,
      isBot: !local,
      deadline: isActive && withDeadline
          ? _now.add(Duration(seconds: secondsLeft))
          : null,
      now: _now,
      reducedMotion: reducedMotion,
      tokensHome: home,
      popSerial: color == popSeat ? popSerial : 0,
      popKind: color == popSeat ? popKind : null,
    );
  }

  final pods = [
    seat(LudoColor.red, 'Aarav', home: 1),
    if (four)
      seat(LudoColor.green, 'Riya', home: 2)
    else
      LudoSeatPodData.empty(
        corner: view.screenCornerOf(LudoColor.green),
        color: LudoColor.green,
      ),
    seat(LudoColor.yellow, 'Max'),
    if (four)
      seat(LudoColor.blue, 'Zed', home: 3)
    else
      LudoSeatPodData.empty(
        corner: view.screenCornerOf(LudoColor.blue),
        color: LudoColor.blue,
      ),
  ];
  return LudoBoardChromeData(
    board: const ColoredBox(color: Color(0xFFF1F5FF)),
    pods: {for (final p in pods) p.corner: p},
    boardSkin: skinFor(layout),
    view: view,
    canRoll: false,
    onRoll: () {},
    onPause: () {},
    activeColor: active,
  );
}

Future<void> _pump(
  WidgetTester tester,
  LudoBoardLayout layout, [
  LudoBoardChromeData? data,
]) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(body: buildBoardLayout(layout, data ?? _data(layout))),
    ),
  );
  await tester.pump();
}

Finder _text(String data) => find.text(data);

/// The count text inside a pod's home count (the Vortex dock has its own).
Finder _homeText(String data) => find.descendant(
  of: find.byKey(const Key('pod-home-count')),
  matching: find.text(data),
);

void main() {
  for (final layout in LudoBoardLayout.values) {
    group(layout.displayName, () {
      testWidgets('home count is labelled "n/4" beside a home icon, no dots', (
        tester,
      ) async {
        await _pump(tester, layout);
        expect(find.byKey(const Key('pod-home-count')), findsNWidgets(4));
        expect(_homeText('1/4'), findsOneWidget);
        expect(_homeText('2/4'), findsOneWidget);
        expect(_homeText('3/4'), findsOneWidget);
        expect(_homeText('0/4'), findsOneWidget);
        expect(find.byIcon(Icons.home_rounded), findsNWidgets(4));
        for (final legacy in const [
          'pod-home-dots',
          'pod-home-pips',
          'astral-home-dots',
        ]) {
          expect(find.byKey(Key(legacy)), findsNothing);
        }
      });

      testWidgets('exactly one local human: one "You" chip, on their pod', (
        tester,
      ) async {
        await _pump(tester, layout);
        expect(find.byKey(const Key('pod-you-chip')), findsOneWidget);
        expect(_text('You'), findsOneWidget);
      });

      testWidgets('Pass N Play (several local seats): no "You" chip and no '
          'level badge', (tester) async {
        await _pump(tester, layout, _data(layout, youSeat: false, level: 9));
        expect(find.byKey(const Key('pod-you-chip')), findsNothing);
        expect(find.byKey(const Key('pod-level-badge')), findsNothing);
      });

      testWidgets('the level badge shows only the local player\'s own level', (
        tester,
      ) async {
        await _pump(tester, layout);
        expect(find.byKey(const Key('pod-level-badge')), findsOneWidget);
        expect(
          find.descendant(
            of: find.byKey(const Key('pod-level-badge')),
            matching: _text('7'),
          ),
          findsOneWidget,
        );
      });

      testWidgets('no level badge before the wallet has synced', (
        tester,
      ) async {
        await _pump(tester, layout, _data(layout, level: null));
        expect(find.byKey(const Key('pod-level-badge')), findsNothing);
      });

      testWidgets('the active pod shows a seconds chip; a seat with no '
          'deadline shows none', (tester) async {
        await _pump(tester, layout);
        expect(find.byType(LudoSecondsChip), findsWidgets);
        expect(_text('20s'), findsWidgets);

        await _pump(tester, layout, _data(layout, withDeadline: false));
        expect(find.byType(LudoSecondsChip), findsNothing);
        expect(find.byType(CircularProgressIndicator), findsNothing);
        expect(find.textContaining(RegExp(r'^\d+s$')), findsNothing);
      });

      testWidgets('the seconds chip is gold, amber from 10 s, red from 5 s', (
        tester,
      ) async {
        Color chipFill() {
          final chip = find.byType(LudoSecondsChip).first;
          final box = tester.widget<Container>(
            find.descendant(of: chip, matching: find.byType(Container)).first,
          );
          return (box.decoration! as BoxDecoration).color!;
        }

        await _pump(tester, layout, _data(layout, secondsLeft: 20));
        expect(chipFill(), ludoCountdownGold);
        await _pump(tester, layout, _data(layout, secondsLeft: 8));
        expect(chipFill(), ludoCountdownAmber);
        await _pump(tester, layout, _data(layout, secondsLeft: 4));
        expect(chipFill(), const Color(0xFFD92D3A));
      });

      testWidgets('status text is 13 sp with a readable colour', (
        tester,
      ) async {
        await _pump(tester, layout);
        for (final word in const ['Computer', 'Thinking', 'Waiting']) {
          final matches = find.text(word);
          if (matches.evaluate().isEmpty) continue;
          for (final text in tester.widgetList<Text>(matches)) {
            expect(text.style!.fontSize, 13, reason: word);
            final color = text.style!.color!;
            // Light enough to read on the navy plates (not the old grey).
            expect(color.computeLuminance(), greaterThan(0.45), reason: word);
          }
        }
        expect(_text('Thinking'), findsOneWidget);
      });

      testWidgets('long names ellipsize in every pod', (tester) async {
        final data = _data(layout);
        final pods = {
          for (final e in data.pods.entries)
            e.key: e.value.isEmpty
                ? e.value
                : LudoSeatPodData(
                    corner: e.value.corner,
                    color: e.value.color,
                    name: 'Bartholomew the Magnificent of Konstantinopolis',
                    avatarId: e.value.avatarId,
                    isActive: e.value.isActive,
                    isLocal: e.value.isLocal,
                    isYou: e.value.isYou,
                    level: e.value.level,
                    deadline: e.value.deadline,
                    now: _now,
                    reducedMotion: true,
                  ),
        };
        await _pump(
          tester,
          layout,
          LudoBoardChromeData(
            board: data.board,
            pods: pods,
            boardSkin: data.boardSkin,
            view: data.view,
            canRoll: false,
            onRoll: () {},
            onPause: () {},
          ),
        );
        expect(tester.takeException(), isNull);
        final names = tester.widgetList<Text>(
          find.text('Bartholomew the Magnificent of Konstantinopolis'),
        );
        expect(names, isNotEmpty);
        for (final name in names) {
          expect(name.overflow, TextOverflow.ellipsis);
          expect(name.maxLines, 1);
        }
      });

      testWidgets('2 players: the empty seats stay tidy placeholders', (
        tester,
      ) async {
        await _pump(tester, layout, _data(layout, four: false));
        expect(_text('Empty seat'), findsNWidgets(2));
        expect(find.byKey(const Key('pod-home-count')), findsNWidgets(2));
        expect(find.byKey(const Key('pod-you-chip')), findsOneWidget);
        expect(tester.takeException(), isNull);
      });

      group('the "+1" pop', () {
        testWidgets('plays when a token gets home, then goes away', (
          tester,
        ) async {
          await _pump(
            tester,
            layout,
            _data(layout, reducedMotion: false, popSerial: 0),
          );
          expect(find.byKey(const Key('pod-pop-home')), findsNothing);

          await _pump(
            tester,
            layout,
            _data(
              layout,
              reducedMotion: false,
              popSerial: 1,
              popKind: LudoPodPopKind.home,
            ),
          );
          await tester.pump(const Duration(milliseconds: 200));
          expect(find.byKey(const Key('pod-pop-home')), findsOneWidget);
          expect(_text('+1'), findsOneWidget);

          await tester.pump(const Duration(seconds: 2));
          expect(find.byKey(const Key('pod-pop-home')), findsNothing);
        });

        testWidgets('shows "Capture" for a capture', (tester) async {
          await _pump(tester, layout, _data(layout, reducedMotion: false));
          await _pump(
            tester,
            layout,
            _data(
              layout,
              reducedMotion: false,
              popSerial: 1,
              popKind: LudoPodPopKind.capture,
            ),
          );
          await tester.pump(const Duration(milliseconds: 200));
          expect(find.byKey(const Key('pod-pop-capture')), findsOneWidget);
          await tester.pump(const Duration(seconds: 2));
        });

        testWidgets('is skipped under reduced motion', (tester) async {
          await _pump(tester, layout, _data(layout));
          await _pump(
            tester,
            layout,
            _data(layout, popSerial: 1, popKind: LudoPodPopKind.home),
          );
          await tester.pump(const Duration(milliseconds: 200));
          expect(find.byKey(const Key('pod-pop-home')), findsNothing);
        });

        testWidgets('a pod mounting with an old count stays quiet', (
          tester,
        ) async {
          await _pump(
            tester,
            layout,
            _data(
              layout,
              reducedMotion: false,
              popSerial: 3,
              popKind: LudoPodPopKind.home,
            ),
          );
          await tester.pump(const Duration(milliseconds: 200));
          expect(find.byKey(const Key('pod-pop-home')), findsNothing);
        });
      });
    });
  }
}
