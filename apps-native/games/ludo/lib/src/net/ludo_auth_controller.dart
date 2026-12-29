/// Guest-first Ludo identity, saved with Apple or Google when the player
/// wants it (task 24).
///
/// Flow (matches task 23's documented sequence exactly):
/// 1. Firebase anonymous sign-in (`firebase_auth`'s `signInAnonymously`) if
///    not already signed in.
/// 2. `POST /api/auth/exchange` with the Firebase ID token -> API access
///    token.
/// 3. `POST /games/ludo/:environment/session` with the API access token
///    -> a short-lived Ludo game token (`SESSION_TOKEN_TTL_SECONDS` = 300s
///    server-side).
///
/// The game token is cached and silently refreshed (re-running step 3, or
/// steps 2-3 if the API access token itself expired) whenever a caller
/// asks for one within [_refreshMargin] of expiry.
///
/// Saving a guest profile links the Apple or Google credential onto the
/// *same* Firebase user, which keeps its `uid`, so wallet, XP and items stay
/// where they are; only a fresh token exchange follows. Every change of
/// identity (link, switch, sign out, account deletion) runs on its own: token
/// requests wait for it, and one already in flight is thrown away, so a token
/// for the previous player is never cached for the next.
library;

import 'dart:async';

import 'package:flutter/foundation.dart' show ValueListenable, ValueNotifier;
import 'package:platform_core/platform_core.dart' show Clock, SystemClock;

import 'ludo_auth_outcomes.dart';
import 'ludo_firebase_gateway.dart';
import 'ludo_gateway.dart';
import 'ludo_net_log.dart';
import 'ludo_wire_json.dart';

export 'ludo_auth_outcomes.dart';
export 'ludo_firebase_gateway.dart' show LudoSignInProvider;

/// Why [LudoAuthController.ensureGameToken] could not produce a token —
/// every value here is a normal, displayable state, never a bug.
enum LudoAuthFailureReason {
  /// No Firebase config present at build time (`ensureLudoFirebaseInitialized`
  /// returned `false`). The lobby's Online tiles must show "unavailable",
  /// not crash or retry forever.
  firebaseUnavailable,

  /// A network/transport error talking to the API.
  network,

  /// The server rejected the request (a decoded [LudoApiException] or
  /// [LudoProtocolException]).
  server,
}

final class LudoAuthFailure implements Exception {
  const LudoAuthFailure(this.reason, this.cause);

  final LudoAuthFailureReason reason;
  final Object cause;

  @override
  String toString() => 'LudoAuthFailure($reason, $cause)';
}

/// The controller's current, observable identity state.
final class LudoAuthState {
  const LudoAuthState({required this.uid, required this.isLinked});

  /// Stable Firebase UID — the `subject` on every Ludo game token,
  /// unchanged across linking per task 23.
  final String uid;

  /// Whether a non-anonymous provider (Apple or Google) has been linked.
  final bool isLinked;
}

/// Thrown inside a token request that started before the identity changed.
final class _LudoIdentityChanged implements Exception {
  const _LudoIdentityChanged();
}

final class LudoAuthController {
  LudoAuthController({
    required this.gateway,
    required this.firebaseAuth,
    required this.googleSignIn,
    this.appleSignIn = const UnsupportedLudoAppleSignInGateway(),
    this.onAccountReplaced,
    this.onAccountSwitched,
    this.onAuthenticated,
    Clock? clock,
  }) : clock = clock ?? const SystemClock();

  final LudoGateway gateway;
  final LudoFirebaseAuthGateway firebaseAuth;
  final LudoGoogleSignInGateway googleSignIn;
  final LudoAppleSignInGateway appleSignIn;
  final Clock clock;

  /// Drops what this device stored for the previous player (queued offline
  /// XP, equipped themes) when another player takes over.
  final Future<void> Function()? onAccountReplaced;
  final Future<void> Function()? onAccountSwitched;
  final Future<void> Function(String uid)? onAuthenticated;

  /// How long before the server-declared expiry a cached token is treated
  /// as stale, so a call never races the token's real expiry.
  static const _refreshMargin = Duration(seconds: 30);

  String? _apiAccessToken;
  DateTime? _apiAccessTokenExpiresAt;
  String? _apiRefreshToken;
  String? _gameToken;
  DateTime? _gameTokenExpiresAt;
  LudoAuthState? _state;

  /// Counts identity changes; a token request only stores what it fetched
  /// while this is unchanged.
  int _epoch = 0;
  bool _forceIdTokenRefresh = false;
  Future<void>? _transition;
  final ValueNotifier<int> _playerChanges = ValueNotifier<int>(0);

