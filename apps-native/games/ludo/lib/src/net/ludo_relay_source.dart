/// A match-state source that listens to the realtime relay on top of the
/// sources Ludo already had (epic 33, milestone 7).
///
/// [LudoRelayMatchStateSource] wraps the existing source (the Firestore
/// listener with its HTTP poll underneath) and adds the relay socket:
///
/// - every relay `event` carries the same match view the Firestore mirror
///   holds; it goes straight to [states];
/// - after every join and on `resync_required` the HTTP snapshot is read
///   ([refresh]), so a frame the API never published still shows up;
/// - while the socket is joined the poll slows to
///   [ludoRelayHealthyPollInterval]; the moment it is lost the poll is back
///   at its normal rate (it never stopped, so nothing is missed);
/// - the socket follows the app lifecycle ([LudoNetLifecycle.subscribe]).
///
/// Whatever the relay does (never offered by the server, refused, down) the
/// wrapped source keeps the board current. The board orders and de-duplicates
/// views by content and `updated_at`, so a view delivered by several sources
/// applies once.
library;

import 'dart:async';

import 'ludo_gateway.dart';
import 'ludo_match_state_source.dart';
import 'ludo_net_lifecycle.dart';
import 'ludo_net_log.dart';
import 'ludo_relay_connection.dart';
import 'ludo_relay_discovery.dart';
import 'ludo_relay_grant.dart';
import 'ludo_relay_socket.dart';
import 'ludo_relay_wire.dart';
import 'ludo_session_models.dart' show LudoMatchView;
import 'ludo_wire_json.dart' show LudoApiException;

/// Signature of [LudoNetLifecycle.subscribe]; tests pass their own.
typedef LudoLifecycleSubscribe = void Function() Function({
  required void Function() onHide,
  required void Function() onShow,
});

