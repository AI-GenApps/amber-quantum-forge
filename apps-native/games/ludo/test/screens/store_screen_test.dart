// Widget tests for the task 26g store screen: coin/diamond purchase,
// insufficient-balance rejection, equip persistence across a simulated
// restart, the real-money flow, and the RevenueCat-absent fallback — all
// over the real LudoGateway/state stack with a scripted transport.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_http.dart' show LudoHttpResponse;
import 'package:ludo/src/net/ludo_purchases_gateway.dart';
import 'package:ludo/src/screens/store_screen.dart';
import 'package:ludo/src/state/ludo_wallet_state.dart';
import 'package:ludo/src/state/ludo_inventory_state.dart';
import 'package:ludo/src/theme/ludo_theme.dart';
import 'package:ludo/src/theme/ludo_theme_tokens.dart';
import 'package:ludo/src/widgets/ludo_wallet_hud.dart';
import 'package:ludo/src/widgets/ludo_store_theme_art.dart';
import 'package:ludo/src/widgets/ludo_theme_preview_sheet.dart';

import '../net/ludo_test_support.dart';
import '../state/ludo_store_test_support.dart';

/// A wallet whose `refresh()` can be held open to observe the busy state.
final class _GatedWallet extends LudoWalletState {
  _GatedWallet({required super.gateway, required super.authController});

  Completer<void>? gate;
  int refreshes = 0;

  @override
  Future<void> refresh() async {
    refreshes += 1;
    final pending = gate;
    if (pending != null) await pending.future;
    await super.refresh();
  }
}

Future<void> _pumpStore(
  WidgetTester tester,
  StoreHarness harness, {
  bool withIap = true,
  LudoInventoryState? inventory,
  Size logicalSize = const Size(392, 872),
  double textScale = 1.0,
  VoidCallback? onOpenRewards,
  bool offersRewardedAds = true,
}) async {
  tester.view.physicalSize = logicalSize * 2.75;
  tester.view.devicePixelRatio = 2.75;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      theme: buildLudoTheme(),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context)
            .copyWith(textScaler: TextScaler.linear(textScale)),
        child: child!,
      ),
      home: StoreScreen(
        walletState: harness.wallet,
        inventory: inventory ?? harness.inventory,
        iap: withIap ? harness.iap : null,
        onOpenRewards: onOpenRewards,
        offersRewardedAds: offersRewardedAds,
      ),
    ),
  );
  await tester.pumpAndSettle();
}

/// The six-dice catalog of the real economy config, for density checks.
Map<String, Object?> _sixDiceBody({List<String> owned = const []}) {
  final body = inventoryBody(owned: owned);
  body['catalog'] = [
    catalogItem('dice_default', 'Default', 'dice'),
    catalogItem(
      'dice_classic_wood',
      'Classic Wood',
      'dice',
      coins: 1500,
      diamonds: 30,
    ),
    catalogItem(
      'dice_neon_vortex',
      'Neon Vortex',
      'dice',
      coins: 1500,
      diamonds: 30,
    ),
    catalogItem('dice_marble', 'Marble', 'dice', coins: 1500, diamonds: 30),
    catalogItem('dice_galaxy', 'Galaxy', 'dice', coins: 1500, diamonds: 30),
    catalogItem('dice_gold', 'Gold', 'dice', coins: 1500, diamonds: 30),
    catalogItem('token_default', 'Default', 'token'),
    catalogItem('token_gem', 'Gem Tokens', 'token', coins: 2500, diamonds: 50),
    catalogItem('board_default', 'Default', 'board'),
    catalogItem('board_cosmic', 'Cosmic Board', 'board', diamonds: 80),
  ];
  return body;
}

Future<void> _openTab(WidgetTester tester, String label) async {
  await tester.ensureVisible(find.text(label));
  await tester.pumpAndSettle();
  await tester.tap(find.text(label));
  await tester.pumpAndSettle();
}

Finder _buy(String name, int price, String currency) => find.bySemanticsLabel(
  'Buy $name for ${price >= 1000 ? '${price ~/ 1000},${(price % 1000).toString().padLeft(3, '0')}' : price} $currency',
);

