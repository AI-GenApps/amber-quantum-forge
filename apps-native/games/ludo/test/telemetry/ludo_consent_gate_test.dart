// Task 30: the consent gate. Nothing ad-related may start until UMP says no
// consent is required; "answered" (obtained) is NOT permission, because UMP
// also reports canRequestAds for a player who refused. A later change away
// from notRequired closes the gate again.
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:google_mobile_ads/google_mobile_ads.dart' show ConsentStatus;
import 'package:ludo/src/net/ludo_ads_config.dart';
import 'package:ludo/src/net/ludo_ads_service.dart';
import 'package:ludo/src/net/ludo_google_ads_sdk.dart' show ludoUmpStatusFrom;
import 'package:ludo/src/telemetry/ludo_consent_gate.dart';
import 'package:ludo/src/telemetry/ludo_meta_events.dart';

import '../net/ludo_ads_test_support.dart';
import 'ludo_analytics_test_support.dart';

Future<void> settle() => Future<void>.delayed(Duration.zero);

void main() {
  test(
    'starts unknown: nothing is allowed and consumers are told so',
    () async {
      final analytics = RecordingAnalytics();
      final client = FakeFacebookClient();
      final meta = FacebookLudoMetaEvents(client: client);
      final gate = LudoAdConsentGate();

      gate.attach(analytics: analytics, meta: meta);
      await gate.analyticsSettled;

      expect(gate.state, LudoAdConsent.unknown);
      expect(gate.adsAllowed, isFalse);
      expect(analytics.consent, [false]);
      expect(client.calls, isEmpty, reason: 'the Meta SDK is never started');
      expect(meta.isActive, isFalse);
    },
  );

  group('UMP ConsentStatus -> gate (real status values)', () {
    for (final (status, opens) in [
      (ConsentStatus.notRequired, true),
      (ConsentStatus.obtained, false),
      (ConsentStatus.required, false),
      (ConsentStatus.unknown, false),
    ]) {
      test(
        '${status.name} ${opens ? 'opens' : 'keeps closed'} the gate',
        () async {
          final analytics = RecordingAnalytics();
          final client = FakeFacebookClient();
          final gate = LudoAdConsentGate()
            ..attach(
              analytics: analytics,
              meta: FacebookLudoMetaEvents(client: client),
            );

          gate.onUmpStatus(ludoUmpStatusFrom(status));
          await gate.analyticsSettled;
          await gate.metaSettled;

          expect(gate.adsAllowed, opens);
          expect(analytics.consent.last, opens);
          expect(client.calls.contains('initializeSdk'), opens);
          expect(client.calls.contains('activateApp'), opens);
        },
      );
    }
  });

  test(
    'answered and refused: ads may be requested but the gate stays closed',
    () async {
      // The ads side: UMP says canRequestAds (a completed form), so the ad
      // may be requested. The analytics side: the raw status is "obtained".
      final analytics = RecordingAnalytics();
      final client = FakeFacebookClient();
      final gate = LudoAdConsentGate()
        ..attach(
          analytics: analytics,
          meta: FacebookLudoMetaEvents(client: client),
        );
      final sdk = FakeRewardedAdSdk(
        consent: LudoConsentOutcome.canRequestAds,
        ump: LudoUmpStatus.obtained,
      );
      final service = LudoAdsService(
        sdk: sdk,
        config: LudoAdsConfig.resolve(isDebug: true, isAndroid: true),
        onUmpStatus: gate.onUmpStatus,
      );

      final result = await service.watch(rewardType: 'coins', ssvUserId: 'u');
      await settle(); // the status read is not awaited by the ad flow
      await gate.analyticsSettled;
      await gate.metaSettled;

      expect(result.earned, isTrue, reason: 'ads may be requested');
      expect(gate.adsAllowed, isFalse);
      expect(analytics.consent.every((granted) => !granted), isTrue);
      expect(client.calls, isEmpty);
    },
  );

  test('a status that arrived before attach still takes effect', () async {
    final analytics = RecordingAnalytics();
    final client = FakeFacebookClient();
    final gate = LudoAdConsentGate()..onUmpStatus(LudoUmpStatus.notRequired);
    gate.attach(
      analytics: analytics,
      meta: FacebookLudoMetaEvents(client: client),
    );
    await gate.analyticsSettled;
    await gate.metaSettled;

    expect(analytics.consent.last, isTrue);
    expect(client.calls, contains('initializeSdk'));
  });

  test('a later change away from notRequired revokes consent and switches Meta off', () async {
    final analytics = RecordingAnalytics();
    final client = FakeFacebookClient();
    final meta = FacebookLudoMetaEvents(client: client);
    final gate = LudoAdConsentGate()..attach(analytics: analytics, meta: meta);
    gate.onUmpStatus(LudoUmpStatus.notRequired);
    await gate.analyticsSettled;
    await gate.metaSettled;
    expect(meta.isActive, isTrue);

    gate.onUmpStatus(LudoUmpStatus.obtained);
    await gate.analyticsSettled;
    await gate.metaSettled;

    expect(gate.state, LudoAdConsent.denied);
    expect(analytics.consent.last, isFalse);
    expect(meta.isActive, isFalse);
    expect(
      client.calls,
      containsAllInOrder(['autoLog:false', 'advertiserId:false']),
    );
    expect(await meta.logEvent('match_completed'), isFalse);
  });

  test('an unreadable (unknown) status after allow closes the gate', () async {
    final analytics = RecordingAnalytics();
    final gate = LudoAdConsentGate()..attach(analytics: analytics);
    gate.onUmpStatus(LudoUmpStatus.notRequired);
    gate.onUmpStatus(LudoUmpStatus.unknown);
    await gate.analyticsSettled;

    expect(gate.state, LudoAdConsent.denied);
    expect(analytics.consent.last, isFalse);
  });

  test('whenAllowed runs only once UMP says notRequired, once', () async {
    final gate = LudoAdConsentGate();
    var runs = 0;
    gate.whenAllowed(() => runs++);

    gate.onUmpStatus(LudoUmpStatus.obtained);
    await settle();
    expect(runs, 0);

    gate.onUmpStatus(LudoUmpStatus.notRequired);
    await settle();
    expect(runs, 1);

    gate.onUmpStatus(LudoUmpStatus.required);
    gate.onUmpStatus(LudoUmpStatus.notRequired);
    await settle();
    expect(runs, 1, reason: 'a registered action runs once');

    gate.whenAllowed(() => runs++);
    await settle();
    expect(runs, 2, reason: 'registered while allowed: runs immediately');
  });

  test('a fast deny then allow is applied in order, never reordered', () async {
    final analytics = _DelayedConsentAnalytics();
    final gate = LudoAdConsentGate()..attach(analytics: analytics);
    gate.onUmpStatus(LudoUmpStatus.notRequired); // allow
    gate.onUmpStatus(LudoUmpStatus.obtained); // deny
    gate.onUmpStatus(LudoUmpStatus.notRequired); // allow again

    // The calls are held: nothing may overtake an earlier, slower one.
    await settle();
    expect(analytics.started, [false], reason: 'one call at a time');
    analytics.release(0);
    await settle();
    expect(analytics.started, [false, true]);
    analytics.release(1);
    await settle();
    expect(analytics.started, [false, true, false]);
    analytics.release(2);
    await settle();
    expect(analytics.started, [false, true, false, true]);
    analytics.release(3);
    await gate.analyticsSettled;

    expect(analytics.applied, [false, true, false, true]);
    expect(analytics.applied.last, isTrue, reason: 'the last decision wins');
  });

  test('a consent call that never returns does not block a later denial, and '
      'the late allow does not win', () async {
    final analytics = _HangingFirstCallAnalytics();
    final gate = LudoAdConsentGate(
      consentCallTimeout: const Duration(milliseconds: 30),
    )..attach(analytics: analytics); // call 0: deny (completes)
    await gate.analyticsSettled;

    gate.onUmpStatus(LudoUmpStatus.notRequired); // call 1: allow, hangs
    gate.onUmpStatus(LudoUmpStatus.obtained); // deny, must not wait forever
    await gate.analyticsSettled;

    expect(analytics.sent, [false, true, false], reason: 'the deny went out');
    expect(analytics.hung, isNotNull);

    // The stuck allow finally returns: the latest wish (deny) is re-sent so
    // it cannot be overtaken.
    analytics.hung!.complete();
    await Future<void>.delayed(const Duration(milliseconds: 20));
    await gate.analyticsSettled;

    expect(analytics.sent, [false, true, false, false]);
    expect(analytics.sent.last, isFalse);
    expect(gate.adsAllowed, isFalse);
  });

  test('a late allow with no newer change is not re-sent', () async {
    final analytics = _HangingFirstCallAnalytics();
    final gate = LudoAdConsentGate(
      consentCallTimeout: const Duration(milliseconds: 30),
    )..attach(analytics: analytics);
    await gate.analyticsSettled;
    gate.onUmpStatus(LudoUmpStatus.notRequired);
    await gate.analyticsSettled; // times out
    analytics.hung!.complete();
    await Future<void>.delayed(const Duration(milliseconds: 20));

    expect(analytics.sent, [false, true]);
  });

  test('a Meta start that never returns does not block a later denial, and '
      'the late start enables nothing', () async {
    final hold = Completer<void>();
    final client = FakeFacebookClient(holdInit: hold);
    final meta = FacebookLudoMetaEvents(client: client);

    final allow = meta.setAllowed(true); // stuck inside initializeSdk
    await Future<void>.delayed(Duration.zero);
    await meta.setAllowed(false).timeout(const Duration(seconds: 2));
    expect(meta.isActive, isFalse);

    hold.complete(); // the late start returns
    await allow;
    await Future<void>.delayed(Duration.zero);

    expect(meta.isActive, isFalse);
    expect(
      client.calls,
      everyElement(
        isNot(anyOf('advertiserId:true', 'autoLog:true', 'activateApp')),
      ),
      reason: 'a late allow must not enable collection after a newer deny',
    );
  });

  test('a later allow after a stuck start still works', () async {
    final hold = Completer<void>();
    final client = FakeFacebookClient(holdInit: hold);
    final meta = FacebookLudoMetaEvents(client: client);

    final first = meta.setAllowed(true);
    await Future<void>.delayed(Duration.zero);
    await meta.setAllowed(false);
    final second = meta.setAllowed(true);
    hold.complete();
    await Future.wait([first, second]);

    expect(meta.isActive, isTrue);
    expect(client.calls.where((c) => c == 'initializeSdk'), hasLength(1));
    expect(client.calls.where((c) => c == 'activateApp'), hasLength(1));
  });

  test('a throwing consumer never breaks the gate', () async {
    final gate = LudoAdConsentGate()
      ..attach(analytics: RecordingAnalytics(), meta: _ThrowingMeta());
    expect(() => gate.onUmpStatus(LudoUmpStatus.notRequired), returnsNormally);
    await gate.analyticsSettled;
    await gate.metaSettled;
  });
}

