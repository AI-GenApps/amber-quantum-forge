import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/friends_table.dart';
import 'package:qr_flutter/qr_flutter.dart';

import 'friends_table_actions_test.dart' show showTable, press;
import 'friends_table_test.dart' show fixture;

void sleepAndReturn(WidgetTester tester) {
  for (final state in [
    AppLifecycleState.inactive,
    AppLifecycleState.hidden,
    AppLifecycleState.paused,
    AppLifecycleState.hidden,
    AppLifecycleState.inactive,
    AppLifecycleState.resumed,
  ]) {
    tester.binding.handleAppLifecycleStateChanged(state);
  }
}

void expectInvite(bool visible) {
  final count = visible ? findsOneWidget : findsNothing;
  expect(find.byType(QrImageView), count);
  for (final label in ['BK7M4WT9', 'Copy', 'Share link']) {
    expect(find.text(label), count);
  }
}

FriendsTable expired() => FriendsTable.fromWire({
  'id': 'table',
  'owner': true,
  'members': [
    {'name': 'Host', 'me': true, 'ready': true, 'wins': 0},
  ],
});

void main() {
  for (final scenario in ['expired offline', 'expired online', 'short sleep']) {
    testWidgets('invite revalidated after $scenario with no timer advance', (
      tester,
    ) async {
      final result = Completer<List<FriendsTable>>();
      var calls = 0;
      await showTable(tester, (_) async {
        calls++;
        if (calls == 1) return [fixture()];
        if (calls == 2) return result.future;
        return [expired()];
      });
      expectInvite(true);
      sleepAndReturn(tester);
      await tester.pump();
      expectInvite(false);
      expect(find.text('Checking invite'), findsOneWidget);
      final valid = scenario == 'short sleep';
      if (scenario == 'expired offline') {
        result.completeError(TimeoutException('offline'));
        await tester.pumpAndSettle();
        expectInvite(false);
        expect(find.text('New invite'), findsNothing);
        await press(tester, find.text('Retry'));
        expect(calls, 3);
      } else {
        result.complete([valid ? fixture() : expired()]);
        await tester.pumpAndSettle();
        expect(calls, 2);
      }
      expectInvite(valid);
      expect(find.text('New invite'), valid ? findsNothing : findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    });
  }

  testWidgets('a pre-sleep poll cannot restore a stale invite', (tester) async {
    final old = Completer<List<FriendsTable>>();
    final fresh = Completer<List<FriendsTable>>();
    var calls = 0;
    await showTable(tester, (_) async {
      calls++;
      if (calls == 1) return [fixture()];
      return calls == 2 ? old.future : fresh.future;
    });
    await tester.pump(const Duration(seconds: 3));
    sleepAndReturn(tester);
    old.complete([fixture()]);
    await tester.pump();
    expect(calls, 3);
    expectInvite(false);
    fresh.complete([expired()]);
    await tester.pumpAndSettle();
    expectInvite(false);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('native share receives the actual button bounds', (tester) async {
    const channel = MethodChannel('dev.fluttercommunity.plus/share');
    final messenger = tester.binding.defaultBinaryMessenger;
    MethodCall? sent;
    messenger.setMockMethodCallHandler(channel, (call) async {
      sent = call;
      return 'done';
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    await showTable(tester, (_) async => [fixture()]);
    final button = find.widgetWithText(TextButton, 'Share link');
    await tester.ensureVisible(button);
    await tester.pumpAndSettle();
    final rect = tester.getRect(button);
    expect(rect.isEmpty, isFalse);
    await tester.tap(button);
    await tester.pumpAndSettle();
    expect(sent?.method, 'share');
    expect(sent?.arguments, containsPair('originX', rect.left));
    expect(sent?.arguments, containsPair('originY', rect.top));
    expect(sent?.arguments, containsPair('originWidth', rect.width));
    expect(sent?.arguments, containsPair('originHeight', rect.height));
    await tester.pumpWidget(const SizedBox());
  });
}
