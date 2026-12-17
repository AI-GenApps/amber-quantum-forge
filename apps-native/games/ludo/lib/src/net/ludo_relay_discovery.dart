/// Whether the Ludo client may use the relay (epic 33, milestone 7), read from
/// the API's public config (`GET /api/config/app-metadata`): the server adds
/// `match_relay.wsUrl` while the relay is fully configured, and the feature
/// flag `ludoRealtimeRelay` set to `false` turns the client's use of it off
/// (a kill switch: absent or `true` leaves the relay on). Without a relay
/// address Ludo keeps Firestore and HTTP polling.
library;

import 'package:platform_core/platform_core.dart' show Clock, SystemClock;

import 'ludo_net_log.dart';
import 'ludo_relay_wire.dart' show ludoRelayUrlAllowed;
import 'ludo_wire_json.dart' show LudoJson;

/// The `feature_flags` entry that switches the Ludo relay client off.
const ludoRelayKillSwitchFlag = 'ludoRealtimeRelay';

/// How long an answer is trusted before the config is read again (flipping
/// the flag takes effect then).
const ludoRelayPositiveTtl = Duration(minutes: 5);

/// A failed read is retried sooner, but not on every match open.
const ludoRelayNegativeTtl = Duration(seconds: 30);

/// True when [config] names a relay socket address and the kill switch is
/// not thrown. Only `wss://` is accepted; [allowInsecure] (debug builds) also
/// accepts `ws://` to a loopback host (see [ludoRelayUrlAllowed]).
bool ludoRelayEnabledIn(LudoJson config, {bool allowInsecure = false}) {
  final flags = config['feature_flags'];
  if (flags is Map && flags[ludoRelayKillSwitchFlag] == false) return false;
  final relay = config['match_relay'];
  if (relay is! Map) return false;
  final wsUrl = relay['wsUrl'];
  if (wsUrl is! String) return false;
  final allowed = ludoRelayUrlAllowed(wsUrl, allowInsecure: allowInsecure);
  if (!allowed) ludoNetLog('relay discovery rejected the socket address');
  return allowed;
}

/// Answers "may this client use the relay?", caching the answer.
final class LudoRelayDiscovery {
  LudoRelayDiscovery({
    required this.fetchConfig,
    this.allowInsecure = false,
    Clock? clock,
  }) : _clock = clock ?? const SystemClock();

  /// Reads the public config (`LudoGateway.getAppMetadata`).
  final Future<LudoJson> Function() fetchConfig;
  final bool allowInsecure;
  final Clock _clock;

  bool? _answer;
  DateTime? _until;
  Future<bool>? _inflight;

  Future<bool> enabled() {
    final answer = _answer;
    final until = _until;
    if (answer != null && until != null && _clock.now().isBefore(until)) {
      return Future.value(answer);
    }
    return _inflight ??= _read().whenComplete(() => _inflight = null);
  }

  Future<bool> _read() async {
    try {
      final enabled = ludoRelayEnabledIn(
        await fetchConfig(),
        allowInsecure: allowInsecure,
      );
      _remember(enabled, ludoRelayPositiveTtl);
      return enabled;
    } on Object catch (error) {
      ludoNetLog('relay discovery failed ${error.runtimeType}');
      _remember(false, ludoRelayNegativeTtl);
      return false;
    }
  }

  void _remember(bool enabled, Duration ttl) {
    _answer = enabled;
    _until = _clock.now().add(ttl);
  }
}
