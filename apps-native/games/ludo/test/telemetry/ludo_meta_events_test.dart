// Task 30: Meta App Events. Unconfigured builds never start the SDK; a
// configured build starts it only when allowed, in a fixed order, and stops
// logging when consent is withdrawn.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/telemetry/ludo_meta_events.dart';

import 'ludo_analytics_test_support.dart';

void main() {
  group('LudoMetaConfig', () {
    test('needs both a numeric app id and a client token', () {
      expect(const LudoMetaConfig().isConfigured, isFalse);
      expect(const LudoMetaConfig(appId: '1234567890').isConfigured, isFalse);
      expect(const LudoMetaConfig(clientToken: 'abcdef').isConfigured, isFalse);
      expect(
        const LudoMetaConfig(
          appId: 'not-a-number',
          clientToken: 'abcdef',
        ).isConfigured,
        isFalse,
      );
      expect(
        const LudoMetaConfig(
          appId: ' 1234567890 ',
          clientToken: ' abcdef ',
        ).isConfigured,
        isTrue,
      );
    });

    test('this test build has no Meta ids at all', () {
      expect(LudoMetaConfig.fromBuild.isConfigured, isFalse);
    });
  });

  group('createLudoMetaEvents', () {
    test('unset ids: null implementation, the SDK is never touched', () async {
      final client = FakeFacebookClient();
      final meta = createLudoMetaEvents(
        isAndroid: true,
        mayRun: true,
        client: client,
      );

      expect(meta, isA<NullMetaEvents>());
      expect(meta.isConfigured, isFalse);
      await meta.setAllowed(true);
      expect(await meta.logEvent('match_completed'), isFalse);
      expect(await meta.logPurchase(amount: 1, currency: 'INR'), isFalse);
      expect(client.calls, isEmpty);
    });

    test('only one id set: still the null implementation', () {
      final meta = createLudoMetaEvents(
        config: const LudoMetaConfig(appId: '1234567890'),
        isAndroid: true,
        mayRun: true,
        client: FakeFacebookClient(),
      );
      expect(meta, isA<NullMetaEvents>());
    });

    test('off Android, or when the build may not send, stays null', () {
      const config = LudoMetaConfig(appId: '1234567890', clientToken: 'abc');
      expect(
        createLudoMetaEvents(config: config, isAndroid: false, mayRun: true),
        isA<NullMetaEvents>(),
      );
      expect(
        createLudoMetaEvents(config: config, isAndroid: true, mayRun: false),
        isA<NullMetaEvents>(),
      );
      expect(
        createLudoMetaEvents(
          config: config,
          isAndroid: true,
          mayRun: true,
          client: FakeFacebookClient(),
        ),
        isA<FacebookLudoMetaEvents>(),
      );
    });
  });

  group('FacebookLudoMetaEvents', () {
    test('does nothing until it is allowed', () async {
      final client = FakeFacebookClient();
      final meta = FacebookLudoMetaEvents(client: client);

      expect(meta.isActive, isFalse);
      expect(await meta.logEvent('match_completed'), isFalse);
      await meta.setAllowed(false);
      expect(client.calls, isEmpty, reason: 'denied/unknown never starts it');
    });

    test('allowing starts the SDK in order and activates once', () async {
      final client = FakeFacebookClient();
      final meta = FacebookLudoMetaEvents(client: client);

      await meta.setAllowed(true);
      await meta.setAllowed(true);

      expect(client.calls, [
        'initializeSdk',
        'advertiserId:true',
        'autoLog:true',
        'activateApp',
      ]);
      expect(meta.isActive, isTrue);
      expect(
        await meta.logEvent('match_completed', parameters: {'mode': 'x'}),
        isTrue,
      );
      expect(client.loggedEvents.single.$1, 'match_completed');
      expect(client.loggedEvents.single.$2, {'mode': 'x'});
    });

    test('withdrawing stops logging and switches collection off', () async {
      final client = FakeFacebookClient();
      final meta = FacebookLudoMetaEvents(client: client);
      await meta.setAllowed(true);
      client.calls.clear();

      await meta.setAllowed(false);

      expect(client.calls, ['autoLog:false', 'advertiserId:false']);
      expect(meta.isActive, isFalse);
      expect(await meta.logEvent('match_completed'), isFalse);
      expect(await meta.logPurchase(amount: 9, currency: 'INR'), isFalse);

      // Allowing again does not re-initialize or re-activate.
      client.calls.clear();
      await meta.setAllowed(true);
      expect(client.calls, ['advertiserId:true', 'autoLog:true']);
      expect(meta.isActive, isTrue);
    });

    test('a failing SDK start never throws and leaves Meta inactive', () async {
      final client = FakeFacebookClient(failOn: 'initializeSdk');
      final meta = FacebookLudoMetaEvents(client: client);

      await meta.setAllowed(true);

      expect(meta.isActive, isFalse);
      expect(await meta.logEvent('match_completed'), isFalse);
      expect(client.calls, ['initializeSdk']);
    });

    test('a failing log call never throws', () async {
      final client = FakeFacebookClient(failOn: 'logEvent:match_completed');
      final meta = FacebookLudoMetaEvents(client: client);
      await meta.setAllowed(true);

      expect(await meta.logEvent('match_completed'), isFalse);
    });

    test('purchases need a valid amount and a 3-letter currency', () async {
      final client = FakeFacebookClient();
      final meta = FacebookLudoMetaEvents(client: client);
      await meta.setAllowed(true);

      expect(await meta.logPurchase(amount: -1, currency: 'INR'), isFalse);
      expect(await meta.logPurchase(amount: 9, currency: 'RUPEE'), isFalse);
      expect(await meta.logPurchase(amount: 99, currency: 'inr'), isTrue);
      expect(client.calls.last, 'logPurchase:99.0:INR');
    });
  });

  group('LudoMetaMirror', () {
    LudoMetaMirror mirrorFor(
      LudoMetaEvents meta,
      Set<String> marks, {
      bool purchase = false,
    }) => LudoMetaMirror(
      meta: meta,
      mirrorPurchase: purchase,
      alreadyMarked: (key) async => marks.contains(key),
      markOnce: (key) async {
        marks.add(key);
      },
    );

    Future<void> settle() => Future<void>.delayed(Duration.zero);

    test(
      'mirrors only match completion, tutorial and first rewarded ad',
      () async {
        final client = FakeFacebookClient();
        final meta = FacebookLudoMetaEvents(client: client);
        await meta.setAllowed(true);
        final marks = <String>{};
        final mirror = mirrorFor(meta, marks);

        mirror.onTelemetry('ludo_match_finished', {'mode': 'vs_computer'});
        mirror.onTelemetry('ludo_onboarding_completed', {});
        mirror.onTelemetry('ludo_rewarded_ad_completed', {'placement': 'coin'});
        mirror.onTelemetry('ludo_session_started', {'is_first_session': 1});
        mirror.onTelemetry('ludo_settings_changed', {'setting': 'sound'});
        await settle();

        expect(
          [for (final e in client.loggedEvents) e.$1],
          [
            'match_completed',
            'fb_mobile_tutorial_completion',
            'rewarded_ad_completed',
          ],
        );
        expect(client.loggedEvents.first.$2, {'mode': 'vs_computer'});
      },
    );

    test(
      'a quit (abandoned) match is never mirrored as match_completed',
      () async {
        final client = FakeFacebookClient();
        final meta = FacebookLudoMetaEvents(client: client);
        await meta.setAllowed(true);
        final mirror = mirrorFor(meta, <String>{});

        mirror.onTelemetry('ludo_match_finished', {
          'mode': 'online',
          'result': 'abandoned',
        });
        await settle();
        expect(client.loggedEvents, isEmpty);

        mirror.onTelemetry('ludo_match_finished', {
          'mode': 'online',
          'result': 'win',
        });
        await settle();
        expect(
          [for (final e in client.loggedEvents) e.$1],
          ['match_completed'],
        );
      },
    );

    test('the first-rewarded-ad event fires once per install', () async {
      final client = FakeFacebookClient();
      final meta = FacebookLudoMetaEvents(client: client);
      await meta.setAllowed(true);
      final marks = <String>{};
      final mirror = mirrorFor(meta, marks);

      mirror.onTelemetry('ludo_rewarded_ad_completed', {'placement': 'coin'});
      await settle();
      mirror.onTelemetry('ludo_rewarded_ad_completed', {
        'placement': 'diamond',
      });
      await settle();

      expect(
        client.loggedEvents.where((e) => e.$1 == 'rewarded_ad_completed'),
        hasLength(1),
      );
    });

    test(
      'nothing reaches Meta, or is marked, while Meta is not allowed',
      () async {
        final client = FakeFacebookClient();
        final meta = FacebookLudoMetaEvents(client: client);
        final marks = <String>{};
        final mirror = mirrorFor(meta, marks);

        mirror.onTelemetry('ludo_match_finished', {'mode': 'vs_computer'});
        mirror.onTelemetry('ludo_rewarded_ad_completed', {'placement': 'coin'});
        await settle();

        expect(client.calls, isEmpty);
        expect(marks, isEmpty, reason: 'retried once consent allows it');
      },
    );

    test('the explicit purchase mirror is off by default', () async {
      final client = FakeFacebookClient();
      final meta = FacebookLudoMetaEvents(client: client);
      await meta.setAllowed(true);

      mirrorFor(meta, {}).onPurchase(value: 99, currency: 'INR');
      await settle();
      expect(client.calls.where((c) => c.startsWith('logPurchase')), isEmpty);

      mirrorFor(
        meta,
        {},
        purchase: true,
      ).onPurchase(value: 99, currency: 'INR');
      await settle();
      expect(
        client.calls.where((c) => c.startsWith('logPurchase')),
        hasLength(1),
      );
    });
  });
}
