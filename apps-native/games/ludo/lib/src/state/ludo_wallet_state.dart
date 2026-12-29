/// Cached wallet/progression state (task 26e): coins, diamonds, level, xp
/// and xp-required-for-next-level, refreshed from task 26b's `wallet`/
/// `profile` routes via [LudoGateway] on app foreground/lobby entry.
///
/// Read-only when offline: a failed [refresh] (no network, an unavailable
/// auth controller, or a decoded [LudoApiException]/[LudoProtocolException])
/// leaves the last-synced snapshot in place and flips [isOffline], per
/// research.md section 4's "what must work offline" guidance and task 24's
/// guarded-Firebase pattern — this never throws out of [refresh]; callers
/// observe [isOffline] instead of catching.
library;

import 'package:flutter/foundation.dart';

import '../net/ludo_auth_controller.dart';
import '../net/ludo_gateway.dart';
import '../net/ludo_net_log.dart';
import 'ludo_level_curve.dart';
import 'ludo_offline_xp_queue.dart';

/// The wallet/progression snapshot [LudoWalletState] caches, read by the
/// HUD chips and the profile/settings surface.
class LudoWalletState extends ChangeNotifier {
  LudoWalletState({
    required this.gateway,
    required this.authController,
    this.offlineXpQueue,
  });
  final LudoOfflineXpQueue? offlineXpQueue;

  final LudoGateway gateway;
  final LudoAuthController authController;

  int _coins = 0;
  int _diamonds = 0;
  int _level = 1;
  int _xp = 0;
  int _xpRequiredForNextLevel = 100;
  bool _isOffline = false;
  bool _hasSynced = false;
  bool _coinTablesEnabled = false;

  /// Whether the server currently allows online coin-stake tables (its
  /// `coinTablesEnabled` economy flag, read from `GET wallet`). Defaults to
  /// `false` and stays `false` when the server omits the flag or has never
  /// been reached, so no entry-fee/pot UI shows unless the server opts in.
  /// Owner decision 2026-12-14: off for v1.
  bool get coinTablesEnabled => _coinTablesEnabled;

  int get coins => _coins;
  int get diamonds => _diamonds;
  int get level => _level;

  /// LIFETIME XP, cumulative since level 1 (the server's `xp`), not the XP
  /// inside the current level. See [xpIntoLevel].
  int get xp => _xp;

  /// The XP span of the current level (the server's
  /// `xpRequiredForNextLevel`), not the lifetime XP needed to reach the next
  /// one.
  int get xpRequiredForNextLevel => _xpRequiredForNextLevel;

  /// XP earned inside the current level (`xp` minus the XP needed to reach
  /// this level), or `null` when it cannot be stated honestly: the server's
  /// level span differs from this app's copy of the curve (the server curve
  /// changed), or the values do not fit together. See `ludo_level_curve.dart`.
  int? get xpIntoLevel => ludoXpIntoLevel(
    level: _level,
    xp: _xp,
    serverXpRequired: _xpRequiredForNextLevel,
  );

  /// Whether [xpProgress] is a real fraction rather than the `0.0` fallback.
  bool get xpProgressKnown =>
      xpIntoLevel != null && _xpRequiredForNextLevel > 0;

  /// The XP bar's fraction filled toward the next level, `0.0`-`1.0`.
  /// `0.0` when [xpProgressKnown] is `false`: no fraction is invented.
  double get xpProgress {
    final into = xpIntoLevel;
    if (into == null || _xpRequiredForNextLevel <= 0) return 0;
    return (into / _xpRequiredForNextLevel).clamp(0, 1).toDouble();
  }

  /// `true` once [refresh] has succeeded at least once this session, so
  /// callers can distinguish "never synced" (show a placeholder) from
  /// "synced, then went offline" (show the last-known snapshot).
  bool get hasSynced => _hasSynced;

  /// `true` if the most recent [refresh] could not reach the server. The
  /// cached snapshot above is left unchanged, so HUD chips keep showing
  /// the last-synced values rather than blanking out.
  bool get isOffline => _isOffline;

