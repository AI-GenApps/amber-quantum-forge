import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/friends_table.dart';
import 'package:ludo/src/screens/friends_table_screen.dart';

FriendsTable fixture({
  bool owner = true,
  bool requests = false,
  bool active = false,
  bool ready = true,
}) => FriendsTable.fromWire({
  'id': 'table',
  'owner': owner,
  'code': 'BK7M4WT9',
  'inviteMs': 86400000,
  'games': 6,
  'round': 7,
  'revision': 12,
  if (active) 'matchId': 'game',
  'members': [
    {'name': 'Asha', 'me': owner, 'ready': ready, 'wins': 3},
    {
      if (owner) 'key': 'ravi',
      'name': 'Ravi',
      'me': !owner,
      'ready': true,
      'wins': 2,
    },
    {
      if (owner) 'key': 'meera',
      'name': 'Meera',
      'me': false,
      'ready': true,
      'wins': 1,
    },
  ],
  'requests': [
    if (requests) {'name': 'Kabir', 'key': 'key'},
  ],
});

void main() {
  for (final size in [
    const Size(320, 568),
    const Size(390, 844),
    const Size(844, 390),
  ]) {
    for (final scale in [1.0, 2.0]) {
      testWidgets('choose, reopen, approve and delete at $size x$scale', (
        tester,
      ) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = size;
        addTearDown(tester.view.reset);
        final calls = <String>[];
        await tester.pumpWidget(
          MaterialApp(
            home: MediaQuery(
              data: MediaQueryData(
                size: size,
                textScaler: TextScaler.linear(scale),
              ),
              child: FriendsTableScreen(
                call: (command) async {
                  calls.add(command['action'] as String);
                  return [fixture(requests: command['action'] == 'read')];
                },
              ),
            ),
          ),
        );
        await tester.pump();
        Future<void> tap(String label) async {
          final target = find.text(label);
          await tester.scrollUntilVisible(
            target,
            120,
            scrollable: find.byType(Scrollable).first,
          );
          await tester.ensureVisible(target);
          await tester.pumpAndSettle();
          await tester.tap(target);
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 350));
          expect(tester.takeException(), isNull);
        }

        expect(find.text('6 games'), findsOneWidget);
        await tap('Ravi, Meera');
        expect(find.text('Not now'), findsOneWidget);
        await tap('Let in');
        await tap('Delete table');
        expect(find.text('Delete table?'), findsOneWidget);
        expect(find.text('Keep table'), findsOneWidget);
        expect(calls, ['list', 'read', 'approve']);
        await tester.pumpWidget(const SizedBox());
      });
    }
  }
  testWidgets('saved tables show requests and active games before create', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: FriendsTableScreen(
          call: (_) async => [
            fixture(requests: true),
            fixture(owner: false, active: true),
          ],
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Asha, Meera'), findsOneWidget);
    expect(find.text('Kabir wants to join'), findsOneWidget);
    expect(
      tester.getTopLeft(find.text('Game in progress')).dy,
      lessThan(tester.getTopLeft(find.text('Create table')).dy),
    );
  });
  for (final owner in [true, false]) {
    testWidgets('safe confirmation keeps membership for owner=$owner', (
      tester,
    ) async {
      final calls = <String>[];
      await tester.pumpWidget(
        MaterialApp(
          home: FriendsTableScreen(
            id: 'table',
            call: (command) async {
              calls.add(command['action'] as String);
              return [fixture(owner: owner)];
            },
          ),
        ),
      );
      await tester.pump();
      final target = find.text(owner ? 'Delete table' : 'Leave table');
      await tester.scrollUntilVisible(
        target,
        120,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pumpAndSettle();
      await tester.tap(target);
      await tester.pumpAndSettle();
      await tester.tap(find.text(owner ? 'Keep table' : 'Stay'));
      await tester.pumpAndSettle();
      expect(calls, ['read', 'read']);
      await tester.pumpWidget(const SizedBox());
    });
  }
  testWidgets('eight character link requests only and waits for approval', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: FriendsTableScreen(
          code: 'BK7M4WT9',
          call: (command) async {
            expect(command['code'], 'BK7M4WT9');
            expect(command['action'], 'request');
            return [
              FriendsTable.fromWire({'id': 'id', 'pending': true}),
            ];
          },
        ),
      ),
    );
    await tester.tap(find.text('Join'));
    await tester.pump();
    expect(find.text('Request sent'), findsOneWidget);
    expect(find.textContaining('24 hours'), findsOneWidget);
    expect(find.text('Copy'), findsNothing);
    await tester.pumpWidget(const SizedBox());
  });
}