final class LudoRelayMatchStateSource
    implements LudoMatchStateSource, LudoMatchPermanentFailureSource {
  LudoRelayMatchStateSource({
    required this.base,
    required LudoRelayGrants grants,
    required LudoRelaySocketFactory socketFactory,
    required Future<bool> Function() relayEnabled,
    this.healthyPollInterval = ludoRelayHealthyPollInterval,
    this.normalPollInterval = ludoMatchStatePollInterval,
    LudoLifecycleSubscribe? subscribeToLifecycle,
  }) {
    _baseStates = base.states.listen((view) {
      if (!_disposed) _controller.add(view);
    });
    _baseConnected = base.connected.listen((value) {
      if (!_disposed) _connectedController.add(value);
    });
    final Object baseSource = base;
    if (baseSource is LudoMatchPermanentFailureSource) {
      _baseFailures = baseSource.permanentFailures.listen((error) {
        if (!_disposed) _permanentFailureController.add(error);
      });
    }
    _connection = LudoRelayConnection(
      grants: grants,
      socketFactory: socketFactory,
      onEvent: _onEvent,
      onResync: _onResync,
      onHealthChanged: _onHealthChanged,
    );
    _unsubscribeLifecycle =
        (subscribeToLifecycle ?? LudoNetLifecycle.subscribe)(
          onHide: _connection.pause,
          onShow: _connection.resume,
        );
    unawaited(_start(relayEnabled));
  }

  /// The source the relay adds to: Firestore over polling, or polling alone.
  final LudoMatchStateSource base;

  /// Poll interval while the relay socket is joined.
  final Duration healthyPollInterval;

  /// Poll interval otherwise.
  final Duration normalPollInterval;

  late final LudoRelayConnection _connection;
  late final void Function() _unsubscribeLifecycle;
  late final StreamSubscription<LudoMatchView> _baseStates;
  late final StreamSubscription<bool> _baseConnected;
  StreamSubscription<LudoApiException>? _baseFailures;

  final _controller = StreamController<LudoMatchView>.broadcast();
  final _connectedController = StreamController<bool>.broadcast();
  final _permanentFailureController =
      StreamController<LudoApiException>.broadcast();
  bool _disposed = false;
  bool _resyncing = false;
  bool _resyncAgain = false;

  @override
  Stream<LudoMatchView> get states => _controller.stream;

  @override
  Stream<bool> get connected => _connectedController.stream;

  @override
  Stream<LudoApiException> get permanentFailures =>
      _permanentFailureController.stream;

  /// Whether the relay socket is joined right now. For tests and logs.
  bool get isRelayHealthy => _connection.isHealthy;

  Future<void> _start(Future<bool> Function() relayEnabled) async {
    final bool enabled;
    try {
      enabled = await relayEnabled();
    } on Object {
      return;
    }
    if (_disposed || !enabled) return;
    _connection.start();
  }

  void _onEvent(LudoRelayEvent event) {
    if (_disposed) return;
    final view = ludoMatchViewFromRelayEvent(event);
    if (view == null) {
      ludoNetLog('relay event skipped: not a match view');
      return;
    }
    _controller.add(view);
  }

  void _onResync() {
    if (_disposed) return;
    if (_resyncing) {
      // One snapshot read at a time; a request that arrives while it is out
      // may be for state newer than that read, so one more follows.
      _resyncAgain = true;
      return;
    }
    unawaited(_resync());
  }

  /// Reads the HTTP snapshot (`refresh` re-emits it on [states] through the
  /// base source). A failure is logged and the poll, which never stopped,
  /// carries the state; it is never thrown at the socket's frame handler.
  Future<void> _resync() async {
    _resyncing = true;
    try {
      do {
        _resyncAgain = false;
        try {
          await refresh();
        } on Object catch (error) {
          final status = error is LudoApiException
              ? ' status=${error.statusCode}'
              : '';
          ludoNetLog('relay resync failed ${error.runtimeType}$status');
        }
      } while (_resyncAgain && !_disposed);
    } finally {
      _resyncing = false;
    }
  }

  void _onHealthChanged(bool healthy) {
    if (_disposed) return;
    ludoNetLog('relay ${healthy ? 'joined' : 'lost'}');
    final Object control = base;
    if (control is LudoPollRateControl) {
      control.setPollInterval(
        healthy ? healthyPollInterval : normalPollInterval,
      );
    }
  }

  @override
  Future<LudoMatchView> refresh() => base.refresh();

  @override
  void dispose() {
    if (_disposed) return;
    _disposed = true;
    _unsubscribeLifecycle();
    _connection.stop();
    unawaited(_baseStates.cancel());
    unawaited(_baseConnected.cancel());
    unawaited(_baseFailures?.cancel());
    base.dispose();
    unawaited(_controller.close());
    unawaited(_connectedController.close());
    unawaited(_permanentFailureController.close());
  }
}

/// Everything a match needs to listen on the relay, created once per online
/// client: the token request, the config discovery (cached across matches)
/// and the socket factory.
final class LudoRelayLauncher {
  LudoRelayLauncher({
    required LudoGateway gateway,
    required Future<String> Function() apiAccessTokenProvider,
    bool allowInsecure = false,
    LudoRelaySocketFactory? socketFactory,
    LudoRelayDiscovery? discovery,
  }) : _gateway = gateway,
       _apiAccessTokenProvider = apiAccessTokenProvider,
       _allowInsecure = allowInsecure,
       _socketFactory = socketFactory ?? openLudoRelaySocket,
       _discovery =
           discovery ??
           LudoRelayDiscovery(
             fetchConfig: gateway.getAppMetadata,
             allowInsecure: allowInsecure,
           );

  final LudoGateway _gateway;
  final Future<String> Function() _apiAccessTokenProvider;
  final bool _allowInsecure;
  final LudoRelaySocketFactory _socketFactory;
  final LudoRelayDiscovery _discovery;

  /// Adds the relay to [base] for [matchId]. Takes over [base]: disposing the
  /// result disposes it.
  LudoMatchStateSource wrap(
    LudoMatchStateSource base, {
    required String matchId,
  }) {
    return LudoRelayMatchStateSource(
      base: base,
      grants: CachingLudoRelayGrants(
        allowInsecure: _allowInsecure,
        request: () async => _gateway.createRelayToken(
          matchId: matchId,
          apiAccessToken: await _apiAccessTokenProvider(),
        ),
      ),
      socketFactory: _socketFactory,
      relayEnabled: _discovery.enabled,
    );
  }
}
