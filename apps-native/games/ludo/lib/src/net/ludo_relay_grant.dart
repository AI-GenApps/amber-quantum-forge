/// Relay tokens for the Ludo client (epic 33, milestone 7): asks
/// `POST /api/games/ludo/matches/:matchId/relay-token`, caches the answer for
/// its fixed lifetime, and reads "this server will not give one" (relay off,
/// not a player of the match) as `null` so the caller keeps its other
/// transports.
library;

import 'package:platform_core/platform_core.dart' show Clock, SystemClock;

import 'ludo_relay_wire.dart';
import 'ludo_wire_json.dart' show LudoApiException;

/// Relay tokens live 10 minutes (`RELAY_TOKEN_TTL_SECONDS`); they are only
/// checked when the socket opens.
const ludoRelayTokenTtl = Duration(minutes: 10);

/// A cached token is replaced this long before it expires, so one never
/// opens a socket late.
const ludoRelayTokenRefreshMargin = Duration(minutes: 1);

abstract interface class LudoRelayGrants {
  /// A token for the match's room: the cached one while it has more than the
  /// refresh margin left, otherwise a new one (always a new one when
  /// [fresh], after a socket the relay turned away). `null` when this server
  /// will not give one. Throws on a failure worth retrying (network, server
  /// error).
  Future<LudoRelayToken?> get({bool fresh = false});
}

/// Fetches one token; throws [LudoApiException] on an HTTP error answer.
typedef LudoRelayTokenRequest = Future<LudoRelayToken> Function();

final class CachingLudoRelayGrants implements LudoRelayGrants {
  CachingLudoRelayGrants({required this.request, Clock? clock})
    : _clock = clock ?? const SystemClock();

  final LudoRelayTokenRequest request;
  final Clock _clock;

  LudoRelayToken? _cached;
  DateTime? _usableUntil;

  @override
  Future<LudoRelayToken?> get({bool fresh = false}) async {
    final cached = _cached;
    final usableUntil = _usableUntil;
    if (!fresh &&
        cached != null &&
        usableUntil != null &&
        _clock.now().isBefore(usableUntil)) {
      return cached;
    }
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
    if (!_isUsableUrl(token.url)) return null;
    _cached = token;
    _usableUntil = _clock.now().add(
      ludoRelayTokenTtl - ludoRelayTokenRefreshMargin,
    );
    return token;
  }

  bool _isUsableUrl(String url) {
    final uri = Uri.tryParse(url);
    return uri != null &&
        uri.host.isNotEmpty &&
        (uri.scheme == 'wss' || uri.scheme == 'ws');
  }
}
