import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/friends_table.dart';
import 'package:ludo/src/net/ludo_wire_json.dart';
import 'package:ludo/src/screens/friends_table_screen.dart';

import 'friends_table_test.dart' show fixture;

Future<void> showTable(WidgetTester tester, TableCall call) async {
  await tester.pumpWidget(
    MaterialApp(
      home: FriendsTableScreen(id: 'table', call: call),
    ),
  );
  await tester.pump();
}

Future<void> press(WidgetTester tester, Finder target) async {
  await tester.scrollUntilVisible(
    target,
    100,
    scrollable: find.byType(Scrollable).first,
  );
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('a saved request can be reopened and cancelled', (tester) async {
    final commands = <String>[];
    final pending = FriendsTable.fromWire({
      'id': 'table',
      'pending': true,
      'key': 'request',
      'suffix': '4WT9',
    });
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () => Navigator.push(
              context,
              MaterialPageRoute<void>(
                builder: (_) => FriendsTableScreen(
                  call: (input) async {
                    final action = input['action'] as String;
                    commands.add(action);
                    return action == 'cancel' ? [] : [pending];
                  },
                ),
              ),
            ),
            child: const Text('Open'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Request sent · …4WT9'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cancel request'));
    await tester.pumpAndSettle();
    expect(find.text('Open'), findsOneWidget);
    expect(commands, ['list', 'read', 'cancel']);
  });
  testWidgets('a table limit displays the server guidance', (tester) async {
    const message = 'You own 10 tables. Delete one before creating another.';
    await tester.pumpWidget(
      MaterialApp(
        home: FriendsTableScreen(
          call: (input) async {
            if (input['action'] == 'list') return [];
            throw const LudoApiException(
              statusCode: 429,
              code: 'ludo_invalid_command',
              message: message,
              diagnosticId: 'test',
            );
          },
        ),
      ),
    );
    await tester.pump();
    await tester.tap(find.text('Create table'));
    await tester.pumpAndSettle();
    expect(find.text(message), findsOneWidget);
  });

  testWidgets('a ready guest can start without the host', (tester) async {
    final commands = <String>[];
    await showTable(tester, (input) async {
      commands.add(input['action'] as String);
      return [fixture(owner: false, ready: false)];
    });
    await press(tester, find.text('Start with 2 players'));
    expect(commands, ['read', 'start']);
    expect(find.byTooltip('Remove Meera'), findsNothing);
    await tester.pumpWidget(const SizedBox());
  });
  testWidgets('a sitting host cannot enter or remove during play', (
    tester,
  ) async {
    var active = false;
    await showTable(
      tester,
      (_) async => [fixture(active: active, ready: false)],
    );
    active = true;
    await tester.pump(const Duration(seconds: 3));
    await tester.pump();
    expect(find.text('Sitting out'), findsOneWidget);
    expect(find.text('Return to game'), findsNothing);
    expect(find.byTooltip('Remove Ravi'), findsNothing);
    await tester.pumpWidget(const SizedBox());
  });
  testWidgets('only confirmed removal sends the chosen key', (tester) async {
    final commands = <Map<String, Object?>>[];
    await showTable(tester, (input) async {
      commands.add(input);
      return [fixture()];
    });
    await press(tester, find.byTooltip('Remove Ravi'));
    expect(find.text('Remove Ravi?'), findsOneWidget);
    await tester.tap(find.text('Keep player'));
    await tester.pumpAndSettle();
    expect(commands.map((c) => c['action']), ['read', 'read']);
    await press(tester, find.byTooltip('Remove Meera'));
    await tester.tap(find.text('Remove'));
    await tester.pumpAndSettle();
    expect(commands.last['action'], 'remove');
    expect(commands.last['key'], 'meera');
    await tester.pumpWidget(const SizedBox());
  });
  testWidgets('approval winning a cancellation opens the approved table', (
    tester,
  ) async {
    final pending = FriendsTable.fromWire({
      'id': 'table',
      'pending': true,
      'key': 'request',
    });
    String? cancelled;
    await showTable(tester, (input) async {
      if (input['action'] == 'cancel') {
        cancelled = input['key'] as String;
        return [fixture(owner: false)];
      }
      return [pending];
    });
    await tester.tap(find.text('Cancel request'));
    await tester.pumpAndSettle();
    expect(cancelled, 'request');
    expect(find.text('Asha’s table'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
  testWidgets(
    'polling pauses under routes and in background, serializes resume',
    (tester) async {
      var calls = 0;
      final blocked = Completer<List<FriendsTable>>();
      await showTable(tester, (_) async {
        calls++;
        if (calls == 3) return blocked.future;
        return [fixture()];
      });
      final nav = tester.state<NavigatorState>(find.byType(Navigator));
      unawaited(
        nav.push(MaterialPageRoute<void>(builder: (_) => const Scaffold())),
      );
      await tester.pumpAndSettle();
      await tester.pump(const Duration(seconds: 9));
      expect(calls, 1);
      nav.pop();
      await tester.pumpAndSettle();
      expect(calls, 2);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      await tester.pump(const Duration(seconds: 9));
      expect(calls, 2);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump();
      expect(calls, 3);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump(const Duration(seconds: 9));
      expect(calls, 3);
      blocked.complete([fixture()]);
      await tester.pump();
      expect(calls, 4);
      await tester.pump(const Duration(seconds: 3));
      expect(calls, 5);
      await tester.pumpWidget(const SizedBox());
    },
  );
}
