/// Startup wiring for analytics and install attribution (task 30).
///
/// One object, [LudoAnalyticsRuntime.instance], owns the production pieces:
/// the [LudoAnalyticsHub] (Firebase seam), the Meta seam, the consent gate and
/// the persisted state. `main` calls [LudoAnalyticsRuntime.start] once after
/// Firebase initialization (fire-and-forget: it never throws and nothing waits
/// on it), and from then on every `LudoTelemetry()` forwards to Firebase.
///
/// Order, and what each step is allowed to do:
/// 1. Load the persisted state (first session or not).
/// 2. Pick the analytics implementation. A debug build without
///    `--dart-define=LUDO_ANALYTICS_DEBUG=true` gets [NullLudoAnalytics] and
///    Firebase collection is explicitly switched off.
/// 3. Attach analytics and Meta to the consent gate. Until UMP reports that no consent is
///    required (`notRequired`), the gate keeps Firebase's ad consent denied and Meta's SDK
///    never starts.
/// 4. Log `ludo_session_started`.
/// 5. When (and only when) the gate allows ads, read the Play install
///    referrer once and set the install user properties.
library;

import 'dart:async';
import 'dart:io' show Platform;

import 'package:platform_core/platform_core.dart';

import 'ludo_analytics.dart';
import 'ludo_analytics_state.dart';
import 'ludo_consent_gate.dart';
import 'ludo_install_referrer.dart';
import 'ludo_meta_events.dart';
import 'ludo_telemetry.dart';

/// First-session funnel steps (`ludo_first_session_step`).
abstract final class LudoFirstSessionSteps {
  static const homeReached = 'home_reached';
  static const modeChosen = 'mode_chosen';
  static const firstRoll = 'first_roll';
  static const firstCapture = 'first_capture';
  static const matchFinished = 'match_finished';
  static const rematchTapped = 'rematch_tapped';
  static const storeOpened = 'store_opened';
}

final class LudoAnalyticsRuntime {
  LudoAnalyticsRuntime({
    LudoAnalyticsHub? hub,
    LudoAdConsentGate? gate,
    this.mirrorFactory,
  }) : hub = hub ?? LudoAnalyticsHub.instance,
       gate = gate ?? LudoAdConsentGate.instance;

  /// The production instance.
  static final LudoAnalyticsRuntime instance = LudoAnalyticsRuntime();

  final LudoAnalyticsHub hub;
  final LudoAdConsentGate gate;

  /// Test seam: builds the Meta mirror from the chosen Meta implementation.
  final LudoMetaMirror Function(LudoMetaEvents meta, LudoAnalyticsState state)?
  mirrorFactory;

  LudoAnalyticsState? _state;
  LudoMetaMirror? _mirror;
  LudoMetaEvents _meta = const NullMetaEvents();
  bool _started = false;
  bool _referrerScheduled = false;
  final Set<String> _stepsInFlight = {};

  /// The Meta implementation in use (null object unless configured and
  /// allowed to run).
  LudoMetaEvents get meta => _meta;

  /// Makes every `LudoTelemetry()` built without an explicit sink forward to
  /// Firebase. Called once from `main`, before `runApp`.
  void installTelemetrySink() {
    final sink = LudoAnalyticsTelemetrySink(hub, mirror: _onTelemetry);
    LudoTelemetry.defaultSinkFactory = () => sink;
  }

  /// Telemetry events that double as first-session funnel steps, plus the
  /// Meta mirror. Public for tests.
  void _onTelemetry(String name, Map<String, Object> params) {
    _mirror?.onTelemetry(name, params);
    switch (name) {
      case 'ludo_match_started':
      case 'ludo_room_created':
      case 'ludo_room_joined':
      case 'ludo_matchmaking_started':
        firstSessionStep(LudoFirstSessionSteps.modeChosen);
      case 'ludo_match_finished':
        // A quit match must not use up the once-only step: a later real
        // finish still counts.
        if (params['result'] != 'abandoned') {
          firstSessionStep(LudoFirstSessionSteps.matchFinished);
        }
    }
  }

  /// Test seam: feeds one telemetry event through the same path the
  /// production sink uses.
  void debugOnTelemetry(String name, Map<String, Object> params) =>
      _onTelemetry(name, params);

