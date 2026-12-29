// Task 30: the rewarded-ad funnel events, the raw UMP status hand-off to
// the consent gate, and the AdMob paid-event conversion for `ludo_ad_revenue`.
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_ads_config.dart';
import 'package:ludo/src/net/ludo_ads_service.dart';
import 'package:ludo/src/net/ludo_google_ads_sdk.dart';

import '../telemetry/ludo_analytics_test_support.dart';
import 'ludo_ads_test_support.dart';

LudoAdsConfig _config() =>
    LudoAdsConfig.resolve(isDebug: true, isAndroid: true);

void main() {
  test('startup consent refresh reports the raw UMP status', () async {
    final statuses = <LudoUmpStatus>[];
    final sdk = FakeRewardedAdSdk(ump: LudoUmpStatus.notRequired);
    final service = LudoAdsService(
      sdk: sdk,
      config: _config(),
      onUmpStatus: statuses.add,
    );

    await service.prepareConsent();

    expect(statuses, [LudoUmpStatus.notRequired]);
    expect(sdk.calls, ['consent(no form)'], reason: 'no form at startup');
  });

  test(
    'canRequestAds is never what the hook sees: an answered form is "obtained"',
    () async {
      final statuses = <LudoUmpStatus>[];
      final service = LudoAdsService(
        sdk: FakeRewardedAdSdk(
          consent: LudoConsentOutcome.canRequestAds,
          ump: LudoUmpStatus.obtained,
        ),
        config: _config(),
        onUmpStatus: statuses.add,
      );

      final result = await service.watch(rewardType: 'coins', ssvUserId: 'ssv');

      await Future<void>.delayed(Duration.zero);

      expect(result.status, LudoAdWatchStatus.earnedReward);
      expect(statuses, [LudoUmpStatus.obtained]);
    },
  );

  test('an unconfigured ads build runs no consent flow at all', () async {
    final statuses = <LudoUmpStatus>[];
    final service = LudoAdsService(
      sdk: FakeRewardedAdSdk(),
      config: LudoAdsConfig.disabled,
      onUmpStatus: statuses.add,
    );

    await service.prepareConsent();

    expect(statuses, isEmpty);
  });

  test('a throwing status hook never breaks the ad flow', () async {
    final analytics = RecordingAnalytics();
    final service = LudoAdsService(
      sdk: FakeRewardedAdSdk(),
      config: _config(),
      onUmpStatus: (_) => throw StateError('boom'),
      telemetry: telemetryInto(analytics),
    );

    final result = await service.watch(rewardType: 'coins', ssvUserId: 'ssv');

    expect(result.status, LudoAdWatchStatus.earnedReward);
  });

  test('a UMP status read that never returns cannot hold up the ad', () async {
    final statuses = <LudoUmpStatus>[];
    final service = LudoAdsService(
      sdk: _NeverStatusSdk(),
      config: _config(),
      onUmpStatus: statuses.add,
    );

    final result = await service
        .watch(rewardType: 'coins', ssvUserId: 'ssv')
        .timeout(const Duration(seconds: 2));

    expect(result.status, LudoAdWatchStatus.earnedReward);
    expect(statuses, isEmpty, reason: 'the status never arrived');
  });

  test('a status read that throws is reported as unknown', () async {
    final statuses = <LudoUmpStatus>[];
    final service = LudoAdsService(
      sdk: _ThrowingStatusSdk(),
      config: _config(),
      onUmpStatus: statuses.add,
    );

    await service.prepareConsent();

    expect(statuses, [LudoUmpStatus.unknown]);
  });

  test(
    'a watched and rewarded ad records requested, shown, completed',
    () async {
      final analytics = RecordingAnalytics();
      final statuses = <LudoUmpStatus>[];
      final service = LudoAdsService(
        sdk: FakeRewardedAdSdk(),
        config: _config(),
        onUmpStatus: statuses.add,
        telemetry: telemetryInto(analytics),
      );

      final result = await service.watch(
        rewardType: 'diamonds',
        ssvUserId: 'ssv-user',
      );

      await Future<void>.delayed(Duration.zero);

      expect(result.earned, isTrue);
      expect(statuses, [LudoUmpStatus.notRequired]);
      expect(analytics.logged, [
        ev('ludo_rewarded_ad_requested', {'placement': 'diamond'}),
        ev('ludo_rewarded_ad_shown', {'placement': 'diamond'}),
        ev('ludo_rewarded_ad_completed', {'placement': 'diamond'}),
      ]);
      for (final (_, params) in analytics.events) {
        expect(params.values.join(), isNot(contains('ssv-user')));
      }
    },
  );

  test('shown fires from the SDK shown callback, not before show()', () async {
    final analytics = RecordingAnalytics();
    final hold = Completer<void>();
    final ad = FakeRewardedAd()..hold = hold;
    final service = LudoAdsService(
      sdk: FakeRewardedAdSdk(ad: ad),
      config: _config(),
      telemetry: telemetryInto(analytics),
    );

    final pending = service.watch(rewardType: 'coins', ssvUserId: 'ssv');
    await Future<void>.delayed(Duration.zero);
    await Future<void>.delayed(Duration.zero);
    // The ad is on screen (callback fired) but not yet dismissed.
    expect(ad.showCalls, 1);
    expect(analytics.names, [
      'ludo_rewarded_ad_requested',
      'ludo_rewarded_ad_shown',
    ]);
    hold.complete();
    await pending;
  });

  test('an ad that fails to reach the screen records no shown', () async {
    final analytics = RecordingAnalytics();
    final ad = FakeRewardedAd(earnsReward: false)..failsToShow = true;
    final service = LudoAdsService(
      sdk: FakeRewardedAdSdk(ad: ad),
      config: _config(),
      telemetry: telemetryInto(analytics),
    );

    await service.watch(rewardType: 'coins', ssvUserId: 'ssv');

    expect(ad.showCalls, 1);
    expect(analytics.names, ['ludo_rewarded_ad_requested']);
  });

  test('a dismissed ad records no completion', () async {
    final analytics = RecordingAnalytics();
    final service = LudoAdsService(
      sdk: FakeRewardedAdSdk(ad: FakeRewardedAd(earnsReward: false)),
      config: _config(),
      telemetry: telemetryInto(analytics),
    );

    await service.watch(rewardType: 'coins', ssvUserId: 'ssv');

    expect(analytics.names, [
      'ludo_rewarded_ad_requested',
      'ludo_rewarded_ad_shown',
    ]);
  });

  test('declined consent reports the status and records no ad event', () async {
    final analytics = RecordingAnalytics();
    final statuses = <LudoUmpStatus>[];
    final service = LudoAdsService(
      sdk: FakeRewardedAdSdk(
        consent: LudoConsentOutcome.consentDeclined,
        ump: LudoUmpStatus.required,
      ),
      config: _config(),
      onUmpStatus: statuses.add,
      telemetry: telemetryInto(analytics),
    );

    final result = await service.watch(rewardType: 'coins', ssvUserId: 'ssv');

    await Future<void>.delayed(Duration.zero);

    expect(result.status, LudoAdWatchStatus.consentRequired);
    expect(statuses, [LudoUmpStatus.required]);
    expect(analytics.logged, isEmpty);
  });

  test('a failed load records the request but never a shown ad', () async {
    final analytics = RecordingAnalytics();
    final service = LudoAdsService(
      sdk: FakeRewardedAdSdk(hasAd: false),
      config: _config(),
      telemetry: telemetryInto(analytics),
    );

    await service.watch(rewardType: 'coins', ssvUserId: 'ssv');

    expect(analytics.names, ['ludo_rewarded_ad_requested']);
  });

  test('ludoAdPlacement maps wire reward types', () {
    expect(ludoAdPlacement('coins'), 'coin');
    expect(ludoAdPlacement('diamonds'), 'diamond');
    expect(ludoAdPlacement('gems'), 'other');
  });

  group('ludoPaidAdEvent (ludo_ad_revenue value)', () {
    test('converts micros to currency units', () {
      final event = ludoPaidAdEvent(
        valueMicros: 2500,
        currencyCode: 'usd',
        adSource: 'AdMob Network',
        adUnitId: 'ca-app-pub-1/2',
      )!;
      expect(event.value, closeTo(0.0025, 1e-12));
      expect(event.currency, 'USD');
      expect(event.adSource, 'AdMob Network');
    });

    test('zero, negative, non-finite or currency-less revenue is dropped', () {
      expect(ludoPaidAdEvent(valueMicros: 0, currencyCode: 'USD'), isNull);
      expect(ludoPaidAdEvent(valueMicros: -5, currencyCode: 'USD'), isNull);
      expect(
        ludoPaidAdEvent(valueMicros: double.nan, currencyCode: 'USD'),
        isNull,
      );
      expect(ludoPaidAdEvent(valueMicros: 100, currencyCode: ' '), isNull);
    });
  });
}

final class _ThrowingStatusSdk extends FakeRewardedAdSdk {
  @override
  Future<LudoUmpStatus> umpStatus() => throw StateError('no status');
}

final class _NeverStatusSdk extends FakeRewardedAdSdk {
  @override
  Future<LudoUmpStatus> umpStatus() => Completer<LudoUmpStatus>().future;
}
