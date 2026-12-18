/// Meta (Facebook) App Events behind a config-optional interface (task 30).
///
/// The Meta SDK is held back until it is both configured and allowed:
///
/// - Build inputs `LUDO_META_APP_ID` and `LUDO_META_CLIENT_TOKEN` must both
///   be present ([LudoMetaConfig.isConfigured]); otherwise
///   [createLudoMetaEvents] returns [NullMetaEvents] and the SDK is never
///   initialized (debug, CI and local runs keep working).
/// - On Android the native SDK's `FacebookInitProvider` (which would start the
///   SDK at process start, before any consent) is removed in the manifest, and
///   `AutoInitEnabled`, `AutoLogAppEventsEnabled`, `AdvertiserIDCollectionEnabled`
///   and `AutoLogMetaDataEnabled` default to `false`. Nothing runs until
///   [LudoMetaEvents.setAllowed] is called with `true`, which the consent gate
///   (`ludo_consent_gate.dart`) does only when UMP reports that no consent is
///   required (`notRequired`). A completed consent form never starts it,
///   whatever the player chose.
/// - Allowing initializes the SDK, switches advertising-ID collection and
///   automatic event logging on, and activates the app once (the late
///   initialization means the SDK missed the first resume, and activation is
///   what carries the install). Withdrawing switches both off again and stops
///   every event from this class.
///
/// Only a handful of events are mirrored to Meta (see [LudoMetaMirror]); the
/// rest of the analytics stream never reaches Meta. No user id, name, email or
/// token is ever sent (`setUserID` is never called).
///
/// Meta's SDK can also log purchases by itself ("implicit purchase logging");
/// there is no client switch for that apart from turning automatic logging off,
/// which would also stop install activation. The explicit purchase mirror is
/// therefore off unless `--dart-define=LUDO_META_LOG_PURCHASE=true` (see
/// [ludoMetaLogPurchaseDefine]).
library;

import 'dart:async';

import 'package:facebook_app_events/facebook_app_events.dart' as fb_events;

/// Build inputs, passed with `--dart-define` and (for the manifest) to Gradle.
const ludoMetaAppIdDefine = String.fromEnvironment('LUDO_META_APP_ID');
const ludoMetaClientTokenDefine = String.fromEnvironment(
  'LUDO_META_CLIENT_TOKEN',
);

/// Mirror the purchase to Meta explicitly. Default `false`: Meta's SDK may log
/// the purchase itself, and one purchase must produce one `fb_mobile_purchase`.
const ludoMetaLogPurchaseDefine = bool.fromEnvironment(
  'LUDO_META_LOG_PURCHASE',
);

/// Whether Meta is configured in this build. Both values must be present.
final class LudoMetaConfig {
  const LudoMetaConfig({this.appId = '', this.clientToken = ''});

  /// The build-time config from `--dart-define`.
  static const fromBuild = LudoMetaConfig(
    appId: ludoMetaAppIdDefine,
    clientToken: ludoMetaClientTokenDefine,
  );

  final String appId;
  final String clientToken;

  bool get isConfigured =>
      RegExp(r'^\d{5,20}$').hasMatch(appId.trim()) &&
      clientToken.trim().isNotEmpty;
}

/// The narrow slice of Meta App Events Ludo depends on. Never throws.
abstract interface class LudoMetaEvents {
  /// `true` when Meta is configured and could ever be started.
  bool get isConfigured;

  /// `true` while the SDK is started and allowed to log.
  bool get isActive;

  /// Starts (`true`) or stops (`false`) Meta collection. Idempotent.
  Future<void> setAllowed(bool allowed);

  /// Logs a custom or standard Meta event. Returns `true` when handed to the
  /// SDK, `false` when Meta is inactive (so callers can retry later).
  Future<bool> logEvent(String name, {Map<String, Object>? parameters});

  /// Logs `fb_mobile_purchase` once for one real purchase.
  Future<bool> logPurchase({required double amount, required String currency});
}

/// No-op Meta used whenever Meta is unconfigured, off-Android, in a debug
/// build without the debug switch, or in tests. Never initializes anything.
final class NullMetaEvents implements LudoMetaEvents {
  const NullMetaEvents();

