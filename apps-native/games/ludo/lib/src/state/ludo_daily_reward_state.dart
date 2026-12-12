/// Daily reward calendar state (task 26h): the server's calendar read model
/// plus the claim action. The server decides the streak day, the amounts and
/// any Vortex Pass bonus; this class only loads and renders them, and applies
/// the server-confirmed balances to the shared wallet. It never throws:
/// failures surface as [isSignedOut], [isOffline] or [errorMessage].
library;

import 'package:flutter/foundation.dart';

import '../net/ludo_auth_controller.dart';
import '../net/ludo_gateway.dart';
import '../net/ludo_rewards_models.dart';
import '../net/ludo_wire_json.dart';
import 'ludo_wallet_state.dart';

class LudoDailyRewardState extends ChangeNotifier {
  LudoDailyRewardState({
    required this.gateway,
    required this.authController,
    required this.walletState,
  });

  final LudoGateway gateway;
  final LudoAuthController authController;
  final LudoWalletState walletState;

  LudoDailyRewardStatus? _status;
  LudoDailyRewardClaimResult? _lastClaim;
  bool _loading = false;
  bool _claiming = false;
  bool _isOffline = false;
  bool _isSignedOut = false;
  String? _errorMessage;

  /// The latest server read model, `null` until a [load] succeeds.
  LudoDailyRewardStatus? get status => _status;

  /// The result of the claim made in this session, if any.
  LudoDailyRewardClaimResult? get lastClaim => _lastClaim;
  bool get isLoading => _loading;
  bool get isClaiming => _claiming;

  /// `true` when the latest [load] or [claim] could not reach the server.
  bool get isOffline => _isOffline;

  /// `true` when the server refused this player's identity on the latest
  /// [load] or [claim], so signing in is the way forward, not retrying.
  /// Guests get a game token automatically, so this is not the normal guest
  /// state.
  bool get isSignedOut => _isSignedOut;
  String? get errorMessage => _errorMessage;

  /// `true` when a claim is available right now (drives the lobby badge).
  bool get isClaimable {
    final status = _status;
    return !_isSignedOut && status != null && !status.claimedToday;
  }

  /// Forgets the calendar, when another player takes over the device.
  void reset() {
    _status = null;
    _lastClaim = null;
    _isOffline = false;
    _isSignedOut = false;
    _errorMessage = null;
    notifyListeners();
  }

  Future<void> load() async {
    if (_loading) return;
    _loading = true;
    notifyListeners();
    try {
      final token = await authController.ensureGameToken();
      _status = await gateway.getDailyRewardStatus(gameToken: token);
      _isOffline = false;
      _isSignedOut = false;
    } on Object catch (error) {
      _recordFailure(error);
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  /// Claims today's reward. Returns `true` only when the server granted it.
  Future<bool> claim() async {
    if (_claiming || !isClaimable) return false;
    _claiming = true;
    _errorMessage = null;
    notifyListeners();
    try {
      final token = await authController.ensureGameToken();
      final result = await gateway.claimDailyReward(gameToken: token);
      _lastClaim = result;
      walletState.applyWalletSnapshot(
        coins: result.coins,
        diamonds: result.diamonds,
      );
      _isOffline = false;
      _claiming = false;
      await load();
      return true;
    } on LudoApiException catch (error) {
      if (_isIdentityRefusal(error)) {
        _recordFailure(error);
        _errorMessage = 'Sign in to claim your reward.';
        return false;
      }
      if (error.code == 'ludo_daily_reward_already_claimed') {
        _errorMessage = 'You already claimed today. Come back tomorrow.';
        _claiming = false;
        await load();
        return false;
      }
      _errorMessage = 'Could not claim your reward. Please try again.';
      return false;
    } on Object catch (error) {
      _recordFailure(error);
      _errorMessage = _isSignedOut
          ? 'Sign in to claim your reward.'
          : 'You are offline. Connect to claim your reward.';
      return false;
    } finally {
      _claiming = false;
      notifyListeners();
    }
  }

  void _recordFailure(Object error) {
    _isSignedOut = _isIdentityRefusal(error);
    _isOffline = !_isSignedOut;
  }

  static bool _isIdentityRefusal(Object error) => switch (error) {
    LudoApiException(statusCode: 401 || 403) => true,
    LudoAuthFailure(reason: LudoAuthFailureReason.server, :final cause) =>
      _isIdentityRefusal(cause),
    _ => false,
  };
}
