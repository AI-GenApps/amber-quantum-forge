import 'dart:async';

import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:platform_core/platform_core.dart';

import '../net/ludo_net_log.dart';
import '../net/ludo_wire_json.dart';
import '../telemetry/ludo_crash_reporter.dart';
import 'ludo_profile_settings.dart' show ludoDefaultSaveStore;

part 'ludo_xp_batches.dart';

class _QueueLock {
  Future<void> tail = Future.value();
  bool flushing = false;
}

class LudoOfflineXpQueue {
  LudoOfflineXpQueue({required this.saveStore, required this.appContext});

  final SaveStore saveStore;
  final AppContext appContext;

  static final _shared = ludoDefaultSaveStore().then(
    (store) => LudoOfflineXpQueue(
      saveStore: store,
      appContext: runtimeAppContext(identity: ludoOfflineXpQueueIdentity),
    ),
  );

  static Future<LudoOfflineXpQueue> production() => _shared;

  static final _files = <String, _QueueLock>{};
  static final _stores = Expando<Map<String, _QueueLock>>();
  late final _QueueLock _lock =
      (saveStore is JsonFileSaveStore
              ? _files
              : _stores[saveStore] ??= <String, _QueueLock>{})
          .putIfAbsent(
            appContext.identity.saveNamespaceFor(appContext.environment),
            _QueueLock.new,
          );

  Future<T> _serial<T>(Future<T> Function() work) {
    final result = _lock.tail.then((_) => work());
    _lock.tail = result.then<void>(
      (_) {},
      onError: (Object error) {
        ludoNetLog('XP storage failed: ${error.runtimeType}');
      },
    );
    return result;
  }

  Future<_QueueData?> _read() async {
    try {
      final envelope = await saveStore.read(appContext);
      return envelope == null ? null : _QueueData.decode(envelope);
    } on SaveValidationException catch (error) {
      ludoNetLog('XP save rejected: ${error.message}');
    } on FormatException {
      ludoNetLog('XP save unreadable');
    }
    return null;
  }

  Future<void> _write(_QueueData data, DateTime now) {
    if (data.batches.isEmpty) return saveStore.delete(appContext);
    return saveStore.write(
      appContext,
      SaveEnvelope.create(
        context: appContext,
        schemaVersion: ludoOfflineXpQueueSchemaVersion,
        savedAt: now,
        payload: {
          'uid': data.uid,
          'batches': [for (final batch in data.batches) batch.toJson()],
        },
      ),
    );
  }

  Future<LudoPendingXpDelta?> load() =>
      _serial(() async => (await _read())?.batches.firstOrNull?.delta);

  Future<void> enqueue({
    required String? uid,
    required int xpDelta,
    required int elapsedMs,
    required int matchesCompleted,
    DateTime Function() now = DateTime.now,
  }) => _serial(() async {
    if (!kDebugMode && saveStore is MemorySaveStore) {
      throw StateError('Persistent XP storage unavailable');
    }
    if (uid != null && uid.isEmpty) throw ArgumentError.value(uid, 'uid');
    final existing = await _read();
    if (existing?.uid != null && existing!.uid != uid) {
      throw StateError('Cannot merge XP for different players');
    }
    final data = existing ?? _QueueData(uid, []);
    data.uid ??= uid;
    data.append(
      LudoPendingXpDelta(
        claimId: ludoNewOfflineXpClaimId(),
        xpDelta: xpDelta,
        elapsedMs: elapsedMs,
        matchesCompleted: matchesCompleted,
      ),
    );
    await _write(data, now());
  });

  Future<void> clear() => _serial(() => saveStore.delete(appContext));

  Future<void> bindUnowned(String uid) => _serial(() async {
    if (uid.isEmpty) throw ArgumentError.value(uid, 'uid');
    final data = await _read();
    if (data == null || data.uid != null) return;
    data.uid = uid;
    await _write(data, DateTime.now());
  });

  Future<void> clearBound() => _serial(() async {
    if ((await _read())?.uid != null) await saveStore.delete(appContext);
  });

  Future<LudoPendingXpDelta?> _prepare(String uid, String day) =>
      _serial(() async {
        final data = await _read();
        if (data == null || data.uid != null && data.uid != uid) return null;
        final batch = data.batches
            .where((item) => item.capDay != day)
            .firstOrNull;
        if (batch == null) return null;
        if (!batch.sent || data.uid == null) {
          data.uid = uid;
          batch.sent = true;
          await _write(data, DateTime.now());
        }
        return batch.delta;
      });

  Future<bool> _finish(String uid, String id, String? capDay) => _serial(
    () async {
      final data = await _read();
      if (data == null || data.uid != uid) return false;
      final index = data.batches.indexWhere((item) => item.delta.claimId == id);
      if (index < 0) return false;
      if (capDay == null) {
        data.batches.removeAt(index);
      } else {
        data.batches[index].capDay = capDay;
      }
      await _write(data, DateTime.now());
      return true;
    },
  );

  Future<T?> flush<T>({
    required String uid,
    required Future<T> Function(LudoPendingXpDelta pending) claim,
    DateTime Function() now = DateTime.now,
    void Function()? onRefused,
  }) async {
    if (uid.isEmpty) throw ArgumentError.value(uid, 'uid');
    if (_lock.flushing) return null;
    _lock.flushing = true;
    String today() => now().toUtc().toIso8601String().substring(0, 10);
    try {
      T? result;
      while (true) {
        final batch = await _prepare(uid, today());
        if (batch == null) return result;
        String? capDay;
        try {
          result = await claim(batch);
        } on LudoApiException catch (error) {
          final capped =
              error.statusCode == 429 &&
              error.code == 'ludo_xp_daily_cap_exceeded';
          final invalid =
              error.statusCode == 422 &&
              (error.code == 'ludo_xp_claim_invalid' ||
                  error.code == 'ludo_xp_claim_implausible');
          if (capped && batch.xpDelta <= _dailyCap) {
            capDay = today();
            ludoNetLog('XP deferred: ${error.code}');
          } else if (invalid || capped) {
            ludoNetLog('XP refused: ${error.code}');
            unawaited(
              LudoCrashReporting.instance.reporter.recordError(
                StateError(error.code),
                StackTrace.current,
                reason: 'XP claim refused',
              ),
            );
            onRefused?.call();
          } else {
            ludoNetLog('XP deferred: ${error.code}');
            return result;
          }
        } on Object catch (error) {
          ludoNetLog('XP deferred: ${error.runtimeType}');
          return result;
        }
        if (!await _finish(uid, batch.claimId, capDay)) return null;
      }
    } finally {
      _lock.flushing = false;
    }
  }
}