Future<void> _confirm(WidgetTester tester) async {
  await tester.tap(find.byKey(const Key('store-confirm-buy')));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('shows the five tabs with exact labels', (tester) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness);

    for (final label in ['Dice', 'Tokens', 'Boards', 'Packs', 'Pass']) {
      expect(find.text(label), findsOneWidget);
    }
    expect(find.text('Currency Packs'), findsNothing);
  });

  testWidgets('theme tabs show owned counts, Packs and Pass show none', (
    tester,
  ) async {
    final harness = StoreHarness.create(
      script: {
        'GET inventory': [
          jsonResponse(inventoryBody(owned: ['dice_gold'])),
        ],
      },
    );
    await _pumpStore(tester, harness);

    // Default dice + owned Gold of 3 dice; defaults only for the rest.
    expect(find.byKey(const Key('store-tab-count-dice')), findsOneWidget);
    expect(find.text('2/3'), findsOneWidget);
    expect(find.text('1/2'), findsNWidgets(2));
    expect(find.byKey(const Key('store-tab-count-packs')), findsNothing);
    expect(find.byKey(const Key('store-tab-count-pass')), findsNothing);
  });

  testWidgets('the five tabs share the width evenly (no scrolling)', (
    tester,
  ) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness, logicalSize: const Size(360, 640));

    // Each tab's slot is a fifth of the bar, so the centres sit 72dp apart.
    final centres = [
      for (final label in ['dice', 'tokens', 'boards', 'packs', 'pass'])
        tester.getCenter(find.byKey(Key('store-tab-$label'))).dx,
    ];
    for (var i = 0; i < centres.length; i++) {
      expect(centres[i], closeTo(360 / 5 * (i + 0.5), 1));
    }
    expect(tester.widget<TabBar>(find.byType(TabBar)).isScrollable, isFalse);
  });

  testWidgets('a coin purchase debits the balance, shows the success '
      'message and offers Equip', (tester) async {
    final handle = tester.ensureSemantics();
    final harness = StoreHarness.create(
      script: {
        'POST inventory/purchase': [
          jsonResponse(
            purchaseBody('dice_gold', 'dice', coins: 500, diamonds: 40),
          ),
        ],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);
    expect(harness.wallet.coins, 2000);

    await tester.tap(_buy('Gold', 1500, 'coins'));
    await tester.pumpAndSettle();
    expect(find.text('Confirm purchase'), findsWidgets);
    await _confirm(tester);

    expect(harness.wallet.coins, 500);
    expect(find.text('500'), findsWidgets);
    expect(find.text('Purchased Gold! Tap Equip to use it.'), findsOneWidget);
    expect(find.byKey(const Key('store-item-dice_gold-equip')), findsOneWidget);
    expect(_buy('Gold', 1500, 'coins'), findsNothing);
    handle.dispose();
  });

  testWidgets('cancelling the confirmation buys nothing', (tester) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness);

    await tester.tap(_buy('Gold', 1500, 'coins'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('store-confirm-cancel')));
    await tester.pumpAndSettle();

    expect(harness.transport.requestsFor('POST inventory/purchase'), isEmpty);
    expect(find.byKey(const Key('store-message')), findsNothing);
  });

  testWidgets('a diamond purchase of a board debits diamonds', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'GET wallet': [
          jsonResponse({'coins': 2000, 'diamonds': 120}),
        ],
        'POST inventory/purchase': [
          jsonResponse(
            purchaseBody('board_cosmic', 'board', coins: 2000, diamonds: -40),
          ),
        ],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);
    await _openTab(tester, 'Boards');

    await tester.tap(_buy('Cosmic Board', 80, 'diamonds'));
    await tester.pumpAndSettle();
    await _confirm(tester);

    expect(
      find.text('Purchased Cosmic Board! Tap Equip to use it.'),
      findsOneWidget,
    );
    expect(
      find.byKey(const Key('store-item-board_cosmic-equip')),
      findsOneWidget,
    );
  });

  testWidgets('a server-side insufficient balance (stale wallet) is rejected '
      'with a message and no ownership change', (tester) async {
    // The wallet says 3000 coins so the price looks affordable, but the
    // server (the authority) has since spent them.
    final harness = StoreHarness.create(
      script: {
        'GET wallet': [
          jsonResponse({'coins': 3000, 'diamonds': 40}),
        ],
        'POST inventory/purchase': [apiError('ludo_insufficient_balance', 422)],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);
    await _openTab(tester, 'Tokens');

    await tester.tap(_buy('Gem Tokens', 2500, 'coins'));
    await tester.pumpAndSettle();
    await _confirm(tester);

    expect(find.text('Not enough coins for Gem Tokens.'), findsOneWidget);
    expect(harness.wallet.coins, 3000);
    expect(find.byKey(const Key('store-item-token_gem-equip')), findsNothing);
    expect(_buy('Gem Tokens', 2500, 'coins'), findsOneWidget);
  });

  testWidgets('equipping an owned item persists across a simulated app '
      'restart', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'GET inventory': [
          jsonResponse(inventoryBody(owned: ['dice_gold'])),
        ],
      },
    );
    await _pumpStore(tester, harness);
    expect(
      find.byKey(const Key('store-item-dice_gold-equipped')),
      findsNothing,
    );

    await tester.tap(find.byKey(const Key('store-item-dice_gold-equip')));
    await tester.pumpAndSettle();
    expect(
      find.byKey(const Key('store-item-dice_gold-equipped')),
      findsOneWidget,
    );
    expect(
      find.byKey(const Key('store-item-dice_default-equip')),
      findsOneWidget,
    );

    // Simulated restart: tear the screen down and build a fresh state over
    // the same save store.
    await tester.pumpWidget(const SizedBox.shrink());
    final restarted = harness.restarted();
    await _pumpStore(tester, harness, inventory: restarted);

    expect(
      find.byKey(const Key('store-item-dice_gold-equipped')),
      findsOneWidget,
    );
  });

  testWidgets('the confirm dialog does not draw the theme\'s gold dialog '
      'border behind its own panel', (tester) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness);

    await tester.tap(_buy('Gold', 1500, 'coins'));
    await tester.pumpAndSettle();

    // buildLudoTheme()'s DialogThemeData.shape is a gold-bordered rect that
    // Dialog applies by default; LudoDialogFrame's Center stretches it into
    // a huge outline behind the panel unless the Dialog overrides it.
    final dialog = tester.widget<Dialog>(find.byType(Dialog));
    expect(dialog.elevation, 0);
    final shape = dialog.shape;
    expect(shape, isA<RoundedRectangleBorder>());
    expect((shape! as RoundedRectangleBorder).side, BorderSide.none);
    final material = tester.widget<Material>(
      find.descendant(of: find.byType(Dialog), matching: find.byType(Material)),
    );
    expect(material.shape, isNot(buildLudoTheme().dialogTheme.shape));
  });

  testWidgets('the status banner is cleared when switching tabs', (
    tester,
  ) async {
    final harness = StoreHarness.create(
      script: {
        'GET wallet': [
          jsonResponse({'coins': 3000, 'diamonds': 40}),
        ],
        'POST inventory/purchase': [apiError('ludo_insufficient_balance', 422)],
      },
      purchases: FakePurchasesGateway(
        packages: fakePackages,
        purchaseStatus: LudoStorePurchaseStatus.cancelled,
      ),
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);
    await _openTab(tester, 'Tokens');

    await tester.tap(_buy('Gem Tokens', 2500, 'coins'));
    await tester.pumpAndSettle();
    await _confirm(tester);
    expect(find.text('Not enough coins for Gem Tokens.'), findsOneWidget);

    await _openTab(tester, 'Packs');
    expect(find.byKey(const Key('store-message')), findsNothing);

    await tester.tap(find.byKey(const Key('store-offer-ludo_coins_small-buy')));
    await tester.pumpAndSettle();
    expect(
      find.text('Purchase cancelled. Nothing was charged.'),
      findsOneWidget,
    );

    // Stale cancellation must not read as the Pass tab's result.
    await _openTab(tester, 'Pass');
    expect(find.byKey(const Key('store-message')), findsNothing);

    // A swipe between tabs clears it too.
    await _openTab(tester, 'Packs');
    await tester.tap(find.byKey(const Key('store-offer-ludo_coins_small-buy')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('store-message')), findsOneWidget);
    await tester.fling(find.byType(TabBarView), const Offset(-600, 0), 1500);
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('store-message')), findsNothing);
  });

  testWidgets('a real-money pack purchase syncs and reports success', (
    tester,
  ) async {
    final harness = StoreHarness.create(
      script: {
        'POST revenuecat/sync': [
          jsonResponse({'synced': true, 'grantedPurchases': 1}),
        ],
      },
    );
    await _pumpStore(tester, harness);
    await _openTab(tester, 'Packs');

    expect(find.text(r'$1.99'), findsOneWidget);
    expect(find.text('+5,500 coins'), findsOneWidget);
    await tester.tap(find.byKey(const Key('store-offer-ludo_coins_small-buy')));
    await tester.pumpAndSettle();

    expect(harness.purchases.purchased, ['ludo_coins_small']);
    expect(harness.transport.requestsFor('POST revenuecat/sync'), hasLength(1));
    expect(
      find.text('Purchase complete. Your balance is up to date.'),
      findsOneWidget,
    );
  });

  testWidgets('a cancelled real-money purchase says nothing was charged', (
    tester,
  ) async {
    final harness = StoreHarness.create(
      purchases: FakePurchasesGateway(
        packages: fakePackages,
        purchaseStatus: LudoStorePurchaseStatus.cancelled,
      ),
    );
    await _pumpStore(tester, harness);
    await _openTab(tester, 'Packs');

    await tester.tap(find.byKey(const Key('store-offer-ludo_coins_small-buy')));
    await tester.pumpAndSettle();

    expect(
      find.text('Purchase cancelled. Nothing was charged.'),
      findsOneWidget,
    );
    expect(harness.transport.requestsFor('POST revenuecat/sync'), isEmpty);
  });

  testWidgets('Restore purchases syncs with the server', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'POST revenuecat/sync': [
          jsonResponse({'synced': true, 'grantedPurchases': 0}),
        ],
      },
    );
    await _pumpStore(tester, harness);
    await _openTab(tester, 'Packs');

    await tester.ensureVisible(find.byKey(const Key('store-restore')));
    await tester.tap(find.byKey(const Key('store-restore')));
    await tester.pumpAndSettle();

    expect(harness.purchases.restoreCalls, 1);
    expect(harness.transport.requestsFor('POST revenuecat/sync'), hasLength(1));
  });

  testWidgets('with RevenueCat absent the real-money tabs render the '
      '"Store unavailable" fallback and coin items still work', (tester) async {
    final harness = StoreHarness.create(
      purchases: FakePurchasesGateway(available: false),
    );
    await _pumpStore(tester, harness);

    await _openTab(tester, 'Packs');
    expect(find.byKey(const Key('store-unavailable')), findsOneWidget);
    expect(find.text('Store unavailable'), findsOneWidget);
    expect(tester.takeException(), isNull);

    await _openTab(tester, 'Pass');
    expect(find.byKey(const Key('store-unavailable')), findsOneWidget);

    await _openTab(tester, 'Dice');
    expect(find.text('Gold'), findsOneWidget);
    expect(find.byKey(const Key('store-unavailable')), findsNothing);
  });

  testWidgets('a null IAP state behaves like a RevenueCat-absent build', (
    tester,
  ) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness, withIap: false);

    await _openTab(tester, 'Pass');

    expect(find.byKey(const Key('store-unavailable')), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('with no online client the whole store is unavailable', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 2.75;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(theme: buildLudoTheme(), home: const StoreScreen()),
    );
    await tester.pumpAndSettle();

    expect(find.text('Store unavailable'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('the preview sheet shows a dice roll preview and Buy actions', (
    tester,
  ) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness);

    await tester.tap(find.byKey(const Key('store-item-dice_gold-preview')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('store-preview-dice')), findsOneWidget);
    expect(find.byKey(const Key('store-preview-roll')), findsOneWidget);
    await tester.tap(find.byKey(const Key('store-preview-roll')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('store-preview-dice')), findsOneWidget);
    expect(
      find.byKey(const Key('store-item-dice_gold-buy-coins')),
      findsNWidgets(2),
    );
  });

  testWidgets('the preview die tumbles through several faces in under a '
      'second and settles on 6', (tester) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness);
    await tester.tap(find.byKey(const Key('store-item-dice_gold-preview')));
    await tester.pumpAndSettle();

    int face() => tester
        .widget<LudoStoreThemeArt>(find.byKey(const Key('store-preview-dice')))
        .diceFace;
    expect(face(), 6);
    expect(ludoThemePreviewRollDuration, lessThan(const Duration(seconds: 1)));

    await tester.tap(find.byKey(const Key('store-preview-roll')));
    await tester.pump();
    final seen = <int>{face()};
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 100));
      seen.add(face());
    }
    expect(seen.length, greaterThan(2), reason: 'faces seen: $seen');

    await tester.pumpAndSettle();
    expect(face(), 6);
  });

  testWidgets('a failed catalog load shows a retry state', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'GET inventory': [
          apiError('ludo_unavailable', 503),
          jsonResponse(inventoryBody()),
        ],
      },
    );
    await _pumpStore(tester, harness);
    expect(find.text('Can\'t load the store'), findsOneWidget);

    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();

    expect(find.text('Gold'), findsOneWidget);
  });

  testWidgets('shows the gift pill only when a rewards opener is supplied '
      '(task 26h)', (tester) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness);
    expect(find.byKey(const Key('store-free-coins')), findsNothing);

    var opened = 0;
    await _pumpStore(tester, harness, onOpenRewards: () => opened += 1);

    expect(
      find.bySemanticsLabel('Free coins and daily rewards'),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('store-free-coins')));
    await tester.pump();
    expect(opened, 1);
  });

  testWidgets('the gift pill is a small app-bar control with a 48dp tap '
      'target and no fake badge', (tester) async {
    final harness = StoreHarness.create();
    await _pumpStore(tester, harness, onOpenRewards: () {});

    final pill = find.byKey(const Key('store-free-coins'));
    final size = tester.getSize(pill);
    expect(size.width, greaterThanOrEqualTo(48));
    expect(size.height, greaterThanOrEqualTo(48));
    expect(
      tester.getRect(pill).bottom,
      lessThanOrEqualTo(tester.getRect(find.byType(AppBar)).bottom),
      reason: 'the pill lives in the app bar, not in a bar of its own',
    );
    expect(find.text('Free coins'), findsNothing);
  });

  testWidgets('with no rewarded ads configured the pill offers only the '
      'daily rewards', (tester) async {
    final handle = tester.ensureSemantics();
    final harness = StoreHarness.create();
    await harness.wallet.refresh();
    await _pumpStore(
      tester,
      harness,
      onOpenRewards: () {},
      offersRewardedAds: false,
    );

    expect(find.bySemanticsLabel('Free coins and daily rewards'), findsNothing);
    expect(find.bySemanticsLabel('Daily rewards'), findsOneWidget);
    expect(find.byIcon(Icons.ondemand_video), findsNothing);
    handle.dispose();
  });

  testWidgets('wallet chips sit in the app bar with a thousands separator', (
    tester,
  ) async {
    final harness = StoreHarness.create(
      script: {
        'GET wallet': [
          jsonResponse({'coins': 16450, 'diamonds': 340}),
        ],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);

    final appBar = find.byType(AppBar);
    expect(
      find.descendant(of: appBar, matching: find.text('16,450')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: appBar, matching: find.text('340')),
      findsOneWidget,
    );
    expect(find.byType(LudoLevelBadge), findsNothing);
  });

  testWidgets('chrome above the grid is at most 18% of a 390x844 screen', (
    tester,
  ) async {
    final harness = StoreHarness.create();
    await harness.wallet.refresh();
    await _pumpStore(
      tester,
      harness,
      logicalSize: const Size(390, 844),
      onOpenRewards: () {},
    );

    final gridTop = tester
        .getTopLeft(find.byKey(const Key('store-grid-dice')))
        .dy;
    expect(gridTop / 844, lessThanOrEqualTo(0.18));
  });

  testWidgets('about six dice are visible on a 390x844 screen', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'GET inventory': [jsonResponse(_sixDiceBody())],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness, logicalSize: const Size(390, 844));

    var visible = 0;
    for (final id in [
      'dice_default',
      'dice_classic_wood',
      'dice_neon_vortex',
      'dice_marble',
      'dice_galaxy',
      'dice_gold',
    ]) {
      final bottom = tester
          .getRect(find.byKey(Key('store-item-$id-preview')))
          .bottom;
      if (bottom <= 844) visible += 1;
    }
    expect(visible, 6);
  });

  testWidgets('no overflow or clipped text at text scale 1.3 on small and '
      'large phones', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'GET wallet': [
          jsonResponse({'coins': 123456, 'diamonds': 9999}),
        ],
        'GET inventory': [
          jsonResponse(_sixDiceBody(owned: ['dice_gold'])),
        ],
      },
    );
    await harness.wallet.refresh();
    for (final size in const [Size(360, 640), Size(390, 844), Size(430, 932)]) {
      await _pumpStore(
        tester,
        harness,
        logicalSize: size,
        textScale: 1.3,
        onOpenRewards: () {},
      );
      for (final label in ['Tokens', 'Boards', 'Packs', 'Pass', 'Dice']) {
        await _openTab(tester, label);
      }
      expect(tester.takeException(), isNull, reason: '$size');
    }
  });

  testWidgets('owned and equipped read on the card face and in the strip', (
    tester,
  ) async {
    final harness = StoreHarness.create(
      script: {
        'GET inventory': [
          jsonResponse(inventoryBody(owned: ['dice_gold'])),
        ],
      },
    );
    await _pumpStore(tester, harness);

    // Equipped default: green frame label on the card plus the strip.
    expect(
      find.byKey(const Key('store-item-dice_default-equipped')),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: find.byKey(const Key('store-equipped-strip')),
        matching: find.text('Equipped: Default'),
      ),
      findsOneWidget,
    );
    // Owned but not equipped: check badge and an Equip button.
    expect(find.byKey(const Key('store-item-dice_gold-state')), findsOneWidget);
    expect(find.byKey(const Key('store-item-dice_gold-equip')), findsOneWidget);
    // Unowned: no badge, no Equip.
    expect(find.byKey(const Key('store-item-dice_marble-state')), findsNothing);
    expect(find.byKey(const Key('store-item-dice_marble-equip')), findsNothing);

    await tester.tap(find.byKey(const Key('store-item-dice_gold-equip')));
    await tester.pumpAndSettle();
    expect(
      find.descendant(
        of: find.byKey(const Key('store-equipped-strip')),
        matching: find.text('Equipped: Gold'),
      ),
      findsOneWidget,
    );
    final frame = tester.widget<DecoratedBox>(
      find
          .ancestor(
            of: find.byKey(const Key('store-item-dice_gold-preview')),
            matching: find.byType(DecoratedBox),
          )
          .last,
    );
    expect(
      (frame.decoration as BoxDecoration).border!.top.color,
      LudoThemeTokens.seatGreen,
    );
  });

  testWidgets('coins is the primary button and diamonds a smaller 48dp '
      'secondary; each buys in its own currency', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'POST inventory/purchase': [
          jsonResponse(
            purchaseBody('dice_gold', 'dice', coins: 2000, diamonds: 10),
          ),
        ],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);

    final coins = tester.getSize(
      find.byKey(const Key('store-item-dice_gold-buy-coins')),
    );
    final diamonds = tester.getSize(
      find.byKey(const Key('store-item-dice_gold-buy-diamonds')),
    );
    expect(coins.height, greaterThanOrEqualTo(48));
    expect(diamonds.height, greaterThanOrEqualTo(48));
    expect(diamonds.width, greaterThanOrEqualTo(48));
    expect(diamonds.width, lessThan(coins.width));

    await tester.tap(
      find.byKey(const Key('store-item-dice_gold-buy-diamonds')),
    );
    await tester.pumpAndSettle();
    expect(find.textContaining('30 diamonds'), findsOneWidget);
    await _confirm(tester);
    final request = harness.transport
        .requestsFor('POST inventory/purchase')
        .single
        .$2;
    expect(request.toString(), contains('diamonds'));
  });

  testWidgets('a short balance dims the price, says how much is missing and '
      'routes to Packs without buying', (tester) async {
    final handle = tester.ensureSemantics();
    final harness = StoreHarness.create(
      script: {
        'GET wallet': [
          jsonResponse({'coins': 900, 'diamonds': 12}),
        ],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);

    expect(find.text('Need 600 more'), findsNWidgets(2));
    expect(find.byKey(const Key('store-item-dice_gold-need')), findsOneWidget);
    expect(
      find.bySemanticsLabel(RegExp('Not enough coins for Gold.*600 more')),
      findsOneWidget,
    );
    final dimmed = tester.widget<Opacity>(
      find.descendant(
        of: find.byKey(const Key('store-item-dice_gold-buy-coins')),
        matching: find.byType(Opacity),
      ),
    );
    expect(dimmed.opacity, lessThan(1));
    // Still a 48dp target.
    expect(
      tester
          .getSize(find.byKey(const Key('store-item-dice_gold-buy-coins')))
          .height,
      greaterThanOrEqualTo(48),
    );

    await tester.tap(find.byKey(const Key('store-item-dice_gold-buy-coins')));
    await tester.pumpAndSettle();

    expect(find.text('Confirm purchase'), findsNothing);
    expect(harness.transport.requestsFor('POST inventory/purchase'), isEmpty);
    expect(find.text('Coins - Small'), findsOneWidget, reason: 'Packs tab');
    handle.dispose();
  });

  testWidgets('an affordable price is not dimmed and shows no hint', (
    tester,
  ) async {
    final harness = StoreHarness.create();
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);

    expect(find.textContaining('Need '), findsNothing);
    expect(
      find.descendant(
        of: find.byKey(const Key('store-item-dice_gold-buy-coins')),
        matching: find.byType(Opacity),
      ),
      findsNothing,
    );
  });

  testWidgets('before the wallet has synced no affordability is shown and '
      'the price still buys (the server decides)', (tester) async {
    final harness = StoreHarness.create();
    // The wallet endpoint is down, so neither the store's own refresh nor
    // anything else ever syncs it.
    harness.transport.failingKeys.add('GET wallet');
    expect(harness.wallet.hasSynced, isFalse);
    await _pumpStore(tester, harness);
    expect(harness.wallet.hasSynced, isFalse);

    expect(find.textContaining('Need '), findsNothing);
    await tester.tap(find.byKey(const Key('store-item-dice_gold-buy-coins')));
    await tester.pumpAndSettle();
    expect(find.text('Confirm purchase'), findsWidgets);
  });

  testWidgets('a diamond-only item short on diamonds is dimmed with its own '
      'hint', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'GET wallet': [
          jsonResponse({'coins': 2000, 'diamonds': 40}),
        ],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);
    await _openTab(tester, 'Boards');

    expect(find.text('Need 40 more'), findsOneWidget);
    await tester.tap(
      find.byKey(const Key('store-item-board_cosmic-buy-diamonds')),
    );
    await tester.pumpAndSettle();
    expect(harness.transport.requestsFor('POST inventory/purchase'), isEmpty);
    expect(find.text('Coins - Small'), findsOneWidget);
  });

  testWidgets('the preview sheet dims an unaffordable price and routes to '
      'Packs', (tester) async {
    final harness = StoreHarness.create(
      script: {
        'GET wallet': [
          jsonResponse({'coins': 900, 'diamonds': 12}),
        ],
      },
    );
    await harness.wallet.refresh();
    await _pumpStore(tester, harness);

    await tester.tap(find.byKey(const Key('store-item-dice_gold-preview')));
    await tester.pumpAndSettle();
    expect(find.byType(LudoThemePreviewSheet), findsOneWidget);
    expect(find.text('Need 600 more'), findsNWidgets(3));

    await tester.tap(
      find.byKey(const Key('store-item-dice_gold-buy-coins')).last,
    );
    await tester.pumpAndSettle();

    expect(find.byType(LudoThemePreviewSheet), findsNothing);
    expect(harness.transport.requestsFor('POST inventory/purchase'), isEmpty);
    expect(find.text('Coins - Small'), findsOneWidget);
  });

  group('stale cached balance', () {
    Map<String, List<LudoHttpResponse>> wallets(
      List<(int, int)> balances, {
      Map<String, List<LudoHttpResponse>> more = const {},
    }) => {
      'GET wallet': [
        for (final (coins, diamonds) in balances)
          jsonResponse({'coins': coins, 'diamonds': diamonds}),
      ],
      ...more,
    };

    int walletRequests(StoreHarness harness) =>
        harness.transport.requestsFor('GET wallet').length;

    testWidgets('opening the store refreshes a stale wallet in the '
        'background', (tester) async {
      // Cached 900 coins; the server now has 2000.
      final harness = StoreHarness.create(
        script: wallets([(900, 40), (2000, 40)]),
      );
      await harness.wallet.refresh();
      expect(harness.wallet.coins, 900);
      await _pumpStore(tester, harness);

      expect(harness.wallet.coins, 2000);
      expect(find.textContaining('Need '), findsNothing);
      expect(find.text('2,000'), findsOneWidget);
    });

    testWidgets('a short price that is affordable after a refresh goes to '
        'the confirm dialog, in coins, and never to Packs', (tester) async {
      final harness = StoreHarness.create(
        script: wallets(
          [(900, 12), (900, 12), (2000, 12)],
          more: {
            'POST inventory/purchase': [
              jsonResponse(
                purchaseBody('dice_gold', 'dice', coins: 500, diamonds: 12),
              ),
            ],
          },
        ),
      );
      await harness.wallet.refresh();
      await _pumpStore(tester, harness);
      expect(find.text('Need 600 more'), findsNWidgets(2));
      final before = walletRequests(harness);

      await tester.tap(find.byKey(const Key('store-item-dice_gold-buy-coins')));
      await tester.pumpAndSettle();

      expect(walletRequests(harness), before + 1);
      expect(find.text('Confirm purchase'), findsWidgets);
      expect(find.text('Buy Gold for 1,500 coins?'), findsOneWidget);
      expect(find.text('Coins - Small'), findsNothing, reason: 'not Packs');
      expect(harness.transport.requestsFor('POST inventory/purchase'), isEmpty);
      expect(find.byKey(const Key('store-checking-balance')), findsNothing);

      await _confirm(tester);
      final request = harness.transport
          .requestsFor('POST inventory/purchase')
          .single
          .$2;
      expect(request.toString(), contains('coins'));
    });

    testWidgets('the confirm dialog uses the tapped currency (diamonds)', (
      tester,
    ) async {
      final harness = StoreHarness.create(
        script: wallets([(900, 12), (900, 12), (900, 40)]),
      );
      await harness.wallet.refresh();
      await _pumpStore(tester, harness);

      await tester.tap(
        find.byKey(const Key('store-item-dice_gold-buy-diamonds')),
      );
      await tester.pumpAndSettle();

      expect(find.text('Buy Gold for 30 diamonds?'), findsOneWidget);
      expect(harness.transport.requestsFor('POST inventory/purchase'), isEmpty);
    });

    testWidgets('a price still short after the refresh routes to Packs '
        'without buying', (tester) async {
      final harness = StoreHarness.create(script: wallets([(900, 12)]));
      await harness.wallet.refresh();
      await _pumpStore(tester, harness);
      final before = walletRequests(harness);

      await tester.tap(find.byKey(const Key('store-item-dice_gold-buy-coins')));
      await tester.pumpAndSettle();

      expect(walletRequests(harness), before + 1);
      expect(find.text('Confirm purchase'), findsNothing);
      expect(find.text('Coins - Small'), findsOneWidget);
    });

    testWidgets('when the refresh fails the cached number is not trusted: '
        'the normal confirm opens and the server decides', (tester) async {
      final harness = StoreHarness.create(script: wallets([(900, 12)]));
      await harness.wallet.refresh();
      await _pumpStore(tester, harness);
      expect(find.text('Need 600 more'), findsNWidgets(2));
      harness.transport.failingKeys.add('GET wallet');

      await tester.tap(find.byKey(const Key('store-item-dice_gold-buy-coins')));
      await tester.pumpAndSettle();

      expect(harness.wallet.isOffline, isTrue);
      expect(find.text('Buy Gold for 1,500 coins?'), findsOneWidget);
      expect(find.text('Coins - Small'), findsNothing);
    });

    testWidgets('repeat taps while the balance is being checked are ignored '
        'and a small busy bar shows', (tester) async {
      final harness = StoreHarness.create(script: wallets([(900, 12)]));
      final wallet = _GatedWallet(
        gateway: harness.gateway,
        authController: harness.auth,
      );
      await wallet.refresh();
      final inventory = LudoInventoryState(
        gateway: harness.gateway,
        authController: harness.auth,
        walletState: wallet,
        equipStore: memoryEquipStore(),
      );
      await _pumpStore(tester, harness, inventory: inventory, withIap: false);
      final before = wallet.refreshes;

      // The next refresh hangs until released.
      final gate = wallet.gate = Completer<void>();
      final price = find.byKey(const Key('store-item-dice_gold-buy-coins'));
      await tester.tap(price);
      await tester.pump();
      expect(find.byKey(const Key('store-checking-balance')), findsOneWidget);
      await tester.tap(price);
      await tester.tap(price);
      await tester.pump();
      expect(wallet.refreshes, before + 1);

      gate.complete();
      await tester.pumpAndSettle();
      expect(wallet.refreshes, before + 1);
      expect(find.byKey(const Key('store-checking-balance')), findsNothing);
      // Still short after the refresh: Packs, with no purchase started.
      expect(find.text('Confirm purchase'), findsNothing);
    });

    testWidgets('while a purchase sync is pending the price never routes to '
        'Packs: it says the balance is updating', (tester) async {
      final harness = StoreHarness.create(
        script: wallets(
          [(900, 12)],
          more: {
            'POST revenuecat/sync': [
              jsonResponse({'synced': false, 'reason': 'no_access'}),
            ],
          },
        ),
      );
      await harness.wallet.refresh();
      await _pumpStore(tester, harness);
      await _openTab(tester, 'Packs');
      await tester.tap(
        find.byKey(const Key('store-offer-ludo_coins_small-buy')),
      );
      await tester.pumpAndSettle();
      expect(harness.iap.syncPending, isTrue);
      expect(harness.purchases.purchased, ['ludo_coins_small']);
      await _openTab(tester, 'Dice');

      await tester.tap(find.byKey(const Key('store-item-dice_gold-buy-coins')));
      await tester.pumpAndSettle();

      expect(
        find.text('Your balance is still updating. Try again in a moment.'),
        findsOneWidget,
      );
      expect(find.text('Confirm purchase'), findsNothing);
      expect(find.text('Coins - Small'), findsNothing, reason: 'not Packs');
      expect(
        find.byKey(const Key('store-item-dice_gold-buy-coins')),
        findsOneWidget,
      );
      // One sync from the purchase, one retry from the tap, and no second
      // purchase was started.
      expect(
        harness.transport.requestsFor('POST revenuecat/sync'),
        hasLength(2),
      );
      expect(harness.purchases.purchased, hasLength(1));
    });

    testWidgets('a pending sync that confirms on retry lets the now '
        'affordable price go to the confirm dialog', (tester) async {
      final harness = StoreHarness.create(
        script: wallets(
          [(900, 12), (900, 12), (2000, 12)],
          more: {
            'POST revenuecat/sync': [
              jsonResponse({'synced': false, 'reason': 'no_access'}),
              jsonResponse({'synced': true, 'grantedPurchases': 1}),
            ],
          },
        ),
      );
      await harness.wallet.refresh();
      await _pumpStore(tester, harness);
      await _openTab(tester, 'Packs');
      await tester.tap(
        find.byKey(const Key('store-offer-ludo_coins_small-buy')),
      );
      await tester.pumpAndSettle();
      expect(harness.iap.syncPending, isTrue);
      await _openTab(tester, 'Dice');

      await tester.tap(find.byKey(const Key('store-item-dice_gold-buy-coins')));
      await tester.pumpAndSettle();

      expect(harness.iap.syncPending, isFalse);
      expect(find.text('Buy Gold for 1,500 coins?'), findsOneWidget);
      expect(find.text('Coins - Small'), findsNothing);
    });

    testWidgets('the preview sheet price re-checks too and opens the '
        'confirm dialog when affordable', (tester) async {
      final harness = StoreHarness.create(
        script: wallets([(900, 12), (900, 12), (2000, 12)]),
      );
      await harness.wallet.refresh();
      await _pumpStore(tester, harness);

      await tester.tap(find.byKey(const Key('store-item-dice_gold-preview')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('store-item-dice_gold-buy-coins')).last,
      );
      await tester.pumpAndSettle();

      expect(find.byType(LudoThemePreviewSheet), findsNothing);
      expect(find.text('Buy Gold for 1,500 coins?'), findsOneWidget);
    });
  });
}
