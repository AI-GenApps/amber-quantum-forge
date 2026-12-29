// Task 30: the startup wiring. Debug builds never send, Firebase-less builds
// stay inert, the first-session funnel fires once, and the install referrer is
// read only after the consent gate allows ads.
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_ads_service.dart';
import 'package:ludo/src/telemetry/ludo_analytics.dart';
import 'package:ludo/src/telemetry/ludo_analytics_runtime.dart';
import 'package:ludo/src/telemetry/ludo_analytics_state.dart';
import 'package:ludo/src/telemetry/ludo_consent_gate.dart';
import 'package:ludo/src/telemetry/ludo_install_referrer.dart';
import 'package:ludo/src/telemetry/ludo_meta_events.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:platform_core/platform_core.dart';

import 'ludo_analytics_test_support.dart';

Future<void> settle() async {
  for (var i = 0; i < 4; i++) {
    await Future<void>.delayed(Duration.zero);
  }
}

LudoAnalyticsRuntime _runtime(LudoAnalyticsHub hub, LudoAdConsentGate gate) =>
    LudoAnalyticsRuntime(hub: hub, gate: gate);

void main() {
  late LudoAnalyticsHub hub;
  late LudoAdConsentGate gate;
  late LudoAnalyticsRuntime runtime;
  late TelemetrySink Function() originalFactory;

  setUp(() {
    hub = LudoAnalyticsHub();
    gate = LudoAdConsentGate();
    runtime = _runtime(hub, gate);
    originalFactory = LudoTelemetry.defaultSinkFactory;
    runtime.installTelemetrySink();
  });

  tearDown(() => LudoTelemetry.defaultSinkFactory = originalFactory);

  test(
    'a debug build without the switch sends nothing and turns collection off',
    () async {
      final target = RecordingAnalytics();

      await runtime.start(
        firebaseAvailable: true,
        isAndroid: true,
        maySend: false,
        state: memoryAnalyticsState(),
        analytics: target,
        meta: const NullMetaEvents(),
      );
      await settle();

      expect(target.collection, [false]);
      expect(target.logged, isEmpty);
      expect(hub.target, isA<NullLudoAnalytics>());
      // The call sites keep working; their events go nowhere.
      LudoTelemetry().onboardingCompleted();
      await settle();
      expect(target.logged, isEmpty);
    },
  );

  test('no Firebase config: inert, never throws, events are dropped', () async {
    await runtime.start(
      firebaseAvailable: false,
      isAndroid: true,
      maySend: true,
      state: memoryAnalyticsState(),
    );
    await settle();

    expect(hub.target, isA<NullLudoAnalytics>());
    LudoTelemetry().onboardingCompleted();
    runtime.firstSessionStep(LudoFirstSessionSteps.homeReached);
    await settle();
  });

  test(
    'a sending build enables collection and logs the session start',
    () async {
      final target = RecordingAnalytics();

      await runtime.start(
        firebaseAvailable: true,
        isAndroid: true,
        maySend: true,
        state: memoryAnalyticsState(),
        analytics: target,
        meta: const NullMetaEvents(),
      );
      await settle();

      expect(target.collection, [true]);
      expect(target.logged, [
        ev('ludo_session_started', {'is_first_session': 1}),
      ]);
    },
  );

  test(
    'a returning install is not a first session and logs no funnel',
    () async {
      final target = RecordingAnalytics();
      final state = memoryAnalyticsState();
      await state.load(); // the first launch

      final second = LudoAnalyticsState(
        saveStore: state.saveStore,
        appContext: state.appContext,
      );
      await runtime.start(
        firebaseAvailable: true,
        isAndroid: true,
        maySend: true,
        state: await _loaded(second),
        analytics: target,
        meta: const NullMetaEvents(),
      );
      runtime.firstSessionStep(LudoFirstSessionSteps.homeReached);
      await settle();

      expect(target.logged, [
        ev('ludo_session_started', {'is_first_session': 0}),
      ]);
    },
  );

  test(
    'first-session steps fire once each, from telemetry or the screens',
    () async {
      final target = RecordingAnalytics();
      await runtime.start(
        firebaseAvailable: true,
        isAndroid: true,
        maySend: true,
        state: memoryAnalyticsState(),
        analytics: target,
        meta: const NullMetaEvents(),
      );

      runtime.firstSessionStep(LudoFirstSessionSteps.homeReached);
      runtime.firstSessionStep(LudoFirstSessionSteps.homeReached);
      runtime.firstSessionStep(LudoFirstSessionSteps.firstRoll);
      await settle();
      runtime.firstSessionStep(LudoFirstSessionSteps.firstRoll);
      await settle();

      expect(
        target.events
            .where((e) => e.$1 == 'ludo_first_session_step')
            .map((e) => e.$2['step']),
        ['home_reached', 'first_roll'],
      );
    },
  );

  test(
    'mode_chosen and match_finished steps derive from match telemetry once',
    () async {
      final target = RecordingAnalytics();
      await runtime.start(
        firebaseAvailable: true,
        isAndroid: true,
        maySend: true,
        state: memoryAnalyticsState(),
        analytics: target,
        meta: const NullMetaEvents(),
      );

      runtime.debugOnTelemetry('ludo_match_started', {'mode': 'bots'});
      runtime.debugOnTelemetry('ludo_room_created', {'ruleset': 'quick'});
      runtime.debugOnTelemetry('ludo_match_finished', {'mode': 'bots'});
      await settle();
      runtime.debugOnTelemetry('ludo_match_finished', {'mode': 'bots'});
      await settle();

      expect(
        target.events
            .where((e) => e.$1 == 'ludo_first_session_step')
            .map((e) => e.$2['step']),
        ['mode_chosen', 'match_finished'],
      );
    },
  );

  test('an abandoned match does not use up the match_finished step', () async {
    final target = RecordingAnalytics();
    await runtime.start(
      firebaseAvailable: true,
      isAndroid: true,
      maySend: true,
      state: memoryAnalyticsState(),
      analytics: target,
      meta: const NullMetaEvents(),
    );

    runtime.debugOnTelemetry('ludo_match_finished', {
      'mode': 'online',
      'result': 'abandoned',
    });
    await settle();
    expect(
      target.events.where((e) => e.$1 == 'ludo_first_session_step'),
      isEmpty,
    );

    runtime.debugOnTelemetry('ludo_match_finished', {
      'mode': 'online',
      'result': 'win',
    });
    await settle();
    runtime.debugOnTelemetry('ludo_match_finished', {
      'mode': 'online',
      'result': 'loss',
    });
    await settle();

    expect(
      target.events
          .where((e) => e.$1 == 'ludo_first_session_step')
          .map((e) => e.$2['step']),
      ['match_finished'],
      reason: 'the later real finish counts, once',
    );
  });

  test(
    'buffered events are replayed only after collection and consent are set',
    () async {
      final target = _OrderedAnalytics();
      // Logged before start(): held in the hub's buffer.
      LudoTelemetry().onboardingCompleted();

      final started = runtime.start(
        firebaseAvailable: true,
        isAndroid: true,
        maySend: true,
        state: memoryAnalyticsState(),
        analytics: target,
        meta: const NullMetaEvents(),
      );
      await settle();
      expect(target.order, ['collection:true']);
      expect(hub.isActivated, isFalse, reason: 'collection call still pending');

      target.releaseNext(); // collection
      await settle();
      expect(target.order, ['collection:true', 'consent:false']);
      expect(hub.isActivated, isFalse, reason: 'consent call still pending');
      expect(target.names, isEmpty, reason: 'no event before consent is set');

      target.releaseNext(); // consent
      await started;
      await settle();

      expect(hub.isActivated, isTrue);
      expect(target.order.first, 'collection:true');
      expect(target.order[1], 'consent:false');
      expect(
        target.order.skip(2),
        containsAll(['event:ludo_onboarding_completed']),
      );
    },
  );

  test('a fast deny then allow reaches Firebase in order', () async {
    final target = _OrderedAnalytics(autoRelease: true);
    await runtime.start(
      firebaseAvailable: true,
      isAndroid: true,
      maySend: true,
      state: memoryAnalyticsState(),
      analytics: target,
      meta: const NullMetaEvents(),
    );
    target.order.clear();

    gate.onUmpStatus(LudoUmpStatus.notRequired);
    gate.onUmpStatus(LudoUmpStatus.obtained);
    gate.onUmpStatus(LudoUmpStatus.notRequired);
    await gate.analyticsSettled;

    expect(target.order, ['consent:true', 'consent:false', 'consent:true']);
  });

  test(
    'the telemetry sink forwards match events and mirrors to Meta',
    () async {
      final target = RecordingAnalytics();
      final client = FakeFacebookClient();
      final meta = FacebookLudoMetaEvents(client: client);
      await runtime.start(
        firebaseAvailable: true,
        isAndroid: true,
        maySend: true,
        state: memoryAnalyticsState(),
        analytics: target,
        meta: meta,
      );
      gate.onUmpStatus(LudoUmpStatus.notRequired);
      await settle();

      LudoTelemetry().matchFinished(
        variant: LudoMatchVariant.vsComputer,
        ruleset: 'quick',
        winnerSeat: 0,
        duration: const Duration(seconds: 90),
        result: 'win',
      );
      await settle();

      expect(
        target.logged.firstWhere((e) => e['event'] == 'ludo_match_finished'),
        ev('ludo_match_finished', {
          'mode': 'vs_computer',
          'ruleset': 'quick',
          'result': 'win',
          'duration_seconds': 90,
        }),
      );
      expect(client.loggedEvents.single.$1, 'match_completed');
    },
  );

  test('with consent unknown or refused, Meta is never started', () async {
    final target = RecordingAnalytics();
    final client = FakeFacebookClient();
    await runtime.start(
      firebaseAvailable: true,
      isAndroid: true,
      maySend: true,
      state: memoryAnalyticsState(),
      analytics: target,
      meta: FacebookLudoMetaEvents(client: client),
    );

    LudoTelemetry().onboardingCompleted();
    gate.onUmpStatus(LudoUmpStatus.obtained);
    await settle();

    expect(client.calls, isEmpty);
    expect(target.consent.every((granted) => !granted), isTrue);
  });

  test('the install referrer is read only once the gate allows ads', () async {
    final target = RecordingAnalytics();
    final reader = _CountingReader('utm_source=facebook&utm_campaign=c1');
    await runtime.start(
      firebaseAvailable: true,
      isAndroid: true,
      maySend: true,
      state: memoryAnalyticsState(),
      analytics: target,
      meta: const NullMetaEvents(),
      referrerReader: reader,
    );
    await settle();
    expect(reader.reads, 0, reason: 'consent not answered yet');
    expect(target.userProperties, isEmpty);

    gate.onUmpStatus(LudoUmpStatus.obtained);
    await settle();
    expect(reader.reads, 0);

    gate.onUmpStatus(LudoUmpStatus.notRequired);
    await settle();
    expect(reader.reads, 1);
    expect(target.userProperties, {
      'install_source': 'facebook',
      'install_campaign': 'c1',
    });
  });

  test('start is idempotent and never throws on a broken state', () async {
    final target = RecordingAnalytics();
    await runtime.start(
      firebaseAvailable: true,
      isAndroid: true,
      maySend: true,
      state: memoryAnalyticsState(),
      analytics: target,
      meta: const NullMetaEvents(),
    );
    await runtime.start(
      firebaseAvailable: true,
      isAndroid: true,
      maySend: true,
      state: memoryAnalyticsState(),
      analytics: RecordingAnalytics(),
    );
    await settle();

    expect(
      target.events.where((e) => e.$1 == 'ludo_session_started'),
      hasLength(1),
    );
  });
}