/// A consent consumer whose every call stays pending until released, in the
/// order the calls were started.
final class _DelayedConsentAnalytics extends RecordingAnalytics {
  final started = <bool>[];
  final applied = <bool>[];
  final _gates = <Completer<void>>[];

  void release(int index) => _gates[index].complete();

  @override
  Future<void> setConsent({required bool adRelatedGranted}) async {
    started.add(adRelatedGranted);
    final gate = Completer<void>();
    _gates.add(gate);
    await gate.future;
    applied.add(adRelatedGranted);
  }
}

final class _ThrowingMeta implements LudoMetaEvents {
  @override
  bool get isActive => false;

  @override
  bool get isConfigured => true;

  @override
  Future<bool> logEvent(String name, {Map<String, Object>? parameters}) =>
      throw StateError('boom');

  @override
  Future<bool> logPurchase({
    required double amount,
    required String currency,
  }) => throw StateError('boom');

  @override
  Future<void> setAllowed(bool allowed) => throw StateError('boom');
}

/// Records every consent call; the second call (the first allow) never
/// returns until [hung] is completed.
final class _HangingFirstCallAnalytics extends RecordingAnalytics {
  final sent = <bool>[];
  Completer<void>? hung;

  @override
  Future<void> setConsent({required bool adRelatedGranted}) {
    sent.add(adRelatedGranted);
    if (sent.length == 2) {
      hung = Completer<void>();
      return hung!.future;
    }
    return Future<void>.value();
  }
}
