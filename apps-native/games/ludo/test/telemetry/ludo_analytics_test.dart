// Task 30: the analytics seam. Every reused and new event reaches the service
// under its exact name and parameter set, the null implementation absorbs
// everything, a throwing Firebase never propagates, and no event can carry a
// key outside its registered allow-list.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/telemetry/ludo_analytics.dart';
import 'package:ludo/src/telemetry/ludo_analytics_events.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:platform_core/platform_core.dart';

import 'ludo_analytics_test_support.dart';

/// Calls every `LudoTelemetry` method once, with realistic values.
void emitEveryEvent(LudoTelemetry telemetry) {
  telemetry.onboardingCompleted();
  telemetry.onboardingSkipped();
  telemetry.matchStarted(
    variant: LudoMatchVariant.vsComputer,
    ruleset: 'quick',
    seatCount: 2,
  );
  telemetry.matchFinished(
    variant: LudoMatchVariant.vsComputer,
    ruleset: 'quick',
    winnerSeat: 0,
    duration: const Duration(minutes: 4, seconds: 30),
    result: 'win',
  );
  telemetry.turnTimedOut(seatIndex: 2);
  telemetry.settingsChanged(toggle: 'sound');
  telemetry.roomCreated(mode: 'classic', seatTarget: 4);
  telemetry.roomJoined(mode: 'classic', seatTarget: 4);
  telemetry.matchmakingStarted(mode: 'quick', seatTarget: 2);
  telemetry.matchmakingMatched(
    mode: 'quick',
    seatCount: 2,
    searchDuration: const Duration(seconds: 7),
  );
  telemetry.sessionStarted(isFirstSession: true);
  telemetry.tutorialStepCompleted(step: 'roll_to_exit');
  telemetry.firstSessionStep(step: 'home_reached');
  telemetry.rewardedAdRequested(placement: 'coin');
  telemetry.rewardedAdShown(placement: 'coin');
  telemetry.rewardedAdCompleted(placement: 'diamond');
  telemetry.purchaseStarted(productId: 'ludo_coins_small');
  telemetry.purchaseCompleted(
    productId: 'ludo_coins_small',
    value: 99.0,
    currency: 'INR',
  );
  telemetry.purchaseFailed(productId: 'ludo_coins_small', reason: 'failed');
}