  /// The current identity, once established by [ensureGameToken] or a
  /// sign-in. `null` before the first successful sign-in.
  LudoAuthState? get state => _state;

  /// Fires when another player takes over (switch, sign out, deletion), so
  /// screens drop the previous player's data and load again. Linking keeps
  /// the player, so it does not fire.
  ValueListenable<int> get playerChanges => _playerChanges;

  /// How the signed-in profile is saved, read from Firebase so it is right
  /// before the first token request.
  LudoAccountKind get accountKind {
    final LudoFirebaseUser? user;
    try {
      user = firebaseAuth.currentUser;
    } on LudoFirebaseUnavailableException {
      return LudoAccountKind.guest;
    }
    if (user == null || user.isAnonymous) return LudoAccountKind.guest;
    return user.providerIds.contains(LudoSignInProvider.apple.providerId)
        ? LudoAccountKind.apple
        : LudoAccountKind.google;
  }

  /// The sign-ins this device offers, Apple first where it exists.
  List<LudoSignInProvider> get signInProviders => [
    if (appleSignIn.isAvailable) LudoSignInProvider.apple,
    LudoSignInProvider.google,
  ];

  bool get _gameTokenFresh =>
      _gameToken != null &&
      _gameTokenExpiresAt != null &&
      clock.now().isBefore(_gameTokenExpiresAt!.subtract(_refreshMargin));

  /// Returns a valid, unexpired Ludo game token, signing in as a guest and
  /// exchanging for one if this is the first call, or silently refreshing
  /// it if the cached one is stale. Throws [LudoAuthFailure] (never a raw
  /// plugin/HTTP exception) on any failure, tagged with a
  /// [LudoAuthFailureReason] so the UI can render "connecting" vs.
  /// "unavailable" vs. "offline" distinctly.
  ///
  /// Single-flight: while a refresh is running, every other caller (the
  /// match-state poll, a command, a wallet read) awaits that same refresh
  /// instead of minting its own session in parallel.
  Future<String> ensureGameToken() {
    final transition = _transition;
    if (transition != null) return transition.then((_) => ensureGameToken());
    if (_gameTokenFresh) return Future.value(_gameToken!);
    final running = _gameTokenRefresh;
    if (running != null) return running;
    late final Future<String> refresh;
    refresh = _mintGameToken().whenComplete(() {
      if (identical(_gameTokenRefresh, refresh)) _gameTokenRefresh = null;
    });
    return _gameTokenRefresh = refresh;
  }

  Future<String>? _gameTokenRefresh;

  /// Returns a valid, unexpired API access token (the one `POST
  /// /api/auth/exchange` issued), signing in and exchanging first if there is
  /// none yet and rolling it forward when it has expired. For the few routes
  /// that take the API token instead of a game token (the relay token).
  ///
  /// Throws [LudoAuthFailure] when no identity can be established, and
  /// [LudoApiException] when the server refuses the refresh.
  Future<String> ensureApiAccessToken() async {
    // Establishes the identity and the first API token when there is none, and
    // waits out an identity change in flight.
    await ensureGameToken();
    final token = _apiAccessToken;
    if (token != null && !_apiAccessTokenExpired) return token;
    final epoch = _epoch;
    try {
      if (_apiRefreshToken != null) {
        try {
          await _refreshApiAccessToken(epoch);
          return _apiAccessToken!;
        } on LudoApiException {
          // Fall through to a full re-exchange below.
        }
      }
      await _exchangeOrStartOver(await _ensureFirebaseUser(), epoch);
      return _apiAccessToken!;
    } on _LudoIdentityChanged {
      // Another player took over while this ran: fetch theirs instead.
      return ensureApiAccessToken();
    }
  }

