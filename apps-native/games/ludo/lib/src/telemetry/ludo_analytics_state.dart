/// Small persisted analytics state (task 30): whether this install has run
/// before (the first session), whether the Play install referrer was read,
/// and one-time markers (first-session funnel steps, the first rewarded ad
/// mirrored to Meta).
///
/// Same [SaveStore]/[SaveEnvelope] mechanism as the daily reward prompt store,
/// under its own [AppIdentity]. It holds no user data: only flags and fixed
/// vocabulary markers. Every method swallows its own failures: a missing or
/// corrupt file just means "not first session yet"/"not marked".
library;

import 'package:platform_core/platform_core.dart';

import '../state/ludo_profile_settings.dart' show ludoDefaultSaveStore;

const ludoAnalyticsStateSchemaVersion = 1;

final ludoAnalyticsStateIdentity = AppIdentity(
  stableId: 'ludo_analytics',
  canonicalName: 'Ludo Analytics',
  publicTitle: 'Ludo Analytics',
  subtitle: 'Ludo Analytics',
);

class LudoAnalyticsState {
  LudoAnalyticsState({required this.saveStore, required this.appContext});

  final SaveStore saveStore;
  final AppContext appContext;

  static Future<LudoAnalyticsState> production() async {
    return LudoAnalyticsState(
      saveStore: await ludoDefaultSaveStore(),
      appContext: runtimeAppContext(identity: ludoAnalyticsStateIdentity),
    );
  }

  bool _loaded = false;
  bool _isFirstSession = false;
  bool _referrerRead = false;
  final Set<String> _marks = {};

  /// `true` when no analytics state existed before this launch: this is the
  /// first session of the install (an app update from a build before task 30
  /// also reads as one, once).
  bool get isFirstSession => _isFirstSession;

  bool get referrerRead => _referrerRead;

  /// Reads the saved state and records that this install has now run. Safe to
  /// call more than once; only the first call reads.
  Future<void> load({DateTime Function() now = DateTime.now}) async {
    if (_loaded) return;
    _loaded = true;
    Map<String, Object?>? payload;
    try {
      payload = (await saveStore.read(appContext))?.payload;
    } on Object {
      payload = null;
    }
    if (payload == null) {
      _isFirstSession = true;
    } else {
      _referrerRead = payload['referrer_read'] == true;
      final marks = payload['marks'];
      if (marks is List) {
        _marks.addAll(marks.whereType<String>());
      }
    }
    await _save(now);
  }

  bool hasMark(String key) => _marks.contains(key);

  /// Records a one-time marker. Returns `false` when it was already set.
  Future<bool> setMark(
    String key, {
    DateTime Function() now = DateTime.now,
  }) async {
    if (!_marks.add(key)) return false;
    await _save(now);
    return true;
  }

  Future<void> markReferrerRead({
    DateTime Function() now = DateTime.now,
  }) async {
    if (_referrerRead) return;
    _referrerRead = true;
    await _save(now);
  }

  Future<void> _save(DateTime Function() now) async {
    try {
      await saveStore.write(
        appContext,
        SaveEnvelope.create(
          context: appContext,
          schemaVersion: ludoAnalyticsStateSchemaVersion,
          savedAt: now(),
          payload: {
            'referrer_read': _referrerRead,
            'marks': _marks.toList()..sort(),
          },
        ),
      );
    } on Object {
      // Persistence is best-effort; analytics must never break the app.
    }
  }
}