void main() {
  group('LudoAnalyticsTelemetrySink', () {
    test(
      'forwards each reused and new event with its exact name and params',
      () {
        final analytics = RecordingAnalytics();
        emitEveryEvent(telemetryInto(analytics));

        expect(analytics.logged, [
          ev('ludo_onboarding_completed', {}),
          ev('ludo_onboarding_skipped', {}),
          ev('ludo_match_started', {
            'mode': 'vs_computer',
            'ruleset': 'quick',
            'seat_count': 2,
          }),
          ev('ludo_match_finished', {
            'mode': 'vs_computer',
            'ruleset': 'quick',
            'result': 'win',
            'duration_seconds': 270,
          }),
          ev('ludo_turn_timed_out', {'reason': 'timeout'}),
          ev('ludo_settings_changed', {'setting': 'sound'}),
          ev('ludo_room_created', {'ruleset': 'classic', 'seat_target': 4}),
          ev('ludo_room_joined', {'ruleset': 'classic', 'seat_target': 4}),
          ev('ludo_matchmaking_started', {
            'ruleset': 'quick',
            'seat_target': 2,
          }),
          ev('ludo_matchmaking_matched', {
            'ruleset': 'quick',
            'seat_count': 2,
            'search_seconds': 7,
          }),
          ev('ludo_session_started', {'is_first_session': 1}),
          ev('ludo_tutorial_step_completed', {'step': 'roll_to_exit'}),
          ev('ludo_first_session_step', {'step': 'home_reached'}),
          ev('ludo_rewarded_ad_requested', {'placement': 'coin'}),
          ev('ludo_rewarded_ad_shown', {'placement': 'coin'}),
          ev('ludo_rewarded_ad_completed', {'placement': 'diamond'}),
          ev('ludo_purchase_started', {'product_id': 'ludo_coins_small'}),
          ev('ludo_purchase_completed', {
            'product_id': 'ludo_coins_small',
            'value': 99.0,
            'currency': 'INR',
          }),
          ev('ludo_purchase_failed', {
            'product_id': 'ludo_coins_small',
            'reason': 'failed',
          }),
        ]);
      },
    );

    test('every emitted event is registered and carries only allowed keys', () {
      final analytics = RecordingAnalytics();
      emitEveryEvent(telemetryInto(analytics));

      expect(analytics.logged, isNotEmpty);
      for (final (name, params) in analytics.events) {
        final allowed = ludoAnalyticsEvents[name];
        expect(allowed, isNotNull, reason: '$name is not in the registry');
        expect(
          params.keys,
          everyElement(isIn(allowed!)),
          reason: '$name carries a key outside its allow-list',
        );
        for (final value in params.values) {
          expect(
            value is String || value is num,
            isTrue,
            reason: '$name has a non string/number value: $value',
          );
        }
      }
    });

    test('a purchase completed without a store price carries no amount', () {
      final analytics = RecordingAnalytics();
      telemetryInto(analytics).purchaseCompleted(productId: 'ludo_coins_small');

      expect(
        analytics.logged.single,
        ev('ludo_purchase_completed', {'product_id': 'ludo_coins_small'}),
      );
    });

    test('unregistered events and PII-looking keys never leave the sink', () {
      final analytics = RecordingAnalytics();
      final sink = LudoAnalyticsTelemetrySink(analytics);
      final context = analyticsTestContext();
      TelemetryRecorder(
          context: context,
          clock: FixedClock(DateTime.utc(2026)),
          sink: sink,
        )
        ..record('some_other_event', fields: {'reason': 'x'})
        ..record(
          'ludo_purchase_completed',
          fields: {
            'product_id': 'ludo_coins_small',
            'email': 'player@example.com',
            'token': 'secret',
            'display_name': 'A Player',
            'account_id': 'uid-123',
            'caption': 'free text',
          },
        );

      expect(analytics.logged, hasLength(1));
      final (name, params) = analytics.events.single;
      expect(name, 'ludo_purchase_completed');
      expect(params, {'product_id': 'ludo_coins_small'});
    });

    test('a throwing target never propagates to the telemetry caller', () {
      final sink = LudoAnalyticsTelemetrySink(_ThrowingAnalytics());
      final telemetry = LudoTelemetry(
        context: analyticsTestContext(),
        sink: sink,
      );

      expect(() => emitEveryEvent(telemetry), returnsNormally);
    });
  });

  group('the event registry', () {
    test('stays within the taxonomy and Firebase limits', () {
      expect(ludoAnalyticsEvents.length, lessThanOrEqualTo(24));
      for (final entry in ludoAnalyticsEvents.entries) {
        expect(entry.key.length, lessThanOrEqualTo(ludoMaxEventNameLength));
        expect(entry.key, matches(RegExp(r'^[a-z][a-z0-9_]*$')));
        expect(entry.value.length, lessThanOrEqualTo(ludoMaxEventParams));
        for (final key in entry.value) {
          expect(key, matches(RegExp(r'^[a-z][a-z0-9_]*$')));
        }
      }
    });

    test(
      'custom events use the ludo_ prefix and no reserved Firebase name',
      () {
        const standard = {ludoStandardPurchaseEvent};
        const reserved = {
          'first_open',
          'session_start',
          'in_app_purchase',
          'app_remove',
          'os_update',
          'app_update',
          'screen_view',
          'user_engagement',
          'app_clear_data',
          'notification_open',
        };
        for (final name in ludoAnalyticsEvents.keys) {
          if (standard.contains(name)) continue;
          expect(name, startsWith('ludo_'));
          expect(reserved, isNot(contains(name)));
        }
      },
    );

    test('no registered parameter key can carry identity or free text', () {
      const forbidden = {
        'email',
        'name',
        'display_name',
        'user_id',
        'uid',
        'firebase_uid',
        'token',
        'access_token',
        'refresh_token',
        'account_id',
        'room_code',
        'ticket_id',
        'match_id',
        'caption',
        'free_text',
        'photo',
      };
      for (final entry in ludoAnalyticsEvents.entries) {
        for (final key in entry.value) {
          expect(forbidden, isNot(contains(key)), reason: '${entry.key}.$key');
        }
      }
      expect(ludoAllowedUserProperties, {
        'install_source',
        'install_campaign',
        'install_content',
      });
      for (final name in ludoAllowedUserProperties) {
        expect(name.length, lessThanOrEqualTo(ludoMaxUserPropertyNameLength));
      }
    });

    test('sanitizeLudoEvent drops unknown events and keys, fixes types', () {
      expect(sanitizeLudoEvent('not_registered', {'step': 'x'}), isNull);
      expect(
        sanitizeLudoEvent('ludo_session_started', {
          'is_first_session': true,
          'email': 'a@b.c',
        }),
        {'is_first_session': 1},
      );
      final long = 'x' * 300;
      expect(
        sanitizeLudoEvent('ludo_first_session_step', {'step': long})!['step'],
        hasLength(ludoMaxParamValueLength),
      );
      expect(
        sanitizeLudoEvent('ludo_purchase_completed', {
          'value': double.nan,
          'product_id': 'p',
          'currency': <String>['not a scalar'],
        }),
        {'product_id': 'p'},
      );
    });
  });

  group('NullLudoAnalytics', () {
    test('absorbs every call without throwing', () async {
      const analytics = NullLudoAnalytics();
      await analytics.logEvent('ludo_session_started', {'is_first_session': 1});
      await analytics.logAdRevenue(
        value: 0.01,
        currency: 'USD',
        adPlatform: 'admob',
        adFormat: 'rewarded',
      );
      await analytics.logPurchase(value: 1, currency: 'USD');
      await analytics.setUserProperty('install_source', 'facebook');
      await analytics.setConsent(adRelatedGranted: true);
      await analytics.setCollectionEnabled(true);
    });

    test('createLudoAnalytics picks Firebase only when it can send', () {
      final client = FakeFirebaseClient();
      expect(
        createLudoAnalytics(firebaseAvailable: false, isAndroid: true),
        isA<NullLudoAnalytics>(),
      );
      expect(
        createLudoAnalytics(
          firebaseAvailable: true,
          isAndroid: false,
          client: client,
        ),
        isA<NullLudoAnalytics>(),
        reason: 'iOS behaviour is unchanged: no analytics is sent there',
      );
      expect(
        createLudoAnalytics(
          firebaseAvailable: true,
          isAndroid: true,
          client: client,
        ),
        isA<FirebaseLudoAnalytics>(),
      );
    });

    test('a debug build may not send without the debug switch', () {
      expect(
        ludoMaySendAnalytics(isDebug: true, debugOverride: false),
        isFalse,
      );
      expect(ludoMaySendAnalytics(isDebug: true, debugOverride: true), isTrue);
      expect(
        ludoMaySendAnalytics(isDebug: false, debugOverride: false),
        isTrue,
      );
    });
  });

  group('FirebaseLudoAnalytics', () {
    test('delegates registered events, with sanitized params', () async {
      final client = FakeFirebaseClient();
      final analytics = FirebaseLudoAnalytics(client: client);

      await analytics.logEvent('ludo_first_session_step', {
        'step': 'first_roll',
        'email': 'player@example.com',
      });
      await analytics.logEvent('not_registered', {'step': 'x'});

      expect(client.loggedEvents, hasLength(1));
      expect(client.loggedEvents.single.$1, 'ludo_first_session_step');
      expect(client.loggedEvents.single.$2, {'step': 'first_roll'});
    });

    test(
      'only the install user properties can be set, values clipped',
      () async {
        final client = FakeFirebaseClient();
        final analytics = FirebaseLudoAnalytics(client: client);

        await analytics.setUserProperty('install_source', 'facebook');
        await analytics.setUserProperty('install_content', 'c' * 80);
        await analytics.setUserProperty('email', 'player@example.com');
        await analytics.setUserProperty('user_id', 'uid-1');

        expect(client.userProperties.keys, {
          'install_source',
          'install_content',
        });
        expect(client.userProperties['install_content'], hasLength(36));
      },
    );

    test('ad revenue needs a finite value and a currency', () async {
      final client = FakeFirebaseClient();
      final analytics = FirebaseLudoAnalytics(client: client);

      await analytics.logAdRevenue(
        value: double.nan,
        currency: 'USD',
        adPlatform: 'admob',
        adFormat: 'rewarded',
      );
      await analytics.logAdRevenue(
        value: 0.002,
        currency: '',
        adPlatform: 'admob',
        adFormat: 'rewarded',
      );
      expect(client.calls, isEmpty);

      await analytics.logAdRevenue(
        value: 0.002,
        currency: 'usd',
        adPlatform: 'admob',
        adFormat: 'rewarded',
      );
      expect(client.calls, ['logEvent']);
      expect(client.loggedEvents.single.$1, 'ludo_ad_revenue');
      expect(client.loggedEvents.single.$2, {
        'value': 0.002,
        'currency': 'USD',
        'ad_platform': 'admob',
        'ad_format': 'rewarded',
      });
    });

    test('the revenue event is never named ad_impression', () {
      expect(ludoAdRevenueEvent, 'ludo_ad_revenue');
      expect(ludoAnalyticsEvents, isNot(contains('ad_impression')));
      expect(
        sanitizeLudoEvent('ad_impression', {'value': 1, 'currency': 'USD'}),
        isNull,
      );
    });

    test(
      'consent: denied grants nothing ad-related, analytics stays on',
      () async {
        final client = FakeFirebaseClient();
        final analytics = FirebaseLudoAnalytics(client: client);

        await analytics.setConsent(adRelatedGranted: false);
        await analytics.setConsent(adRelatedGranted: true);

        expect(client.consents, [
          {
            'ad_storage': false,
            'ad_user_data': false,
            'ad_personalization': false,
            'analytics_storage': true,
          },
          {
            'ad_storage': true,
            'ad_user_data': true,
            'ad_personalization': false,
            'analytics_storage': true,
          },
        ]);
      },
    );

    for (final mode in ['sync', 'async']) {
      test('a $mode-throwing Firebase never propagates an exception', () async {
        final client = FakeFirebaseClient(
          throwSync: mode == 'sync',
          throwAsync: mode == 'async',
        );
        final analytics = FirebaseLudoAnalytics(client: client);

        await analytics.logEvent('ludo_session_started', {
          'is_first_session': 1,
        });
        await analytics.logAdRevenue(
          value: 0.01,
          currency: 'USD',
          adPlatform: 'admob',
          adFormat: 'rewarded',
        );
        await analytics.logPurchase(value: 1, currency: 'USD');
        await analytics.setUserProperty('install_source', 'facebook');
        await analytics.setConsent(adRelatedGranted: true);
        await analytics.setCollectionEnabled(false);

        expect(client.calls, hasLength(6), reason: 'every call was attempted');
      });
    }
  });

  group('LudoAnalyticsHub', () {
    test('buffers until activated, then replays in order', () async {
      final hub = LudoAnalyticsHub();
      final target = RecordingAnalytics();

      await hub.logEvent('ludo_session_started', {'is_first_session': 1});
      await hub.logEvent('ludo_first_session_step', {'step': 'home_reached'});
      expect(target.logged, isEmpty);

      hub.activate(target);
      await Future<void>.delayed(Duration.zero);
      expect(target.names, ['ludo_session_started', 'ludo_first_session_step']);

      await hub.logEvent('ludo_onboarding_completed');
      expect(target.names.last, 'ludo_onboarding_completed');
    });

    test('activating the null implementation discards the buffer', () async {
      final hub = LudoAnalyticsHub();
      await hub.logEvent('ludo_session_started');
      hub.activate(const NullLudoAnalytics());
      final later = RecordingAnalytics();
      hub.activate(later);
      await Future<void>.delayed(Duration.zero);
      expect(later.events, isEmpty);
    });

    test('the buffer is bounded', () async {
      final hub = LudoAnalyticsHub();
      for (var i = 0; i < 200; i++) {
        await hub.logEvent('ludo_session_started');
      }
      final target = RecordingAnalytics();
      hub.activate(target);
      await Future<void>.delayed(Duration.zero);
      expect(target.events.length, lessThanOrEqualTo(50));
    });

    test('a throwing target never propagates through the hub', () async {
      final hub = LudoAnalyticsHub()..activate(_ThrowingAnalytics());
      await hub.logEvent('ludo_session_started');
      await hub.setConsent(adRelatedGranted: true);
    });
  });

  test('LudoTelemetry defaults to a fresh in-memory sink per instance', () {
    final a = LudoTelemetry();
    final b = LudoTelemetry();
    expect(a.sink, isA<MemoryTelemetrySink>());
    expect(identical(a.sink, b.sink), isFalse);
  });
}

final class _ThrowingAnalytics implements LudoAnalytics {
  @override
  Future<void> logEvent(
    String name, [
    Map<String, Object?> params = const {},
  ]) => throw StateError('boom');

  @override
  Future<void> logAdRevenue({
    required double value,
    required String currency,
    required String adPlatform,
    required String adFormat,
    String? adSource,
    String? adUnitName,
  }) => throw StateError('boom');

  @override
  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  }) => throw StateError('boom');

  @override
  Future<void> setUserProperty(String name, String? value) =>
      throw StateError('boom');

  @override
  Future<void> setConsent({required bool adRelatedGranted}) =>
      throw StateError('boom');

  @override
  Future<void> setCollectionEnabled(bool enabled) => throw StateError('boom');
}