  /// Mints a game token with as few sequential round trips as possible
  /// (ludo-e2e r6 S8: re-auth on resume is on the critical path to the
  /// first state sync). The common case after a resume is one request,
  /// `POST session`; an API access token known to be expired skips the
  /// session call that would only answer 401 and goes straight to
  /// `/auth/refresh`. Every step is logged with its own time.
  Future<String> _mintGameToken() async {
    final total = Stopwatch()..start();
    final steps = <String>[];
    Future<T> step<T>(String name, Future<T> Function() run) async {
      final watch = Stopwatch()..start();
      try {
        return await run();
      } finally {
        steps.add('$name=${watch.elapsedMilliseconds}ms');
      }
    }

    final epoch = _epoch;
    try {
      final firebaseUser = await step('firebase-user', _ensureFirebaseUser);
      _checkEpoch(epoch);
      if (_apiAccessToken == null) {
        await _exchangeOrStartOver(firebaseUser, epoch, step: step);
        return _gameToken!;
      }
      if (!_apiAccessTokenExpired) {
        try {
          await step('session', () => _refreshSessionOnly(epoch));
          return _gameToken!;
        } on LudoApiException catch (error) {
          if (!error.isUnauthorized) {
            throw LudoAuthFailure(LudoAuthFailureReason.server, error);
          }
        }
      }
      _checkEpoch(epoch);
      // The API access token itself expired; roll it forward and retry once.
      if (_apiRefreshToken != null) {
        try {
          await step('api-refresh', () => _refreshApiAccessToken(epoch));
          await step('session', () => _refreshSessionOnly(epoch));
          return _gameToken!;
        } on LudoApiException {
          // Fall through to a full re-exchange below.
        }
      }
      await _exchangeOrStartOver(firebaseUser, epoch, step: step);
      return _gameToken!;
    } on _LudoIdentityChanged {
      // Another player took over while this ran: fetch theirs instead.
      return ensureGameToken();
    } finally {
      ludoNetLog('auth mint ${total.elapsedMilliseconds}ms ${steps.join(' ')}');
    }
  }

  bool get _apiAccessTokenExpired {
    final expiresAt = _apiAccessTokenExpiresAt;
    return expiresAt != null &&
        !clock.now().isBefore(expiresAt.subtract(_refreshMargin));
  }

  /// Saves the guest profile with [provider], keeping the uid and everything
  /// on it. Returns [LudoSignInConflict] when the account already has a
  /// profile. Throws [LudoAuthFailure] when it could not be tried.
  Future<LudoSignInOutcome> link(LudoSignInProvider provider) async {
    await _ensureFirebaseUser();
    final credential = await _prompt(provider);
    if (credential == null) return const LudoSignInCancelled();
    return _changeIdentity(() async {
      final user = await _ensureFirebaseUser();
      final LudoFirebaseUser linked;
      try {
        linked = await user.linkWithCredential(credential);
      } on LudoCredentialInUseException catch (error) {
        return LudoSignInConflict(error.credential);
      } on LudoSignInException catch (error) {
        throw _signInFailure(error);
      } on LudoFirebaseUnavailableException catch (error) {
        throw LudoAuthFailure(LudoAuthFailureReason.firebaseUnavailable, error);
      }
      await _adopt(linked);
      return LudoSignedIn(provider);
    });
  }

  /// Leaves the guest profile behind and loads the one [conflict] found.
  Future<LudoSignInOutcome> switchTo(LudoSignInConflict conflict) async {
    try {
      return await _signInWith(conflict.credential);
    } on LudoSignInException catch (error) {
      if (error.kind != LudoSignInErrorKind.staleCredential) {
        throw _signInFailure(error);
      }
    }
    // Firebase would not take the credential twice: ask the provider again.
    final fresh = await _prompt(conflict.provider);
    if (fresh == null) return const LudoSignInCancelled();
    try {
      return await _signInWith(fresh);
    } on LudoSignInException catch (error) {
      throw _signInFailure(error);
    }
  }

  /// "Already have a profile? Sign in": loads the profile of [provider]'s
  /// account. An account with no profile yet takes the guest one instead, so
  /// nothing is lost.
  Future<LudoSignInOutcome> signInExisting(LudoSignInProvider provider) async {
    final outcome = await link(provider);
    return outcome is LudoSignInConflict ? switchTo(outcome) : outcome;
  }

  /// Signs out to a new guest. The signed-out profile stays on the server.
  Future<void> signOut() => _changeIdentity(_startFreshGuest);

  /// Deletes the player's Ludo account, then starts a new guest. Throws
  /// [LudoAuthFailure], changing nothing on this device, when the server did
  /// not confirm it; calling it again finishes the job.
  Future<void> deleteAccount() => _changeIdentity(() async {
    try {
      await _sendDeletion();
    } on LudoFirebaseUserGoneException {
      // Only the deletion itself removes a user: an earlier try got through.
    } on LudoApiException catch (error) {
      throw LudoAuthFailure(LudoAuthFailureReason.server, error);
    } on LudoSignInException catch (error) {
      throw _signInFailure(error);
    }
    await _startFreshGuest();
  });

  Future<void> _sendDeletion() async {
    final user = await _ensureFirebaseUser();
    if (_apiAccessToken == null || _apiAccessTokenExpired) {
      await _exchange(user, _epoch);
    }
    Future<void> send() => _guardedApiCall(
      () => gateway.deleteAccount(apiAccessToken: _apiAccessToken!),
    );
    try {
      await send();
    } on LudoApiException catch (error) {
      if (!error.isUnauthorized) rethrow;
      await _exchange(user, _epoch);
      await send();
    }
  }

