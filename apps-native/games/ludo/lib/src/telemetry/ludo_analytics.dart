/// Product analytics behind a Firebase-optional interface (task 30).
///
/// Mirrors `ludo_crash_reporter.dart`: the real `firebase_analytics` types
/// are referenced only in this file, every other source depends on
/// [LudoAnalytics], and [createLudoAnalytics] picks [FirebaseLudoAnalytics]
/// only when Firebase initialized (and this is a build allowed to send).
/// Without Firebase config the app gets a [NullLudoAnalytics] that absorbs
/// every call.
///
/// Hard rules:
/// - Analytics never breaks the app. Every [FirebaseLudoAnalytics] method
///   swallows its own failures and never throws, never blocks gameplay.
/// - Only events registered in `ludo_analytics_events.dart` are sent, with
///   only their registered parameter keys. No user id is ever set, and no
///   display name, email, Firebase UID, token or free text is ever a
///   parameter or user property.
/// - Ad-related Firebase consent (`ad_storage`, `ad_user_data`,
///   `ad_personalization`) starts denied in the manifest and is granted only
///   by [LudoAnalytics.setConsent], which the consent gate calls only when UMP reports
///   that no consent is required (never from `canRequestAds`). `analytics_storage` stays granted (anonymous product
///   analytics).
library;

import 'dart:async';
import 'dart:collection';

import 'package:firebase_analytics/firebase_analytics.dart' as fb_analytics;
import 'package:firebase_core/firebase_core.dart' as fb_core;
import 'package:flutter/foundation.dart';
import 'package:platform_core/platform_core.dart';

import 'ludo_analytics_events.dart';

/// Build-time switch: `--dart-define=LUDO_ANALYTICS_DEBUG=true` lets a debug
/// build send analytics (for DebugView). Without it a debug build never
/// sends, so developer runs cannot pollute the production stream.
const ludoAnalyticsDebugDefine = bool.fromEnvironment('LUDO_ANALYTICS_DEBUG');

/// Build-time switch: log Firebase's standard `purchase` event in addition to
/// the custom `ludo_purchase_completed` funnel event. Default `false` because
/// Firebase may already log `in_app_purchase` automatically on Android, and
/// logging both double counts revenue. Flip it only if a device check shows
/// `in_app_purchase` does not fire (see task 30).
const ludoLogStandardPurchaseDefine = bool.fromEnvironment(
  'LUDO_FIREBASE_LOG_PURCHASE',
);

/// The narrow slice of analytics Ludo depends on. Never throws.
abstract interface class LudoAnalytics {
  /// Logs a registered event. Unregistered names and keys are dropped.
  Future<void> logEvent(String name, [Map<String, Object?> params = const {}]);

  /// The custom `ludo_ad_revenue` event for one paid ad. It is deliberately not
  /// named `ad_impression`: Firebase logs that itself once AdMob is linked, and
  /// a second one would double count ad revenue.
  Future<void> logAdRevenue({
    required double value,
    required String currency,
    required String adPlatform,
    required String adFormat,
    String? adSource,
    String? adUnitName,
  });

  /// Firebase's standard `purchase` revenue event. Call only when the
  /// standard purchase is the chosen single revenue event.
  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  });

  /// Sets one of [ludoAllowedUserProperties] (anonymous install attribution).
  Future<void> setUserProperty(String name, String? value);

  /// Grants or denies the ad-related consent signals. `false` denies every
  /// ad-related signal; `true` grants `ad_storage` and `ad_user_data` only
  /// (`ad_personalization` is never granted: Ludo uses no Google ad
  /// personalization). `analytics_storage` is unaffected.
  Future<void> setConsent({required bool adRelatedGranted});

  /// Turns Firebase Analytics collection on or off.
  Future<void> setCollectionEnabled(bool enabled);
}

/// No-op analytics used when Firebase config is absent, in debug builds and
/// in tests. Never throws.
final class NullLudoAnalytics implements LudoAnalytics {
  const NullLudoAnalytics();

  @override
  Future<void> logEvent(
    String name, [
    Map<String, Object?> params = const {},
  ]) async {}

  @override
  Future<void> logAdRevenue({
    required double value,
    required String currency,
    required String adPlatform,
    required String adFormat,
    String? adSource,
    String? adUnitName,
  }) async {}

  @override
  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  }) async {}

  @override
  Future<void> setUserProperty(String name, String? value) async {}

  @override
  Future<void> setConsent({required bool adRelatedGranted}) async {}

  @override
  Future<void> setCollectionEnabled(bool enabled) async {}
}

/// The narrow slice of `FirebaseAnalytics` this file calls, so tests can
/// verify delegation and failure-swallowing without a plugin channel.
abstract interface class LudoFirebaseAnalyticsClient {
  Future<void> logEvent(String name, Map<String, Object> params);

  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  });

  Future<void> setUserProperty(String name, String? value);

  Future<void> setConsent({
    required bool adStorage,
    required bool adUserData,
    required bool adPersonalization,
    required bool analyticsStorage,
  });

  Future<void> setAnalyticsCollectionEnabled(bool enabled);
}

