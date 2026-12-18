import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/theme/ludo_theme.dart';
import 'package:ludo/src/widgets/ludo_wallet_hud.dart';

import '../state/ludo_store_test_support.dart';

Future<void> _pump(WidgetTester tester, Widget hud) => tester.pumpWidget(
  MaterialApp(
    theme: buildLudoTheme(),
    home: Scaffold(body: Center(child: hud)),
  ),
);

void main() {
  testWidgets('balances use a thousands separator', (tester) async {
    final wallet = StoreHarness.create().wallet
      ..applyWalletSnapshot(coins: 16450, diamonds: 1234567);
    await _pump(tester, LudoWalletHud(wallet: wallet));

    expect(find.text('16,450'), findsOneWidget);
    expect(find.text('1,234,567'), findsOneWidget);
  });

  testWidgets('small balances stay plain and update live', (tester) async {
    final wallet = StoreHarness.create().wallet
      ..applyWalletSnapshot(coins: 999, diamonds: 0);
    await _pump(tester, LudoWalletHud(wallet: wallet));
    expect(find.text('999'), findsOneWidget);
    expect(find.text('0'), findsOneWidget);

    wallet.applyWalletSnapshot(coins: 1000, diamonds: 0);
    await tester.pump();
    expect(find.text('1,000'), findsOneWidget);
  });

  testWidgets('the level badge shows by default and can be left out', (
    tester,
  ) async {
    final wallet = StoreHarness.create().wallet;
    await _pump(tester, LudoWalletHud(wallet: wallet));
    expect(find.byType(LudoLevelBadge), findsOneWidget);

    await _pump(tester, LudoWalletHud(wallet: wallet, showLevel: false));
    expect(find.byType(LudoLevelBadge), findsNothing);
    expect(find.byType(LudoCurrencyChip), findsNWidgets(2));
  });

  testWidgets('the chips are announced with their currency', (tester) async {
    final handle = tester.ensureSemantics();
    final wallet = StoreHarness.create().wallet
      ..applyWalletSnapshot(coins: 16450, diamonds: 340);
    await _pump(tester, LudoWalletHud(wallet: wallet));

    expect(find.bySemanticsLabel('16,450 coins'), findsOneWidget);
    expect(find.bySemanticsLabel('340 diamonds'), findsOneWidget);
    handle.dispose();
  });
}
