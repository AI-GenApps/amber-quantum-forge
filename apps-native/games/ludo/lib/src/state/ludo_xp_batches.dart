part of 'ludo_offline_xp_queue.dart';

/// Schema version for [LudoPendingXpDelta.toJson]/`fromJson`.
const ludoOfflineXpQueueSchemaVersion = 3;

/// Per-match XP for a win, mirroring `economy-config.ts`'s
/// `xp.matchWinXp` (`.agents/games/ludo-vortex/economy.md`'s 100/40
/// table) — the server re-derives and caps this independently
/// (`wallet-routes.ts`'s plausibility check), so a client-side drift here
/// only risks a claim being rejected as implausible, never an over-grant.
const ludoMatchWinXp = 100;

/// Per-match XP for a loss, mirroring `economy-config.ts`'s
/// `xp.matchLossXp`.
const ludoMatchLossXp = 40;

final ludoOfflineXpQueueIdentity = AppIdentity(
  stableId: 'ludo_offline_xp_queue',
  canonicalName: 'Ludo Offline XP Queue',
  publicTitle: 'Ludo Offline XP Queue',
  subtitle: 'Ludo Offline XP Queue',
);

/// A pending, not-yet-confirmed XP claim: the coalesced sum of one or more
/// local match results, plus the `claim_id` the whole batch is submitted
/// under (stable across retries of the same batch, so a retry after a
/// partial failure never risks being credited twice).
final class LudoPendingXpDelta {
  const LudoPendingXpDelta({
    required this.claimId,
    required this.xpDelta,
    required this.elapsedMs,
    required this.matchesCompleted,
  });

  final String claimId;
  final int xpDelta;
  final int elapsedMs;
  final int matchesCompleted;

  LudoPendingXpDelta coalesceWith({
    required int xpDelta,
    required int elapsedMs,
    required int matchesCompleted,
  }) => LudoPendingXpDelta(
    claimId: claimId,
    xpDelta: this.xpDelta + xpDelta,
    elapsedMs: this.elapsedMs + elapsedMs,
    matchesCompleted: this.matchesCompleted + matchesCompleted,
  );

  Map<String, Object?> toJson() => {
    'claim_id': claimId,
    'xp_delta': xpDelta,
    'elapsed_ms': elapsedMs,
    'matches_completed': matchesCompleted,
  };

  static LudoPendingXpDelta fromJson(Map<String, Object?> json) {
    final claimId = json['claim_id'];
    final xpDelta = json['xp_delta'];
    final elapsedMs = json['elapsed_ms'];
    final matchesCompleted = json['matches_completed'];
    if (claimId is! String ||
        claimId.isEmpty ||
        xpDelta is! int ||
        elapsedMs is! int ||
        matchesCompleted is! int) {
      throw const FormatException('Invalid offline XP queue save');
    }
    return LudoPendingXpDelta(
      claimId: claimId,
      xpDelta: xpDelta,
      elapsedMs: elapsedMs,
      matchesCompleted: matchesCompleted,
    );
  }
}

int _claimIdCounter = 0;

/// A fresh, unique idempotency key for a new queued batch, matching
/// `ludo_online_controller.dart`'s `_newIdempotencyKey` pattern.
String ludoNewOfflineXpClaimId() {
  _claimIdCounter += 1;
  return 'offline_xp-${DateTime.now().microsecondsSinceEpoch}-$_claimIdCounter';
}

const _dailyCap = 2000;

class _Batch {
  _Batch(this.delta, {this.sent = false, this.capDay});
  LudoPendingXpDelta delta;
  bool sent;
  String? capDay;
  Map<String, Object?> toJson() => {
    ...delta.toJson(),
    'sent': sent,
    'capDay': capDay,
  };
}

class _QueueData {
  _QueueData(this.uid, this.batches);
  String? uid;
  final List<_Batch> batches;
  factory _QueueData.decode(SaveEnvelope envelope) {
    final json = envelope.payload;
    if (envelope.schemaVersion == 1) {
      return _QueueData(null, [
        _Batch(LudoPendingXpDelta.fromJson(json), sent: true),
      ]);
    }
    final uid = json['uid'];
    final items = json['batches'];
    if (envelope.schemaVersion != ludoOfflineXpQueueSchemaVersion ||
        (uid != null && (uid is! String || uid.isEmpty)) ||
        items is! List) {
      throw const FormatException('Invalid XP queue');
    }
    final batches = <_Batch>[];
    for (final item in items) {
      if (item is! Map<String, Object?> ||
          item['sent'] is! bool ||
          (item['capDay'] != null && item['capDay'] is! String)) {
        throw const FormatException('Invalid XP batch');
      }
      batches.add(
        _Batch(
          LudoPendingXpDelta.fromJson(item),
          sent: item['sent'] as bool,
          capDay: item['capDay'] as String?,
        ),
      );
    }
    return _QueueData(uid as String?, batches);
  }
  void append(LudoPendingXpDelta next) {
    if (batches.isNotEmpty && !batches.last.sent) {
      final merged = batches.last.delta.coalesceWith(
        xpDelta: next.xpDelta,
        elapsedMs: next.elapsedMs,
        matchesCompleted: next.matchesCompleted,
      );
      if (merged.xpDelta <= _dailyCap &&
          merged.matchesCompleted <= merged.elapsedMs ~/ 20000 + 1 &&
          merged.xpDelta <= merged.matchesCompleted * ludoMatchWinXp) {
        batches.last.delta = merged;
        return;
      }
    }
    batches.add(_Batch(next));
  }
}