  @override
  bool get isConfigured => false;

  @override
  bool get isActive => false;

  @override
  Future<void> setAllowed(bool allowed) async {}

  @override
  Future<bool> logEvent(String name, {Map<String, Object>? parameters}) async =>
      false;

  @override
  Future<bool> logPurchase({
    required double amount,
    required String currency,
  }) async => false;
}

/// The narrow slice of `FacebookAppEvents` this file calls, so tests can
/// verify the start-up order, consent behaviour and failure swallowing without
/// a plugin channel.
abstract interface class LudoFacebookClient {
  Future<void> initializeSdk();
  Future<void> setAdvertiserIdCollectionEnabled(bool enabled);
  Future<void> setAutoLogAppEventsEnabled(bool enabled);
  Future<void> activateApp();
  Future<void> logEvent(String name, Map<String, Object>? parameters);
  Future<void> logPurchase(double amount, String currency);
}

final class _PluginFacebookClient implements LudoFacebookClient {
  _PluginFacebookClient();

  // The plugin class holds no state of its own: every call is a method channel
  // invocation, so one instance per client is enough.
  final fb_events.FacebookAppEvents _instance = fb_events.FacebookAppEvents();

  @override
  Future<void> initializeSdk() => _instance.initializeSdk();

  @override
  Future<void> setAdvertiserIdCollectionEnabled(bool enabled) =>
      _instance.setAdvertiserIdCollectionEnabled(enabled);

  @override
  Future<void> setAutoLogAppEventsEnabled(bool enabled) =>
      _instance.setAutoLogAppEventsEnabled(enabled);

  @override
  Future<void> activateApp() => _instance.activateApp();

  @override
  Future<void> logEvent(String name, Map<String, Object>? parameters) =>
      _instance.logEvent(name: name, parameters: parameters);

  @override
  Future<void> logPurchase(double amount, String currency) =>
      _instance.logPurchase(amount: amount, currency: currency);
}

/// Production Meta events. Construct it only when [LudoMetaConfig] is
/// configured; it still does nothing until [setAllowed] is called with `true`.
final class FacebookLudoMetaEvents implements LudoMetaEvents {
  FacebookLudoMetaEvents({LudoFacebookClient? client})
    : _client = client ?? _PluginFacebookClient();

  final LudoFacebookClient _client;

  bool _started = false;
  bool _active = false;
  bool _activated = false;

  /// What the consent gate wants right now. Set synchronously by
  /// [setAllowed], so logging stops the moment consent is withdrawn.
  bool _desired = false;
  int _epoch = 0;
  Future<void>? _init;

  @override
  bool get isConfigured => true;

  @override
  bool get isActive => _started && _active && _desired;

  bool _current(int epoch) => epoch == _epoch && _desired;

  /// Allows or withdraws. A withdrawal never waits for an earlier allow that
  /// is still inside a native call: it is sent at once, and the earlier allow
  /// stops before its next enabling step (every step re-checks that it is
  /// still the latest wish), so a late allow cannot win over a newer deny.
  @override
  Future<void> setAllowed(bool allowed) {
    _desired = allowed;
    final epoch = ++_epoch;
    return allowed ? _enable(epoch) : _disable();
  }

  Future<void> _enable(int epoch) async {
    try {
      if (!_started) {
        try {
          await (_init ??= _client.initializeSdk());
        } on Object {
          _init = null; // a later allow retries the start
          rethrow;
        }
        _started = true;
      }
      if (!_current(epoch)) return;
      if (_active) return;
      await _client.setAdvertiserIdCollectionEnabled(true);
      if (!_current(epoch)) return;
      await _client.setAutoLogAppEventsEnabled(true);
      if (!_current(epoch)) return;
      if (!_activated) {
        // The SDK was initialized after the first activity resume, so it
        // did not see the launch. Activation carries the install.
        await _client.activateApp();
        _activated = true;
        if (!_current(epoch)) return;
      }
      _active = true;
    } on Object {
      // Meta must never break the app. A failed start leaves the SDK
      // inactive; `isActive` is false until a later allow succeeds.
    }
  }

