// Doubles for the task 30 analytics tests: nothing here touches a plugin
// channel or the network.
import 'dart:async';

import 'package:ludo/src/app.dart' show ludoIdentity;
import 'package:ludo/src/telemetry/ludo_analytics.dart';
import 'package:ludo/src/telemetry/ludo_analytics_state.dart';
import 'package:ludo/src/telemetry/ludo_meta_events.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart';
import 'package:platform_core/platform_core.dart';

AppContext analyticsTestContext() => AppContext(
  identity: ludoIdentity,
  environment: AppEnvironment.debug,
  appVersion: '0.1.0',
  sessionId: 'test-session',
);

/// A [LudoTelemetry] whose events go to [analytics] through the production
/// sink, plus [mirror] when given.
LudoTelemetry telemetryInto(
  LudoAnalytics analytics, {
  LudoTelemetryMirror? mirror,
}) => LudoTelemetry(
  context: analyticsTestContext(),
  clock: FixedClock(DateTime.utc(2026, 1, 1, 12)),
  sink: LudoAnalyticsTelemetrySink(analytics, mirror: mirror),
);

LudoAnalyticsState memoryAnalyticsState() => LudoAnalyticsState(
  saveStore: MemorySaveStore(),
  appContext: runtimeAppContext(identity: ludoAnalyticsStateIdentity),
);

/// One logged analytics event as `(name, params)`.
typedef LoggedEvent = (String name, Map<String, Object?> params);

/// The expectation form of one event: `{'event': name, ...params}`, compared
/// against [RecordingAnalytics.logged] (maps compare deeply, records do not).
Map<String, Object?> ev(
  String name, [
  Map<String, Object?> params = const {},
]) => {'event': name, ...params};

/// Records every call the seam receives.
class RecordingAnalytics implements LudoAnalytics {
  final events = <LoggedEvent>[];
  final adRevenues = <Map<String, Object?>>[];
  final purchases = <Map<String, Object?>>[];
  final userProperties = <String, String?>{};
  final consent = <bool>[];
  final collection = <bool>[];

  @override
  Future<void> logEvent(
    String name, [
    Map<String, Object?> params = const {},
  ]) async => events.add((name, Map.of(params)));

  @override
  Future<void> logAdRevenue({
    required double value,
    required String currency,
    required String adPlatform,
    required String adFormat,
    String? adSource,
    String? adUnitName,
  }) async => adRevenues.add({
    'value': value,
    'currency': currency,
    'ad_platform': adPlatform,
    'ad_format': adFormat,
    'ad_source': adSource,
    'ad_unit_name': adUnitName,
  });

  @override
  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  }) async => purchases.add({
    'value': value,
    'currency': currency,
    'transaction_id': transactionId,
  });

  @override
  Future<void> setUserProperty(String name, String? value) async =>
      userProperties[name] = value;

  @override
  Future<void> setConsent({required bool adRelatedGranted}) async =>
      consent.add(adRelatedGranted);

  @override
  Future<void> setCollectionEnabled(bool enabled) async =>
      collection.add(enabled);

  List<String> get names => [for (final e in events) e.$1];

  /// Every logged event as `{'event': name, ...params}`.
  List<Map<String, Object?>> get logged => [
    for (final (name, params) in events) {'event': name, ...params},
  ];
}

/// A Firebase client double that records, and can be made to throw both
/// synchronously and asynchronously.
final class FakeFirebaseClient implements LudoFirebaseAnalyticsClient {
  FakeFirebaseClient({this.throwSync = false, this.throwAsync = false});

  final bool throwSync;
  final bool throwAsync;
  final calls = <String>[];
  final loggedEvents = <(String name, Map<String, Object> params)>[];
  final userProperties = <String, String?>{};
  final consents = <Map<String, bool>>[];

  Future<void> _maybeThrow(String call) async {
    calls.add(call);
    if (throwSync) throw StateError('sync failure in $call');
    if (throwAsync) {
      await Future<void>.delayed(Duration.zero);
      throw StateError('async failure in $call');
    }
  }

  @override
  Future<void> logEvent(String name, Map<String, Object> params) async {
    await _maybeThrow('logEvent');
    loggedEvents.add((name, Map.of(params)));
  }

  @override
  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  }) => _maybeThrow('logPurchase');

  @override
  Future<void> setUserProperty(String name, String? value) async {
    await _maybeThrow('setUserProperty');
    userProperties[name] = value;
  }

  @override
  Future<void> setConsent({
    required bool adStorage,
    required bool adUserData,
    required bool adPersonalization,
    required bool analyticsStorage,
  }) async {
    await _maybeThrow('setConsent');
    consents.add({
      'ad_storage': adStorage,
      'ad_user_data': adUserData,
      'ad_personalization': adPersonalization,
      'analytics_storage': analyticsStorage,
    });
  }

  @override
  Future<void> setAnalyticsCollectionEnabled(bool enabled) =>
      _maybeThrow('setAnalyticsCollectionEnabled');
}

/// A Facebook client double that records the native call order.
final class FakeFacebookClient implements LudoFacebookClient {
  FakeFacebookClient({this.failOn, this.holdInit});

  /// A call name that throws, e.g. `initializeSdk`.
  final String? failOn;

  /// When set, `initializeSdk` does not return until this completes.
  final Completer<void>? holdInit;
  final calls = <String>[];
  final loggedEvents = <(String name, Map<String, Object>? params)>[];

  Future<void> _record(String call) async {
    calls.add(call);
    if (failOn == call) throw StateError('failure in $call');
  }

  @override
  Future<void> initializeSdk() async {
    await _record('initializeSdk');
    await holdInit?.future;
  }

  @override
  Future<void> setAdvertiserIdCollectionEnabled(bool enabled) =>
      _record('advertiserId:$enabled');

  @override
  Future<void> setAutoLogAppEventsEnabled(bool enabled) =>
      _record('autoLog:$enabled');

  @override
  Future<void> activateApp() => _record('activateApp');

  @override
  Future<void> logEvent(String name, Map<String, Object>? parameters) async {
    await _record('logEvent:$name');
    loggedEvents.add((name, parameters));
  }

  @override
  Future<void> logPurchase(double amount, String currency) =>
      _record('logPurchase:$amount:$currency');
}