  /// Starts analytics. Never throws; safe to call more than once.
  Future<void> start({
    required bool firebaseAvailable,
    bool? isAndroid,
    bool? maySend,
    LudoAnalyticsState? state,
    LudoAnalytics? analytics,
    LudoMetaEvents? meta,
    LudoInstallReferrerReader? referrerReader,
  }) async {
    if (_started) return;
    _started = true;
    try {
      final android = isAndroid ?? _isAndroid();
      final may = maySend ?? ludoMaySendAnalytics();
      final loaded = state ?? await _loadState();
      await loaded.load(); // idempotent: only the first call reads
      _state = loaded;

      final chosen =
          analytics ??
          createLudoAnalytics(
            firebaseAvailable: firebaseAvailable,
            isAndroid: android,
          );
      LudoAnalytics effective = chosen;
      if (chosen is! NullLudoAnalytics) {
        // Persist the decision either way: collection state survives restarts,
        // so a debug run must switch it off explicitly rather than rely on the
        // manifest default. Awaited, because buffered events are replayed only
        // after collection is on (start itself runs fire-and-forget).
        await _settle(chosen.setCollectionEnabled(may));
        if (!may) effective = const NullLudoAnalytics();
      }

      _meta = meta ?? createLudoMetaEvents(isAndroid: android, mayRun: may);
      final factory = mirrorFactory;
      _mirror = factory != null
          ? factory(_meta, loaded)
          : LudoMetaMirror(
              meta: _meta,
              alreadyMarked: (key) async => loaded.hasMark('meta:$key'),
              markOnce: (key) async {
                await loaded.setMark('meta:$key');
              },
            );

      // Order matters: collection is on (above), the consent state has reached
      // Firebase, and only then are the events buffered since startup
      // replayed, so none of them is recorded under a stale consent.
      gate.attach(analytics: effective, meta: _meta);
      await _settle(gate.analyticsSettled);
      hub.activate(effective);

      LudoTelemetry().sessionStarted(isFirstSession: loaded.isFirstSession);

      if (effective is! NullLudoAnalytics && android) {
        final reader = referrerReader ?? const PlayLudoInstallReferrerReader();
        gate.whenAllowed(() => _applyReferrer(reader, effective, loaded));
      }
    } on Object {
      // Analytics must never break startup.
    }
  }

  /// Waits for [future], but never longer than [_settleTimeout] and never
  /// throws: analytics must not hold the buffer back for a stuck plugin call.
  Future<void> _settle(Future<void> future) async {
    try {
      await future.timeout(_settleTimeout);
    } on Object {
      // Carry on: the events are replayed anyway.
    }
  }

  static const _settleTimeout = Duration(seconds: 5);

  /// Loads the persisted state; a store that cannot even be built falls back
  /// to an in-memory one (every session then reads as the first, which only
  /// affects the funnel steps).
  Future<LudoAnalyticsState> _loadState() async {
    LudoAnalyticsState state;
    try {
      state = await LudoAnalyticsState.production();
    } on Object {
      state = LudoAnalyticsState(
        saveStore: MemorySaveStore(),
        appContext: runtimeAppContext(identity: ludoAnalyticsStateIdentity),
      );
    }
    await state.load();
    return state;
  }

  Future<void> _applyReferrer(
    LudoInstallReferrerReader reader,
    LudoAnalytics analytics,
    LudoAnalyticsState state,
  ) async {
    if (_referrerScheduled) return;
    _referrerScheduled = true;
    final done = await applyInstallAttribution(
      reader: reader,
      analytics: analytics,
      state: state,
    );
    // A failed read (Play service unavailable) is retried the next time the
    // gate opens, i.e. on a later launch.
    if (!done && !state.referrerRead) _referrerScheduled = false;
  }

  /// Logs a first-session funnel step once per install, and only during the
  /// first session. Never throws; a no-op until [start] has loaded the state.
  void firstSessionStep(String step) {
    final state = _state;
    if (state == null || !state.isFirstSession) return;
    final key = 'step:$step';
    if (state.hasMark(key) || !_stepsInFlight.add(key)) return;
    unawaited(() async {
      try {
        if (await state.setMark(key)) {
          LudoTelemetry().firstSessionStep(step: step);
        }
      } on Object {
        // Funnel logging is best-effort.
      } finally {
        _stepsInFlight.remove(key);
      }
    }());
  }

  /// Mirrors one real purchase to Meta when that is switched on.
  void mirrorPurchaseToMeta({required double value, required String currency}) {
    _mirror?.onPurchase(value: value, currency: currency);
  }

  /// Logs Firebase's standard `purchase` event when that is switched on (see
  /// [ludoLogStandardPurchaseDefine]).
  void logStandardPurchase({required double value, required String currency}) {
    if (!ludoLogStandardPurchaseDefine) return;
    unawaited(hub.logPurchase(value: value, currency: currency));
  }

  static bool _isAndroid() {
    try {
      return Platform.isAndroid;
    } on Object {
      return false;
    }
  }
}
