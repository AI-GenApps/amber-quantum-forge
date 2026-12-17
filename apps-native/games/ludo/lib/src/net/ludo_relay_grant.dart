/// Relay tokens for the Ludo client (epic 33, milestone 7): asks
/// `POST /api/games/ludo/matches/:matchId/relay-token` (one request at a
/// time), caches the answer until the `expiresAt` it carries, and reads "this
/// server will not give one" (relay off, not a player of the match, an
/// address that is not `wss://`) as `null` so the caller keeps its other
/// transports.
library;

import 'package:platform_core/platform_core.dart' show Clock, SystemClock;

import 'ludo_net_log.dart';
import 'ludo_relay_wire.dart';
import 'ludo_wire_json.dart' show LudoApiException;

/// Relay tokens live 10 minutes (`RELAY_TOKEN_TTL_SECONDS`); they are only
/// checked when the socket opens. Used when an answer carries no usable
/// `expiresAt`, and as the longest a token is ever cached.
const ludoRelayTokenTtl = Duration(minutes: 10);

/// A cached token is replaced this long before it expires, so one never
/// opens a socket late.
const ludoRelayTokenRefreshMargin = Duration(seconds: 30);

abstract interface class LudoRelayGrants {
  /// A token for the match's room: the cached one while it has more than the
  /// refresh margin left, otherwise a new one (always a new one when
  /// [fresh], after a socket the relay turned away). `null` when this server
  /// will not give one, or gives an address the client must not open (not
  /// `wss://`). Throws on a failure worth retrying (network, server error).
  Future<LudoRelayToken?> get({bool fresh = false});
}

/// Fetches one token; throws [LudoApiException] on an HTTP error answer.
typedef LudoRelayTokenRequest = Future<LudoRelayToken> Function();

final class CachingLudoRelayGrants implements LudoRelayGrants {
  CachingLudoRelayGrants({
    required this.request,
    this.allowInsecure = false,
    Clock? clock,
  }) : _clock = clock ?? const SystemClock();

  final LudoRelayTokenRequest request;

  /// Debug builds only: also accept `ws://` to a loopback host.
  final bool allowInsecure;
  final Clock _clock;

  LudoRelayToken? _cached;
  DateTime? _usableUntil;
  Future<LudoRelayToken?>? _inflight;

  @override
  Future<LudoRelayToken?> get({bool fresh = false}) {
    final cached = _cached;
    final usableUntil = _usableUntil;
    if (!fresh &&
        cached != null &&
        usableUntil != null &&
        _clock.now().isBefore(usableUntil)) {
      return Future.value(cached);
    }
    // One request at a time: callers that arrive while it is out share its
    // answer (a failure reaches all of them, and the next call asks again).
    return _inflight ??= _fetch().whenComplete(() => _inflight = null);
  }

  Future<LudoRelayToken?> _fetch() async {
    _cached = null;
    _usableUntil = null;
    final LudoRelayToken token;
    try {
      token = await request();
    } on LudoApiException catch (error) {
      // 503: relay off. 404: not a player of this match. Neither gets better
      // by asking again.
      if (error.statusCode == 503 || error.statusCode == 404) return null;
      rethrow;
    }
    if (!ludoRelayUrlAllowed(token.url, allowInsecure: allowInsecure)) {
      // Never open a socket the server pointed at in the clear (or at no
      // socket at all): the board keeps its other transports.
      ludoNetLog('relay token rejected: socket address is not wss');
      return null;
    }
    final now = _clock.now();
    _cached = token;
    _usableUntil = now.add(_cacheFor(token, now));
    return token;
  }

  /// How long [token] may be reused: until its `expiresAt` less the refresh
  /// margin, never longer than the documented lifetime less the margin (a
  /// wrong device clock must not stretch it), never negative. Without a
  /// usable `expiresAt`, the documented lifetime less the margin.
  Duration _cacheFor(LudoRelayToken token, DateTime now) {
    final longest = ludoRelayTokenTtl - ludoRelayTokenRefreshMargin;
    final expiresAt = token.expiresAt;
    if (expiresAt == null) return longest;
    final left = expiresAt.difference(now) - ludoRelayTokenRefreshMargin;
    if (left <= Duration.zero) return Duration.zero;
    return left < longest ? left : longest;
  }
}