  Future<LudoXpClaimResult?> flushXp(
    LudoOfflineXpQueue queue,
    String uid,
  ) async {
    final generation = authController.playerChanges.value;
    bool samePlayer() =>
        generation == authController.playerChanges.value &&
        authController.state?.uid == uid;
    var gained = 0;
    var refused = false;
    final result = await queue.flush<LudoXpClaimResult>(
      now: gateway.xpNow,
      onRefused: () => refused = true,
      uid: uid,
      claim: (batch) async {
        final token = await authController.ensureGameToken();
        if (!samePlayer()) throw StateError('XP player changed');
        final reply = await gateway.claimXp(
          xpDelta: batch.xpDelta,
          claimId: batch.claimId,
          elapsedMs: batch.elapsedMs,
          matchesCompleted: batch.matchesCompleted,
          gameToken: token,
        );
        gained += reply.levelsGained;
        return reply;
      },
    );
    if (result == null) {
      if (refused) throw StateError('XP refused');
      return null;
    }
    final pending = await queue.load() != null;
    if (!samePlayer()) return null;
    return LudoXpClaimResult(
      idempotent: result.idempotent,
      xp: result.xp,
      level: result.level,
      xpRequiredForNextLevel: result.xpRequiredForNextLevel,
      levelsGained: gained,
      pending: pending,
      refused: refused,
    );
  }

  Future<void> refreshWithPendingXp(
    void Function(int level, int coins, int diamonds) levelUp,
  ) async {
    await refresh();
    final uid = authController.state?.uid;
    if (uid == null || isOffline) return;
    try {
      final queue = offlineXpQueue ?? await LudoOfflineXpQueue.production();
      final beforeCoins = coins;
      final beforeDiamonds = diamonds;
      final result = await flushXp(queue, uid);
      if (result != null) {
        applyXpClaimResult(result);
        await refresh();
        if (result.levelsGained > 0 && uid == authController.state?.uid) {
          levelUp(
            result.level,
            (coins - beforeCoins).clamp(0, coins),
            (diamonds - beforeDiamonds).clamp(0, diamonds),
          );
        }
      }
    } on Object catch (error) {
      ludoNetLog('XP retry failed: ${error.runtimeType}');
    }
  }

  /// Refreshes the cached snapshot from `GET wallet` and `GET profile`.
  /// Never throws: a failure (network, auth, or protocol) only sets
  /// [isOffline] and leaves the previous snapshot in place.
  Future<void> refresh() async {
    try {
      final gameToken = await authController.ensureGameToken();
      final uid = authController.state?.uid;
      final wallet = await gateway.getWallet(gameToken: gameToken);
      final profile = await gateway.getProfile(gameToken: gameToken);
      if (uid != authController.state?.uid) return;
      _coins = wallet.coins;
      _diamonds = wallet.diamonds;
      _coinTablesEnabled = wallet.coinTablesEnabled;
      _level = profile.level;
      _xp = profile.xp;
      _xpRequiredForNextLevel = profile.xpRequiredForNextLevel;
      _isOffline = false;
      _hasSynced = true;
    } on Object {
      _isOffline = true;
    }
    notifyListeners();
  }

  /// Forgets the snapshot, when another player takes over the device.
  void reset() {
    _coins = 0;
    _diamonds = 0;
    _level = 1;
    _xp = 0;
    _xpRequiredForNextLevel = 100;
    _isOffline = false;
    _hasSynced = false;
    _coinTablesEnabled = false;
    notifyListeners();
  }

  /// Applies a wallet delta already confirmed by the server (e.g. a
  /// starter-grant or daily-reward-claim response) without a round trip.
  void applyWalletSnapshot({required int coins, required int diamonds}) {
    _coins = coins;
    _diamonds = diamonds;
    notifyListeners();
  }

  /// Applies an `xp/claim` result (from [LudoOfflineXpQueue.flush] or a
  /// direct online claim) onto the cached progression.
  void applyXpClaimResult(LudoXpClaimResult result) {
    _xp = result.xp;
    _level = result.level;
    _xpRequiredForNextLevel = result.xpRequiredForNextLevel;
    notifyListeners();
  }
}