final class _PluginAnalyticsClient implements LudoFirebaseAnalyticsClient {
  const _PluginAnalyticsClient();

  fb_analytics.FirebaseAnalytics get _instance =>
      fb_analytics.FirebaseAnalytics.instance;

  @override
  Future<void> logEvent(String name, Map<String, Object> params) =>
      _instance.logEvent(name: name, parameters: params);

  @override
  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  }) => _instance.logPurchase(
    value: value,
    currency: currency,
    transactionId: transactionId,
  );

  @override
  Future<void> setUserProperty(String name, String? value) =>
      _instance.setUserProperty(name: name, value: value);

  @override
  Future<void> setConsent({
    required bool adStorage,
    required bool adUserData,
    required bool adPersonalization,
    required bool analyticsStorage,
  }) => _instance.setConsent(
    adStorageConsentGranted: adStorage,
    adUserDataConsentGranted: adUserData,
    adPersonalizationSignalsConsentGranted: adPersonalization,
    analyticsStorageConsentGranted: analyticsStorage,
  );

  @override
  Future<void> setAnalyticsCollectionEnabled(bool enabled) =>
      _instance.setAnalyticsCollectionEnabled(enabled);
}

/// Production analytics backed by Firebase Analytics. Construct it only
/// after Firebase initialized; every method still swallows failures.
final class FirebaseLudoAnalytics implements LudoAnalytics {
  FirebaseLudoAnalytics({LudoFirebaseAnalyticsClient? client})
    : _client = client ?? const _PluginAnalyticsClient();

  final LudoFirebaseAnalyticsClient _client;

  Future<void> _guard(Future<void> Function() body) async {
    try {
      await body();
    } on Object {
      // Analytics must never break gameplay, ads or purchases.
    }
  }

  @override
  Future<void> logEvent(
    String name, [
    Map<String, Object?> params = const {},
  ]) => _guard(() {
    final safe = sanitizeLudoEvent(name, params);
    if (safe == null) return Future<void>.value();
    return _client.logEvent(name, safe);
  });

  @override
  Future<void> logAdRevenue({
    required double value,
    required String currency,
    required String adPlatform,
    required String adFormat,
    String? adSource,
    String? adUnitName,
  }) => _guard(() {
    if (!value.isFinite || value < 0 || currency.trim().isEmpty) {
      return Future<void>.value();
    }
    final safe = sanitizeLudoEvent(ludoAdRevenueEvent, {
      'value': value,
      'currency': currency.trim().toUpperCase(),
      'ad_platform': adPlatform,
      'ad_format': adFormat,
      'ad_source': adSource,
      'ad_unit_name': adUnitName,
    });
    if (safe == null) return Future<void>.value();
    return _client.logEvent(ludoAdRevenueEvent, safe);
  });

  @override
  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  }) => _guard(() {
    if (!value.isFinite || value < 0 || currency.trim().isEmpty) {
      return Future<void>.value();
    }
    return _client.logPurchase(
      value: value,
      currency: currency.trim().toUpperCase(),
      transactionId: _clip(transactionId),
    );
  });

  @override
  Future<void> setUserProperty(String name, String? value) => _guard(() {
    if (!ludoAllowedUserProperties.contains(name)) return Future<void>.value();
    return _client.setUserProperty(
      name,
      value == null ? null : clipUserPropertyValue(value),
    );
  });

  @override
  Future<void> setConsent({required bool adRelatedGranted}) => _guard(
    () => _client.setConsent(
      adStorage: adRelatedGranted,
      adUserData: adRelatedGranted,
      adPersonalization: false,
      analyticsStorage: true,
    ),
  );

  @override
  Future<void> setCollectionEnabled(bool enabled) =>
      _guard(() => _client.setAnalyticsCollectionEnabled(enabled));

  static String? _clip(String? value) {
    if (value == null) return null;
    return value.length <= ludoMaxParamValueLength
        ? value
        : value.substring(0, ludoMaxParamValueLength);
  }
}

/// Selects the analytics implementation: [FirebaseLudoAnalytics] only when
/// Firebase initialized and the platform is Android; otherwise
/// [NullLudoAnalytics]. A failure constructing the real one also degrades to
/// the null one. (iOS keeps its existing behaviour: this build does not send
/// iOS analytics.)
LudoAnalytics createLudoAnalytics({
  bool? firebaseAvailable,
  bool isAndroid = false,
  LudoFirebaseAnalyticsClient? client,
}) {
  final available = firebaseAvailable ?? _firebaseInitialized();
  if (!available || !isAndroid) return const NullLudoAnalytics();
  try {
    return FirebaseLudoAnalytics(client: client);
  } on Object {
    return const NullLudoAnalytics();
  }
}

bool _firebaseInitialized() {
  try {
    return fb_core.Firebase.apps.isNotEmpty;
  } on Object {
    return false;
  }
}