  Future<LudoSignInOutcome> _signInWith(LudoAuthCredential credential) =>
      _changeIdentity(() async {
        final LudoFirebaseUser user;
        try {
          user = await firebaseAuth.signInWithCredential(credential);
        } on LudoSignInException catch (error) {
          if (error.kind == LudoSignInErrorKind.otherMethod) {
            return LudoSignInOtherMethod(credential.provider);
          }
          rethrow;
        } on LudoFirebaseUnavailableException catch (error) {
          throw LudoAuthFailure(
            LudoAuthFailureReason.firebaseUnavailable,
            error,
          );
        }
        _resetSession();
        await _forgetPreviousPlayer(switching: true);
        await _adopt(user);
        return LudoSignedIn(credential.provider);
      });

  Future<LudoAuthCredential?> _prompt(LudoSignInProvider provider) async {
    try {
      switch (provider) {
        case LudoSignInProvider.apple:
          return await appleSignIn.signIn();
        case LudoSignInProvider.google:
          final result = await googleSignIn.signIn();
          return result == null
              ? null
              : LudoAuthCredential.google(
                  idToken: result.idToken,
                  accessToken: result.accessToken,
                );
      }
    } on LudoFirebaseUnavailableException catch (error) {
      throw LudoAuthFailure(LudoAuthFailureReason.firebaseUnavailable, error);
    } on Object catch (error) {
      throw LudoAuthFailure(LudoAuthFailureReason.network, error);
    }
  }

  /// Runs [change] on its own: other changes queue behind it, and
  /// [ensureGameToken] waits for it.
  Future<T> _changeIdentity<T>(Future<T> Function() change) async {
    while (_transition != null) {
      await _transition;
    }
    final done = Completer<void>();
    _transition = done.future;
    try {
      return await change();
    } finally {
      _transition = null;
      done.complete();
    }
  }

  /// Makes [user] the session's player and exchanges for their tokens. The
  /// Firebase side has already happened, so a server that cannot be reached
  /// is only logged: the next [ensureGameToken] exchanges again.
  Future<void> _adopt(LudoFirebaseUser user) async {
    _resetSession();
    // `/exchange` must see the new provider, not the cached token's claims.
    _forceIdTokenRefresh = true;
    _state = LudoAuthState(uid: user.uid, isLinked: !user.isAnonymous);
    await _tryExchange(user);
  }

  Future<void> _startFreshGuest() async {
    _resetSession();
    await googleSignIn.signOut();
    await firebaseAuth.signOut();
    await _forgetPreviousPlayer();
    try {
      await _tryExchange(await _ensureFirebaseUser());
    } on LudoAuthFailure catch (error) {
      ludoNetLog('auth new guest deferred ${error.reason.name}');
    }
  }

  Future<void> _tryExchange(LudoFirebaseUser user) async {
    try {
      await _exchangeAndSession(user, _epoch);
    } on Object catch (error) {
      ludoNetLog('auth exchange deferred ${error.runtimeType}');
    }
  }

  /// Listeners run inside the change, so what they request waits for it.
  Future<void> _forgetPreviousPlayer({bool switching = false}) async {
    try {
      final clear = switching
          ? onAccountSwitched ?? onAccountReplaced
          : onAccountReplaced;
      await clear?.call();
    } on Object catch (error) {
      ludoNetLog('auth local cleanup failed ${error.runtimeType}');
    }
    _playerChanges.value += 1;
  }

  void _resetSession() {
    _epoch += 1;
    _apiAccessToken = null;
    _apiAccessTokenExpiresAt = null;
    _apiRefreshToken = null;
    _gameToken = null;
    _gameTokenExpiresAt = null;
    _gameTokenRefresh = null;
    _state = null;
  }

  void _checkEpoch(int epoch) {
    if (epoch != _epoch) throw const _LudoIdentityChanged();
  }

  LudoAuthFailure _signInFailure(LudoSignInException error) => LudoAuthFailure(
    error.kind == LudoSignInErrorKind.network
        ? LudoAuthFailureReason.network
        : LudoAuthFailureReason.server,
    error,
  );

  Future<LudoFirebaseUser> _ensureFirebaseUser() async {
    final existing = firebaseAuth.currentUser;
    if (existing != null) return existing;
    try {
      final user = await firebaseAuth.signInAnonymously();
      _state = LudoAuthState(uid: user.uid, isLinked: !user.isAnonymous);
      return user;
    } on LudoFirebaseUnavailableException catch (error) {
      throw LudoAuthFailure(LudoAuthFailureReason.firebaseUnavailable, error);
    }
  }

