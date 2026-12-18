// Task 30: purchase events. Exactly one revenue callback per real purchase,
// taken from the store's numeric price; none for cancel, restore or failure.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_purchases_gateway.dart';
import 'package:ludo/src/state/ludo_iap_state.dart';

import '../net/ludo_test_support.dart';
import '../telemetry/ludo_analytics_test_support.dart';
import 'ludo_store_test_support.dart';

const _pricedPackages = [
  LudoStorePackage(
    productId: 'ludo_coins_small',
    title: 'Coins',
    priceString: 'Rs 99.00',
    price: 99.0,
    currencyCode: 'inr',
  ),
  LudoStorePackage(
    productId: 'ludo_vortex_pass_monthly',
    title: 'Pass',
    priceString: 'Rs 299.00',
    price: 299.0,
    currencyCode: 'INR',
  ),
];

Map<String, List<LudoHttpResponse>> _syncOk() => {
  'POST revenuecat/sync': [
    jsonResponse({'synced': true, 'grantedPurchases': 1, 'subscription': null}),
  ],
};

void main() {
  test(
    'one purchase logs started + completed with the numeric price, once',
    () async {
      final analytics = RecordingAnalytics();
      final revenue = <(double, String)>[];
      final harness = StoreHarness.create(
        script: _syncOk(),
        purchases: FakePurchasesGateway(packages: _pricedPackages),
        telemetry: telemetryInto(analytics),
        onRevenue: ({required value, required currency}) =>
            revenue.add((value, currency)),
      );
      await harness.inventory.load();
      await harness.iap.load();

      final outcome = await harness.iap.buy(harness.iap.currencyOffers.single);

      expect(outcome, LudoIapOutcome.success);
      expect(analytics.logged, [
        ev('ludo_purchase_started', {'product_id': 'ludo_coins_small'}),
        ev('ludo_purchase_completed', {
          'product_id': 'ludo_coins_small',
          'value': 99.0,
          'currency': 'INR',
        }),
      ]);
      expect(revenue, [(99.0, 'INR')], reason: 'exactly one revenue callback');
    },
  );

  test('a sync retry after the purchase does not log revenue again', () async {
    final analytics = RecordingAnalytics();
    final revenue = <(double, String)>[];
    final harness = StoreHarness.create(
      script: {
        'POST revenuecat/sync': [
          jsonResponse({'synced': false, 'reason': 'revenuecat_unavailable'}),
          jsonResponse({'synced': true, 'grantedPurchases': 1}),
        ],
      },
      purchases: FakePurchasesGateway(packages: _pricedPackages),
      telemetry: telemetryInto(analytics),
      onRevenue: ({required value, required currency}) =>
          revenue.add((value, currency)),
    );
    await harness.inventory.load();
    await harness.iap.load();

    expect(
      await harness.iap.buy(harness.iap.currencyOffers.single),
      LudoIapOutcome.syncPending,
    );
    await harness.iap.load();

    expect(revenue, hasLength(1));
    expect(
      analytics.names.where((n) => n == 'ludo_purchase_completed'),
      hasLength(1),
    );
  });

  test('a cancelled sheet is not a failure and logs no revenue', () async {
    final analytics = RecordingAnalytics();
    final revenue = <(double, String)>[];
    final harness = StoreHarness.create(
      purchases: FakePurchasesGateway(
        packages: _pricedPackages,
        purchaseStatus: LudoStorePurchaseStatus.cancelled,
      ),
      telemetry: telemetryInto(analytics),
      onRevenue: ({required value, required currency}) =>
          revenue.add((value, currency)),
    );
    await harness.inventory.load();
    await harness.iap.load();

    await harness.iap.buy(harness.iap.currencyOffers.single);

    expect(analytics.names, ['ludo_purchase_started']);
    expect(revenue, isEmpty);
  });

  test('a failed purchase logs ludo_purchase_failed and no revenue', () async {
    final analytics = RecordingAnalytics();
    final revenue = <(double, String)>[];
    final harness = StoreHarness.create(
      purchases: FakePurchasesGateway(
        packages: _pricedPackages,
        purchaseStatus: LudoStorePurchaseStatus.failed,
      ),
      telemetry: telemetryInto(analytics),
      onRevenue: ({required value, required currency}) =>
          revenue.add((value, currency)),
    );
    await harness.inventory.load();
    await harness.iap.load();

    await harness.iap.buy(harness.iap.currencyOffers.single);

    expect(
      analytics.logged.last,
      ev('ludo_purchase_failed', {
        'product_id': 'ludo_coins_small',
        'reason': 'failed',
      }),
    );
    expect(revenue, isEmpty);
  });

  test('restore logs no purchase event and no revenue', () async {
    final analytics = RecordingAnalytics();
    final revenue = <(double, String)>[];
    final harness = StoreHarness.create(
      script: _syncOk(),
      purchases: FakePurchasesGateway(packages: _pricedPackages),
      telemetry: telemetryInto(analytics),
      onRevenue: ({required value, required currency}) =>
          revenue.add((value, currency)),
    );
    await harness.inventory.load();
    await harness.iap.load();

    await harness.iap.restore();

    expect(analytics.logged, isEmpty);
    expect(revenue, isEmpty);
  });

  test(
    'a store package with no numeric price logs the step, no revenue',
    () async {
      final analytics = RecordingAnalytics();
      final revenue = <(double, String)>[];
      final harness = StoreHarness.create(
        script: _syncOk(),
        telemetry: telemetryInto(analytics),
        onRevenue: ({required value, required currency}) =>
            revenue.add((value, currency)),
      );
      await harness.inventory.load();
      await harness.iap.load();

      await harness.iap.buy(harness.iap.currencyOffers.single);

      expect(
        analytics.logged.last,
        ev('ludo_purchase_completed', {'product_id': 'ludo_coins_small'}),
      );
      expect(revenue, isEmpty);
    },
  );

  test('a throwing revenue callback never breaks the purchase', () async {
    final harness = StoreHarness.create(
      script: _syncOk(),
      purchases: FakePurchasesGateway(packages: _pricedPackages),
      telemetry: telemetryInto(RecordingAnalytics()),
      onRevenue: ({required value, required currency}) =>
          throw StateError('boom'),
    );
    await harness.inventory.load();
    await harness.iap.load();

    expect(
      await harness.iap.buy(harness.iap.currencyOffers.single),
      LudoIapOutcome.success,
    );
  });
}