/// Whether this build may send analytics at all: every non-debug build, and a
/// debug build only with `--dart-define=LUDO_ANALYTICS_DEBUG=true`.
bool ludoMaySendAnalytics({
  bool isDebug = kDebugMode,
  bool debugOverride = ludoAnalyticsDebugDefine,
}) => !isDebug || debugOverride;

/// The process-wide analytics front door. Events logged before the real
/// implementation is chosen (Firebase initializes asynchronously after
/// startup) are held in a small buffer and flushed on [activate], so the
/// first-session funnel is not lost. [activate] with a [NullLudoAnalytics]
/// discards the buffer. Never throws.
final class LudoAnalyticsHub implements LudoAnalytics {
  LudoAnalyticsHub();

  /// The shared instance used by production call sites.
  static final LudoAnalyticsHub instance = LudoAnalyticsHub();

  static const _maxBuffered = 50;

  LudoAnalytics _target = const NullLudoAnalytics();
  bool _activated = false;
  final Queue<Future<void> Function(LudoAnalytics)> _pending = Queue();

  /// The currently active implementation.
  LudoAnalytics get target => _target;

  /// `true` once [activate] was called.
  bool get isActivated => _activated;

  /// Swaps in [analytics] and replays buffered calls into it.
  void activate(LudoAnalytics analytics) {
    _target = analytics;
    _activated = true;
    final drained = List.of(_pending);
    _pending.clear();
    if (analytics is NullLudoAnalytics) return;
    for (final call in drained) {
      try {
        unawaited(call(analytics).catchError((Object _) {}));
      } on Object {
        // A synchronous failure must not stop the remaining replays.
      }
    }
  }

  /// Back to the initial (null, not activated) state. For tests.
  @visibleForTesting
  void reset() {
    _target = const NullLudoAnalytics();
    _activated = false;
    _pending.clear();
  }

  Future<void> _forward(Future<void> Function(LudoAnalytics) call) {
    if (_activated) {
      try {
        return call(_target).catchError((Object _) {});
      } on Object {
        return Future<void>.value();
      }
    }
    if (_pending.length >= _maxBuffered) _pending.removeFirst();
    _pending.add(call);
    return Future<void>.value();
  }

  @override
  Future<void> logEvent(
    String name, [
    Map<String, Object?> params = const {},
  ]) => _forward((a) => a.logEvent(name, params));

  @override
  Future<void> logAdRevenue({
    required double value,
    required String currency,
    required String adPlatform,
    required String adFormat,
    String? adSource,
    String? adUnitName,
  }) => _forward(
    (a) => a.logAdRevenue(
      value: value,
      currency: currency,
      adPlatform: adPlatform,
      adFormat: adFormat,
      adSource: adSource,
      adUnitName: adUnitName,
    ),
  );

  @override
  Future<void> logPurchase({
    required double value,
    required String currency,
    String? transactionId,
  }) => _forward(
    (a) => a.logPurchase(
      value: value,
      currency: currency,
      transactionId: transactionId,
    ),
  );

  @override
  Future<void> setUserProperty(String name, String? value) =>
      _forward((a) => a.setUserProperty(name, value));

  @override
  Future<void> setConsent({required bool adRelatedGranted}) =>
      _forward((a) => a.setConsent(adRelatedGranted: adRelatedGranted));

  @override
  Future<void> setCollectionEnabled(bool enabled) =>
      _forward((a) => a.setCollectionEnabled(enabled));
}

/// Called with a mirrored telemetry event so the Meta layer can pick the few
/// events it forwards. Receives the already-sanitized parameters.
typedef LudoTelemetryMirror = void Function(
  String name,
  Map<String, Object> params,
);

/// Forwards `LudoTelemetry` events to [LudoAnalytics] under the same event
/// names (task 12/26 names are reused unchanged), mapping the shared
/// `platform_core` field names onto readable parameter names and dropping
/// everything that is not registered in `ludo_analytics_events.dart`.
final class LudoAnalyticsTelemetrySink implements TelemetrySink {
  LudoAnalyticsTelemetrySink(this._analytics, {LudoTelemetryMirror? mirror})
    : _mirror = mirror;

  final LudoAnalytics _analytics;
  final LudoTelemetryMirror? _mirror;

  @override
  void record(TelemetryEvent event) {
    try {
      final params = toParams(event);
      if (params == null) return;
      unawaited(_analytics.logEvent(event.name, params).catchError((_) {}));
      final mirror = _mirror;
      if (mirror != null) mirror(event.name, params);
    } on Object {
      // Telemetry forwarding must never break the caller.
    }
  }

  /// The sanitized Firebase parameters for [event], or `null` when the event
  /// is not registered.
  static Map<String, Object>? toParams(TelemetryEvent event) {
    if (!ludoAnalyticsEvents.containsKey(event.name)) return null;
    final renames = ludoLegacyParamNames[event.name];
    final mapped = <String, Object?>{};
    for (final entry in event.fields.entries) {
      if (renames == null) {
        mapped[entry.key] = entry.value;
        continue;
      }
      final target = renames[entry.key];
      if (target != null) mapped[target] = entry.value;
    }
    return sanitizeLudoEvent(event.name, mapped);
  }
}