  /// [_exchangeAndSession], replacing a guest whose Firebase user no longer
  /// exists (deleted while this device missed the answer) with a new one.
  Future<void> _exchangeOrStartOver(
    LudoFirebaseUser firebaseUser,
    int epoch, {
    Future<T> Function<T>(String name, Future<T> Function() run)? step,
  }) async {
    try {
      await _exchangeAndSession(firebaseUser, epoch, step: step);
    } on LudoFirebaseUserGoneException catch (error) {
      if (!firebaseUser.isAnonymous) {
        throw LudoAuthFailure(LudoAuthFailureReason.server, error);
      }
      await firebaseAuth.signOut();
      await _exchangeAndSession(await _ensureFirebaseUser(), epoch, step: step);
    } on LudoSignInException catch (error) {
      throw _signInFailure(error);
    }
  }

  /// `/auth/exchange` then `POST session`.
  Future<void> _exchangeAndSession(
    LudoFirebaseUser firebaseUser,
    int epoch, {
    Future<T> Function<T>(String name, Future<T> Function() run)? step,
  }) async {
    await _exchange(firebaseUser, epoch, step: step);
    Future<void> session() => _refreshSessionOnly(epoch);
    await (step == null ? session() : step<void>('session', session));
  }

  /// `/auth/exchange`. The Firebase ID token is only force-refreshed after a
  /// change of identity (so `/exchange` sees the new provider); otherwise the
  /// SDK's cached token is used, which it renews by itself when expired,
  /// saving a Google round trip on every re-exchange.
  Future<void> _exchange(
    LudoFirebaseUser firebaseUser,
    int epoch, {
    Future<T> Function<T>(String name, Future<T> Function() run)? step,
  }) async {
    Future<T> run<T>(String name, Future<T> Function() body) =>
        step == null ? body() : step<T>(name, body);
    final idToken = await run(
      'id-token',
      () => _guardedFirebaseCall(
        () => firebaseUser.getIdToken(forceRefresh: _forceIdTokenRefresh),
      ),
    );
    final tokens = await run(
      'exchange',
      () => _guardedApiCall(() => gateway.exchangeFirebaseIdToken(idToken)),
    );
    _checkEpoch(epoch);
    _forceIdTokenRefresh = false;
    _setApiTokens(tokens);
    _state = LudoAuthState(
      uid: firebaseUser.uid,
      isLinked: !firebaseUser.isAnonymous,
    );
    if (onAuthenticated != null) {
      try {
        await onAuthenticated!(firebaseUser.uid);
      } on Object catch (error) {
        ludoNetLog('XP owner save failed: ${error.runtimeType}');
      }
      _checkEpoch(epoch);
    }
  }

  void _setApiTokens(LudoApiAuthTokens tokens) {
    _apiAccessToken = tokens.accessToken;
    _apiRefreshToken = tokens.refreshToken;
    _apiAccessTokenExpiresAt = tokens.expiresIn > 0
        ? clock.now().add(Duration(seconds: tokens.expiresIn))
        : null;
  }

  Future<void> _refreshSessionOnly(int epoch) async {
    _checkEpoch(epoch);
    final session = await _guardedApiCall(
      () => gateway.exchangeSession(apiAccessToken: _apiAccessToken!),
    );
    _checkEpoch(epoch);
    _gameToken = session.gameToken;
    _gameTokenExpiresAt = clock.now().add(Duration(seconds: session.expiresIn));
  }

  Future<void> _refreshApiAccessToken(int epoch) async {
    _checkEpoch(epoch);
    final tokens = await _guardedApiCall(
      () => gateway.refreshApiAccessToken(_apiRefreshToken!),
    );
    _checkEpoch(epoch);
    _setApiTokens(tokens);
  }

  Future<T> _guardedFirebaseCall<T>(Future<T> Function() call) async {
    try {
      return await call();
    } on LudoFirebaseUnavailableException catch (error) {
      throw LudoAuthFailure(LudoAuthFailureReason.firebaseUnavailable, error);
    }
  }

  Future<T> _guardedApiCall<T>(Future<T> Function() call) async {
    try {
      return await call();
    } on LudoApiException {
      rethrow;
    } on LudoProtocolException catch (error) {
      throw LudoAuthFailure(LudoAuthFailureReason.server, error);
    } on Object catch (error) {
      throw LudoAuthFailure(LudoAuthFailureReason.network, error);
    }
  }
}
