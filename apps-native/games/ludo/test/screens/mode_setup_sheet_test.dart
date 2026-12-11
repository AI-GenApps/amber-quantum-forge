import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_rules/ludo_rules.dart';

import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/net/ludo_gateway.dart' show LudoCoinTier;
import 'package:ludo/src/net/ludo_match_models.dart' show LudoMode;
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';

import '../net/ludo_test_support.dart';
import '../state/ludo_store_test_support.dart';

Widget _wrap(Widget child) => MaterialApp(
  theme: ThemeData(useMaterial3: true),
  home: Scaffold(body: Builder(builder: (context) => child)),
);

void main() {
  testWidgets('2 vs 4 player toggling changes available color slots', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(const ModeSetupSheet(isComputerMatch: true)));
    await tester.pumpAndSettle();

    // Defaults to 4 players: 4 seat rows (one per LudoColor).
    expect(find.text('Red · You'), findsOneWidget);
    expect(find.text('Green · Bot'), findsOneWidget);
    expect(find.text('Yellow · Bot'), findsOneWidget);
    expect(find.text('Blue · Bot'), findsOneWidget);

    await tester.tap(find.text('2'));
    await tester.pumpAndSettle();

    // 2 players sit on opposite corners (Ludo King): red and yellow.
    expect(find.text('Red · You'), findsOneWidget);
    expect(find.text('Yellow · Bot'), findsOneWidget);
    expect(find.text('Green · Bot'), findsNothing);
    expect(find.text('Blue · Bot'), findsNothing);
  });

  testWidgets(
    'bot-difficulty picker shows one dropdown per non-human seat when '
    'launched from Computer',
    (tester) async {
      await tester.pumpWidget(
        _wrap(const ModeSetupSheet(isComputerMatch: true)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('2'));
      await tester.pumpAndSettle();

      // Seat 0 (You) has no difficulty dropdown; seat 1 (Bot) has one.
      expect(find.byType(DropdownButton<String>), findsOneWidget);
    },
  );

  testWidgets(
    'no bot-difficulty picker shows at all when launched from Pass N Play',
    (tester) async {
      await tester.pumpWidget(
        _wrap(const ModeSetupSheet(isComputerMatch: false)),
      );
      await tester.pumpAndSettle();

      // Pass N Play: every seat is human, no difficulty picker at all.
      expect(find.byType(DropdownButton<String>), findsNothing);
      expect(find.text('Red · You'), findsOneWidget);
      expect(find.text('Green · You'), findsOneWidget);
    },
  );

  testWidgets('returned config matches the selected options', (tester) async {
    LudoLocalMatchConfig? result;
    await tester.pumpWidget(
      _wrap(
        Builder(
          builder: (context) => ElevatedButton(
            onPressed: () async {
              result = await ModeSetupSheet.show(
                context,
                isComputerMatch: true,
              );
            },
            child: const Text('open'),
          ),
        ),
      ),
    );

    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Quick'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('2'));
    await tester.pumpAndSettle();

    await tester.tap(find.byType(DropdownButton<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('hard').last);
    await tester.pumpAndSettle();

    await tester.tap(find.text('Start'));
    await tester.pumpAndSettle();

    expect(result, isNotNull);
    expect(result!.ruleset, LudoRuleset.quick);
    expect(result!.playerCount, 2);
    expect(result!.isComputerMatch, isTrue);
    expect(result!.seats[0].isBot, isFalse);
    expect(result!.seats[1].isBot, isTrue);
    expect(result!.seats[1].botDifficulty, 'hard');
  });

  group('coin-table selector (ludo-e2e S11)', () {
    tearDown(() => ludoAutomationEnabledOverride = null);

    /// Opens [open] from a button and returns whatever the sheet pops.
    Future<Object?> Function() harness(
      WidgetTester tester,
      Future<Object?> Function(BuildContext context) open,
    ) {
      Object? result;
      var done = false;
      return () async {
        await tester.pumpWidget(
          _wrap(
            Builder(
              builder: (context) => ElevatedButton(
                onPressed: () async {
                  result = await open(context);
                  done = true;
                },
                child: const Text('open'),
              ),
            ),
          ),
        );
        await tester.tap(find.text('open'));
        await tester.pumpAndSettle();
        return done ? result : null;
      };
    }

    Future<LudoWalletState> syncedWallet(int coins) async {
      final store = StoreHarness.create(
        script: {
          'GET wallet': [
            jsonResponse({'coins': coins, 'diamonds': 0}),
          ],
        },
      );
      await store.wallet.refresh();
      expect(store.wallet.hasSynced, isTrue);
      return store.wallet;
    }

    testWidgets('Online sheet defaults to free play (no coin tier)', (
      tester,
    ) async {
      LudoOnlineSetupChoice? choice;
      await harness(tester, (context) async {
        return choice = await OnlineModeSetupSheet.show(context);
      })();
      for (final id in ['free', 'low', 'mid', 'high']) {
        expect(
          find.byKey(Key('online-setup-coin-tier-$id')),
          findsOneWidget,
          reason: id,
        );
      }
      await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
      await tester.pumpAndSettle();
      expect(choice, isNotNull);
      expect(choice!.mode, LudoMode.classic);
      expect(choice!.coinTier, isNull);
    });

    testWidgets('Online sheet returns the chosen tier', (tester) async {
      LudoOnlineSetupChoice? choice;
      await harness(tester, (context) async {
        return choice = await OnlineModeSetupSheet.show(context);
      })();
      await tester.tap(find.byKey(const Key('online-setup-coin-tier-low')));
      await tester.pumpAndSettle();
      expect(find.textContaining('Entry fee 500 coins'), findsOneWidget);
      await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
      await tester.pumpAndSettle();
      expect(choice!.coinTier, LudoCoinTier.low);
    });

    testWidgets('payout caption follows the seat count', (tester) async {
      await harness(tester, (context) async {
        return OnlineModeSetupSheet.show(context);
      })();
      await tester.tap(find.byKey(const Key('online-setup-coin-tier-low')));
      await tester.pumpAndSettle();
      // Default is 4 players: 70% / 25% split.
      expect(find.textContaining('1st takes 70% and 2nd 25%'), findsOneWidget);
      expect(find.textContaining('Winner takes 95%'), findsNothing);
      await tester.tap(find.text('2'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Winner takes 95%'), findsOneWidget);
      expect(find.textContaining('1st takes 70%'), findsNothing);
    });

    testWidgets('tiers above the synced balance are disabled and annotated', (
      tester,
    ) async {
      final wallet = await syncedWallet(1000);
      LudoOnlineSetupChoice? choice;
      await harness(tester, (context) async {
        return choice = await OnlineModeSetupSheet.show(
          context,
          wallet: wallet,
        );
      })();

      ChoiceChip chip(String id) => tester.widget<ChoiceChip>(
        find.byKey(Key('online-setup-coin-tier-$id')),
      );
      expect(chip('free').onSelected, isNotNull);
      expect(chip('low').onSelected, isNotNull);
      expect(chip('mid').onSelected, isNull);
      expect(chip('high').onSelected, isNull);
      expect(find.textContaining('need more coins'), findsNWidgets(2));
      expect(find.textContaining('You have 1000 coins'), findsOneWidget);

      // Tapping a disabled tier changes nothing.
      await tester.tap(find.byKey(const Key('online-setup-coin-tier-high')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
      await tester.pumpAndSettle();
      expect(choice!.coinTier, isNull);
    });

    testWidgets('an unsynced wallet leaves every tier enabled', (tester) async {
      final store = StoreHarness.create();
      await harness(tester, (context) async {
        return OnlineModeSetupSheet.show(context, wallet: store.wallet);
      })();
      for (final id in ['free', 'low', 'mid', 'high']) {
        expect(
          tester
              .widget<ChoiceChip>(find.byKey(Key('online-setup-coin-tier-$id')))
              .onSelected,
          isNotNull,
          reason: id,
        );
      }
    });

    testWidgets('each tier exposes a stable automation identifier and an '
        'accessible label', (tester) async {
      ludoAutomationEnabledOverride = true;
      final semantics = tester.ensureSemantics();
      await harness(tester, (context) async {
        return OnlineModeSetupSheet.show(context);
      })();
      for (final id in ['free', 'low', 'mid', 'high']) {
        expect(
          find.bySemanticsIdentifier('ludo-coin-tier-$id'),
          findsOneWidget,
          reason: id,
        );
      }
      final low = tester.getSemantics(
        find.bySemanticsIdentifier('ludo-coin-tier-low'),
      );
      expect(low.getSemanticsData().label, 'Low table, 500 coin entry fee');
      semantics.dispose();
    });

    testWidgets('Friends Create tab returns the chosen tier', (tester) async {
      LudoFriendsChoice? choice;
      await harness(tester, (context) async {
        return choice = await FriendsSetupSheet.show(context);
      })();
      await tester.tap(find.text('2'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('friends-setup-coin-tier-mid')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('friends-setup-create-button')));
      await tester.pumpAndSettle();
      expect(choice, isA<LudoFriendsCreateChoice>());
      final create = choice! as LudoFriendsCreateChoice;
      expect(create.seatTarget, 2);
      expect(create.coinTier, LudoCoinTier.mid);
    });

    testWidgets('Friends Create tab defaults to a free room', (tester) async {
      LudoFriendsChoice? choice;
      await harness(tester, (context) async {
        return choice = await FriendsSetupSheet.show(context);
      })();
      await tester.tap(find.byKey(const Key('friends-setup-create-button')));
      await tester.pumpAndSettle();
      expect((choice! as LudoFriendsCreateChoice).coinTier, isNull);
    });
  });
}