  Future<void> _disable() async {
    _active = false;
    if (!_started) return;
    try {
      await _client.setAutoLogAppEventsEnabled(false);
      await _client.setAdvertiserIdCollectionEnabled(false);
    } on Object {
      // Never break the app.
    }
  }

  @override
  Future<bool> logEvent(String name, {Map<String, Object>? parameters}) async {
    if (!isActive) return false;
    try {
      await _client.logEvent(name, parameters);
      return true;
    } on Object {
      return false;
    }
  }

  @override
  Future<bool> logPurchase({
    required double amount,
    required String currency,
  }) async {
    if (!isActive || !amount.isFinite || amount < 0) return false;
    final code = currency.trim().toUpperCase();
    if (code.length != 3) return false;
    try {
      await _client.logPurchase(amount, code);
      return true;
    } on Object {
      return false;
    }
  }
}

/// Selects the Meta implementation: [FacebookLudoMetaEvents] only on Android,
/// when [config] has both ids and [mayRun] allows it (a release build, or a
/// debug build with the analytics debug switch). Otherwise [NullMetaEvents].
/// A failure constructing the real one also degrades to the null one.
LudoMetaEvents createLudoMetaEvents({
  LudoMetaConfig config = LudoMetaConfig.fromBuild,
  required bool isAndroid,
  required bool mayRun,
  LudoFacebookClient? client,
}) {
  if (!isAndroid || !mayRun || !config.isConfigured) {
    return const NullMetaEvents();
  }
  try {
    return FacebookLudoMetaEvents(client: client);
  } on Object {
    return const NullMetaEvents();
  }
}

/// The few Ludo events mirrored to Meta so campaign optimization has signal
/// without sending the whole stream: `match_completed`, the first completed
/// tutorial, the first completed rewarded ad and (optionally) purchases.
const ludoMetaMatchCompletedEvent = 'match_completed';
const ludoMetaTutorialCompletedEvent = 'fb_mobile_tutorial_completion';
const ludoMetaRewardedAdEvent = 'rewarded_ad_completed';

/// Decides what to mirror to Meta. [onceMarked] and [markOnce] persist the
/// "first rewarded ad" marker so it fires once per install.
final class LudoMetaMirror {
  LudoMetaMirror({
    required this.meta,
    required Future<bool> Function(String key) alreadyMarked,
    required Future<void> Function(String key) markOnce,
    this.mirrorPurchase = ludoMetaLogPurchaseDefine,
  }) : _alreadyMarked = alreadyMarked,
       _markOnce = markOnce;

  final LudoMetaEvents meta;
  final bool mirrorPurchase;
  final Future<bool> Function(String key) _alreadyMarked;
  final Future<void> Function(String key) _markOnce;

  /// Entry point for telemetry events (already sanitized parameters).
  void onTelemetry(String name, Map<String, Object> params) {
    try {
      switch (name) {
        case 'ludo_match_finished':
          // A quit match is not a completed match.
          if (params['result'] == 'abandoned') return;
          final mode = params['mode'];
          unawaited(
            meta.logEvent(
              ludoMetaMatchCompletedEvent,
              parameters: {if (mode is String) 'mode': mode},
            ),
          );
        case 'ludo_onboarding_completed':
          unawaited(_once('tutorial', ludoMetaTutorialCompletedEvent));
        case 'ludo_rewarded_ad_completed':
          unawaited(_once('rewarded_ad', ludoMetaRewardedAdEvent));
      }
    } on Object {
      // Mirroring must never break the caller.
    }
  }

  /// Mirrors one real purchase. A no-op unless [mirrorPurchase] is on.
  void onPurchase({required double value, required String currency}) {
    if (!mirrorPurchase) return;
    try {
      unawaited(meta.logPurchase(amount: value, currency: currency));
    } on Object {
      // Mirroring must never break the caller.
    }
  }

  Future<void> _once(String marker, String event) async {
    try {
      if (await _alreadyMarked(marker)) return;
      final sent = await meta.logEvent(event);
      // Only mark once Meta actually took it, so an event dropped because
      // consent had not arrived yet is retried on the next occurrence.
      if (sent) await _markOnce(marker);
    } on Object {
      // Retry on the next occurrence.
    }
  }
}
