import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo_rules/ludo_rules.dart';

import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/net/ludo_gateway.dart' show LudoCoinTier;
import 'package:ludo/src/net/ludo_match_models.dart' show LudoMode;
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_last_setup_store.dart';
import 'package:ludo/src/state/ludo_offline_xp_queue.dart'
    show ludoMatchLossXp, ludoMatchWinXp;
import 'package:ludo/src/widgets/ludo_match_setup_widgets.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';

import '../net/ludo_test_support.dart';
import '../state/ludo_store_test_support.dart';

Widget _wrap(Widget child) => MaterialApp(
  theme: ThemeData(useMaterial3: true),
  home: Scaffold(body: Builder(builder: (context) => child)),
);

/// Scrolls [key] into view (the setup page scrolls; the test surface is short)
/// and taps it.
Future<void> _tapKey(WidgetTester tester, String key) async {
  final finder = find.byKey(Key(key));
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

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
    'bot-difficulty chips show one row per non-human seat when launched '
    'from Computer',
    (tester) async {
      await tester.pumpWidget(
        _wrap(const ModeSetupSheet(isComputerMatch: true)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('2'));
      await tester.pumpAndSettle();

      // Seat 0 (You) has no difficulty chips; seat 1 (Bot) has Easy, Medium
      // and Hard, and there is no dropdown any more.
      expect(find.byType(DropdownButton<String>), findsNothing);
      for (final tier in ['easy', 'medium', 'hard']) {
        expect(find.byKey(Key('setup-bot-1-$tier')), findsOneWidget);
        expect(find.byKey(Key('setup-bot-0-$tier')), findsNothing);
        expect(find.byKey(Key('setup-bot-2-$tier')), findsNothing);
        expect(find.byKey(Key('setup-all-bots-$tier')), findsOneWidget);
      }
    },
  );

  testWidgets('no bot-difficulty chips show at all when launched from Pass '
      'N Play, and every seat is a numbered player (not "You")', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(const ModeSetupSheet(isComputerMatch: false)),
    );
    await tester.pumpAndSettle();

    // Pass N Play: every seat is human, no difficulty picker at all.
    expect(find.byType(DropdownButton<String>), findsNothing);
    expect(find.byKey(const Key('setup-all-bots-easy')), findsNothing);
    expect(find.text('Opponents'), findsNothing);
    expect(find.text('Red · Player 1'), findsOneWidget);
    expect(find.text('Green · Player 2'), findsOneWidget);
    expect(find.text('Yellow · Player 3'), findsOneWidget);
    expect(find.text('Blue · Player 4'), findsOneWidget);
    expect(find.textContaining('You'), findsNothing);

    await tester.tap(find.text('2'));
    await tester.pumpAndSettle();
    expect(find.text('Red · Player 1'), findsOneWidget);
    expect(find.text('Yellow · Player 2'), findsOneWidget);
    expect(find.text('Green · Player 2'), findsNothing);
  });

  testWidgets('vs Computer keeps "You" for the human seat only', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(const ModeSetupSheet(isComputerMatch: true)));
    await tester.pumpAndSettle();

    expect(find.text('Red · You'), findsOneWidget);
    expect(find.textContaining('Player 1'), findsNothing);
    expect(find.textContaining('· You'), findsOneWidget);
  });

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

    await _tapKey(tester, 'setup-bot-1-hard');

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

  group('Match Setup page', () {
    /// Opens [ModeSetupSheet] over a button and returns what it pops.
    Future<LudoLocalMatchConfig? Function()> openLocal(
      WidgetTester tester, {
      required bool isComputerMatch,
      LudoModeSetup? initialSetup,
      bool showXpReward = false,
    }) async {
      LudoLocalMatchConfig? result;
      var done = false;
      await tester.pumpWidget(
        _wrap(
          Builder(
            builder: (context) => ElevatedButton(
              onPressed: () async {
                result = await ModeSetupSheet.show(
                  context,
                  isComputerMatch: isComputerMatch,
                  initialSetup: initialSetup,
                  showXpReward: showXpReward,
                );
                done = true;
              },
              child: const Text('open'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      return () => done ? result : null;
    }

    testWidgets('is a full-screen page with exactly one back button that '
        'leaves without starting', (tester) async {
      final result = await openLocal(tester, isComputerMatch: true);
      expect(find.byType(ModeSetupSheet), findsOneWidget);
      expect(find.byType(BottomSheet), findsNothing);
      expect(find.byType(BackButton), findsOneWidget);
      expect(find.byType(CloseButton), findsNothing);
      expect(
        tester.getSize(find.byType(ModeSetupSheet)),
        tester.view.physicalSize / tester.view.devicePixelRatio,
      );

      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      expect(find.byType(ModeSetupSheet), findsNothing);
      expect(result(), isNull);
    });

    testWidgets('back resolves show() to null', (tester) async {
      final result = await openLocal(tester, isComputerMatch: true);
      await tester.tap(find.byType(BackButton));
      await tester.pumpAndSettle();
      expect(result(), isNull);
      expect(find.byType(ModeSetupSheet), findsNothing);
    });

    testWidgets('opens on the defaults without a remembered setup', (
      tester,
    ) async {
      final result = await openLocal(tester, isComputerMatch: true);
      await tester.tap(find.byKey(const Key('mode-setup-start-button')));
      await tester.pumpAndSettle();
      final config = result()!;
      expect(config.ruleset, LudoRuleset.classic);
      expect(config.playerCount, 4);
      expect(config.seats.skip(1).map((s) => s.botDifficulty), [
        'medium',
        'medium',
        'medium',
      ]);
    });

    testWidgets('opens on the remembered choices and starts them unchanged', (
      tester,
    ) async {
      final result = await openLocal(
        tester,
        isComputerMatch: true,
        initialSetup: LudoModeSetup(
          ruleset: LudoRuleset.quick,
          playerCount: 4,
          botDifficulties: const ['hard', 'easy', 'medium'],
        ),
      );
      await tester.tap(find.byKey(const Key('mode-setup-start-button')));
      await tester.pumpAndSettle();
      final config = result()!;
      expect(config.ruleset, LudoRuleset.quick);
      expect(config.playerCount, 4);
      expect(config.seats.skip(1).map((s) => s.botDifficulty), [
        'hard',
        'easy',
        'medium',
      ]);
    });

    testWidgets('a remembered 2-player table keeps the other bots\' levels '
        'for when it goes back to 4', (tester) async {
      final result = await openLocal(
        tester,
        isComputerMatch: true,
        initialSetup: LudoModeSetup(
          playerCount: 2,
          botDifficulties: const ['hard', 'easy', 'hard'],
        ),
      );
      expect(find.byKey(const Key('setup-bot-1-hard')), findsOneWidget);
      expect(find.byKey(const Key('setup-bot-2-easy')), findsNothing);
      await tester.tap(find.text('4'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('mode-setup-start-button')));
      await tester.pumpAndSettle();
      expect(result()!.seats.skip(1).map((s) => s.botDifficulty), [
        'hard',
        'easy',
        'hard',
      ]);
    });

    testWidgets('"All bots" sets every bot and is selected only while they '
        'agree', (tester) async {
      final result = await openLocal(
        tester,
        isComputerMatch: true,
        initialSetup: LudoModeSetup(
          botDifficulties: const ['hard', 'easy', 'medium'],
        ),
      );
      bool selected(String key) => tester
          .getSemantics(find.byKey(Key(key)))
          .flagsCollection
          .isSelected
          .toBoolOrNull()!;

      final handle = tester.ensureSemantics();
      await tester.pump();
      for (final tier in ['easy', 'medium', 'hard']) {
        expect(selected('setup-all-bots-$tier'), isFalse, reason: 'mixed');
      }

      await _tapKey(tester, 'setup-all-bots-hard');
      expect(selected('setup-all-bots-hard'), isTrue);
      for (var seat = 1; seat <= 3; seat++) {
        expect(selected('setup-bot-$seat-hard'), isTrue, reason: 'seat $seat');
        expect(selected('setup-bot-$seat-easy'), isFalse);
      }

      // Changing one bot unselects "All bots" again.
      await _tapKey(tester, 'setup-bot-2-easy');
      expect(selected('setup-all-bots-hard'), isFalse);
      expect(selected('setup-bot-2-easy'), isTrue);

      await tester.tap(find.byKey(const Key('mode-setup-start-button')));
      await tester.pumpAndSettle();
      expect(result()!.seats.skip(1).map((s) => s.botDifficulty), [
        'hard',
        'easy',
        'hard',
      ]);
      handle.dispose();
    });

    testWidgets('Pass N Play returns an all-human config', (tester) async {
      final result = await openLocal(
        tester,
        isComputerMatch: false,
        initialSetup: LudoModeSetup(ruleset: LudoRuleset.quick, playerCount: 2),
      );
      await tester.tap(find.byKey(const Key('mode-setup-start-button')));
      await tester.pumpAndSettle();
      final config = result()!;
      expect(config.isComputerMatch, isFalse);
      expect(config.ruleset, LudoRuleset.quick);
      expect(config.playerCount, 2);
      expect(config.seats.every((seat) => !seat.isBot), isTrue);
    });

    testWidgets('Classic and Quick each carry a true one-line rule', (
      tester,
    ) async {
      await openLocal(tester, isComputerMatch: true);
      expect(find.text(ludoClassicRuleLine), findsOneWidget);
      expect(find.text(ludoQuickRuleLine), findsOneWidget);
      // Classic: a six brings a token out, all four home wins.
      expect(ludoClassicRuleLine, contains('six'));
      expect(ludoClassicRuleLine, contains('all four home'));
      // Quick: two tokens start out; one home plus one capture wins.
      expect(ludoQuickRuleLine, contains('Two tokens start out'));
      expect(ludoQuickRuleLine, contains('one home and capture'));
    });

    testWidgets('player-count tiles carry a caption and a mini board', (
      tester,
    ) async {
      await openLocal(tester, isComputerMatch: true);
      expect(find.text('You vs 1 bot'), findsOneWidget);
      expect(find.text('You vs 3 bots'), findsOneWidget);
      expect(find.byType(LudoMiniBoardGlyph), findsNWidgets(2));
    });

    testWidgets('the reward strip comes from the match XP constants and is '
        'shown only when asked', (tester) async {
      await openLocal(tester, isComputerMatch: true);
      expect(find.byKey(const Key('setup-reward-strip')), findsNothing);
      expect(find.textContaining('XP'), findsNothing);

      await tester.pumpWidget(const SizedBox.shrink());
      await openLocal(tester, isComputerMatch: true, showXpReward: true);
      expect(find.byKey(const Key('setup-reward-strip')), findsOneWidget);
      expect(
        find.text('Win +$ludoMatchWinXp XP, loss +$ludoMatchLossXp XP'),
        findsOneWidget,
      );
      expect(find.text('Win +100 XP, loss +40 XP'), findsOneWidget);
      // No coin amount is promised: the client does not know one.
      expect(find.textContaining('coin'), findsNothing);
    });

    testWidgets('Start is pinned: still on screen with the page scrolled', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      await openLocal(tester, isComputerMatch: true, showXpReward: true);

      final start = find.byKey(const Key('mode-setup-start-button'));
      final before = tester.getTopLeft(start);
      await tester.drag(
        find.byType(SingleChildScrollView),
        const Offset(0, -600),
      );
      await tester.pumpAndSettle();
      expect(tester.getTopLeft(start), before);
      expect(tester.getSize(start).height, greaterThanOrEqualTo(48));
    });

    for (final size in const [Size(360, 640), Size(430, 932)]) {
      for (final scale in const [1.0, 1.3]) {
        testWidgets(
          'no overflow at ${size.width.toInt()}x${size.height.toInt()} and '
          'text scale $scale, chips and tiles at least 48dp',
          (tester) async {
            tester.view.physicalSize = size;
            tester.view.devicePixelRatio = 1.0;
            addTearDown(tester.view.reset);
            Future<void> pump(Widget page) async {
              await tester.pumpWidget(
                MaterialApp(
                  theme: ThemeData(useMaterial3: true),
                  builder: (context, child) => MediaQuery(
                    data: MediaQuery.of(context)
                        .copyWith(textScaler: TextScaler.linear(scale)),
                    child: child!,
                  ),
                  home: page,
                ),
              );
              await tester.pumpAndSettle();
            }

            await pump(
              ModeSetupSheet(
                isComputerMatch: true,
                showXpReward: true,
                initialSetup: LudoModeSetup(
                  ruleset: LudoRuleset.quick,
                  botDifficulties: const ['hard', 'easy', 'medium'],
                ),
              ),
            );
            for (final key in [
              'setup-all-bots-easy',
              'setup-bot-1-hard',
              'setup-bot-3-medium',
              'setup-ruleset-classic',
              'setup-players-2',
            ]) {
              final box = find.byKey(Key(key));
              await tester.ensureVisible(box);
              expect(
                tester.getSize(box).height,
                greaterThanOrEqualTo(48),
                reason: key,
              );
              expect(tester.getSize(box).width, greaterThanOrEqualTo(48));
            }
            await pump(const ModeSetupSheet(isComputerMatch: false));
            await pump(const OnlineModeSetupSheet());
            expect(tester.takeException(), isNull);
          },
        );
      }
    }
  });

  group('coin-table selector (ludo-e2e S11, coinTablesEnabled on)', () {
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

    Future<LudoWalletState> syncedWallet(
      int coins, {
      bool coinTablesEnabled = true,
    }) async {
      final store = StoreHarness.create(
        script: {
          'GET wallet': [
            jsonResponse({
              'coins': coins,
              'diamonds': 0,
              'coin_tables_enabled': coinTablesEnabled,
            }),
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
      final wallet = await syncedWallet(100000);
      LudoOnlineSetupChoice? choice;
      await harness(tester, (context) async {
        return choice = await OnlineModeSetupSheet.show(
          context,
          wallet: wallet,
        );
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

    testWidgets('Online sheet discloses that AI opponents may play', (
      tester,
    ) async {
      final wallet = await syncedWallet(100000);
      await harness(tester, (context) async {
        return OnlineModeSetupSheet.show(context, wallet: wallet);
      })();
      expect(
        find.text(
          'Online matches may include AI opponents when no other player is '
          'available.',
        ),
        findsOneWidget,
      );
      expect(
        find.byKey(const Key('online-setup-ai-disclosure')),
        findsOneWidget,
      );
    });

    testWidgets('Online sheet returns the chosen tier', (tester) async {
      final wallet = await syncedWallet(100000);
      LudoOnlineSetupChoice? choice;
      await harness(tester, (context) async {
        return choice = await OnlineModeSetupSheet.show(
          context,
          wallet: wallet,
        );
      })();
      await tester.tap(find.byKey(const Key('online-setup-coin-tier-low')));
      await tester.pumpAndSettle();
      expect(find.textContaining('Entry fee 500 coins'), findsOneWidget);
      await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
      await tester.pumpAndSettle();
      expect(choice!.coinTier, LudoCoinTier.low);
    });

    testWidgets('payout caption follows the seat count', (tester) async {
      final wallet = await syncedWallet(100000);
      await harness(tester, (context) async {
        return OnlineModeSetupSheet.show(context, wallet: wallet);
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
      await tester.ensureVisible(
        find.byKey(const Key('online-setup-coin-tier-high')),
      );
      await tester.tap(find.byKey(const Key('online-setup-coin-tier-high')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
      await tester.pumpAndSettle();
      expect(choice!.coinTier, isNull);
    });

    testWidgets('a wallet that flips the flag on after the sheet opened '
        'reveals the picker', (tester) async {
      // The lobby opens the sheet while `wallet.refresh()` is still in
      // flight: the picker must follow the flag, not the initial snapshot.
      final store = StoreHarness.create(
        script: {
          'GET wallet': [
            jsonResponse({
              'coins': 5000,
              'diamonds': 0,
              'coin_tables_enabled': true,
            }),
          ],
        },
      );
      await harness(tester, (context) async {
        return OnlineModeSetupSheet.show(context, wallet: store.wallet);
      })();
      expect(find.byKey(const Key('online-setup-coin-tier-low')), findsNothing);
      await store.wallet.refresh();
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('online-setup-coin-tier-low')),
        findsOneWidget,
      );
    });

    testWidgets('each tier exposes a stable automation identifier and an '
        'accessible label', (tester) async {
      ludoAutomationEnabledOverride = true;
      final semantics = tester.ensureSemantics();
      final wallet = await syncedWallet(100000);
      await harness(tester, (context) async {
        return OnlineModeSetupSheet.show(context, wallet: wallet);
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
      final wallet = await syncedWallet(100000);
      LudoFriendsChoice? choice;
      await harness(tester, (context) async {
        return choice = await FriendsSetupSheet.show(context, wallet: wallet);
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
      final wallet = await syncedWallet(100000);
      LudoFriendsChoice? choice;
      await harness(tester, (context) async {
        return choice = await FriendsSetupSheet.show(context, wallet: wallet);
      })();
      await tester.tap(find.byKey(const Key('friends-setup-create-button')));
      await tester.pumpAndSettle();
      expect((choice! as LudoFriendsCreateChoice).coinTier, isNull);
    });
  });
  group('coin tables flagged off (v1 default)', () {
    Future<LudoWalletState> wallet({
      Map<String, Object?> extra = const {},
    }) async {
      final store = StoreHarness.create(
        script: {
          'GET wallet': [
            jsonResponse({'coins': 100000, 'diamonds': 0, ...extra}),
          ],
        },
      );
      await store.wallet.refresh();
      expect(store.wallet.hasSynced, isTrue);
      return store.wallet;
    }

    Future<void> open(
      WidgetTester tester,
      Future<Object?> Function(BuildContext context) show,
    ) async {
      await tester.pumpWidget(
        _wrap(
          Builder(
            builder: (context) => ElevatedButton(
              onPressed: () => show(context),
              child: const Text('open'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
    }

    void expectNoCoinTableUi(WidgetTester tester, String prefix) {
      for (final id in ['free', 'low', 'mid', 'high']) {
        expect(find.byKey(Key('$prefix-coin-tier-$id')), findsNothing);
      }
      expect(find.byKey(Key('$prefix-coin-tier-caption')), findsNothing);
      expect(find.text('Table'), findsNothing);
      expect(find.textContaining('Entry fee'), findsNothing);
      expect(find.textContaining('pot'), findsNothing);
      expect(find.textContaining('coin'), findsNothing);
    }

    testWidgets('LudoWalletState reads the flag as false when the server '
        'omits it', (tester) async {
      expect((await wallet()).coinTablesEnabled, isFalse);
    });

    testWidgets('LudoWalletState reads an explicit false', (tester) async {
      expect(
        (await wallet(extra: {'coin_tables_enabled': false})).coinTablesEnabled,
        isFalse,
      );
    });

    testWidgets('Online sheet hides the tier picker and returns free play', (
      tester,
    ) async {
      final synced = await wallet(extra: {'coin_tables_enabled': false});
      LudoOnlineSetupChoice? choice;
      await open(tester, (context) async {
        return choice = await OnlineModeSetupSheet.show(
          context,
          wallet: synced,
        );
      });
      expectNoCoinTableUi(tester, 'online-setup');
      await tester.tap(find.byKey(const Key('online-setup-find-match-button')));
      await tester.pumpAndSettle();
      expect(choice, isNotNull);
      expect(choice!.coinTier, isNull);
    });

    testWidgets('Online sheet hides the picker with no wallet at all', (
      tester,
    ) async {
      await open(tester, (context) => OnlineModeSetupSheet.show(context));
      expectNoCoinTableUi(tester, 'online-setup');
    });

    testWidgets('Friends Create tab hides the picker and creates a free '
        'room', (tester) async {
      final synced = await wallet();
      LudoFriendsChoice? choice;
      await open(tester, (context) async {
        return choice = await FriendsSetupSheet.show(context, wallet: synced);
      });
      expectNoCoinTableUi(tester, 'friends-setup');
      await tester.tap(find.byKey(const Key('friends-setup-create-button')));
      await tester.pumpAndSettle();
      expect((choice! as LudoFriendsCreateChoice).coinTier, isNull);
    });
  });
}