Future<LudoAnalyticsState> _loaded(LudoAnalyticsState state) async {
  await state.load();
  return state;
}

final class _CountingReader implements LudoInstallReferrerReader {
  _CountingReader(this._value);

  final String _value;
  int reads = 0;

  @override
  Future<String?> read() async {
    reads++;
    return _value;
  }
}

/// Records the exact call order, and holds `setCollectionEnabled` and
/// `setConsent` until released (one at a time, in call order) unless
/// [autoRelease] is set.
final class _OrderedAnalytics extends RecordingAnalytics {
  _OrderedAnalytics({this.autoRelease = false});

  final bool autoRelease;
  final order = <String>[];
  final _holds = <Completer<void>>[];

  void releaseNext() => _holds.removeAt(0).complete();

  Future<void> _hold() {
    if (autoRelease) return Future<void>.value();
    final hold = Completer<void>();
    _holds.add(hold);
    return hold.future;
  }

  @override
  Future<void> setCollectionEnabled(bool enabled) async {
    order.add('collection:$enabled');
    await _hold();
  }

  @override
  Future<void> setConsent({required bool adRelatedGranted}) async {
    order.add('consent:$adRelatedGranted');
    await _hold();
  }

  @override
  Future<void> logEvent(
    String name, [
    Map<String, Object?> params = const {},
  ]) async {
    order.add('event:$name');
    await super.logEvent(name, params);
  }
}
