/// One match's socket on the relay (epic 33, milestone 7). It only listens:
/// the relay fans out what the API publishes after a commit, and every
/// command still goes over HTTP.
///
/// The relay's `seq` is a resume cursor and nothing else: the connection
/// joins with the last one it saw, replays what the relay still buffers, and
/// asks the caller to read the HTTP snapshot after every join (frames the API
/// dropped while the client was away are in no buffer) and on
/// `resync_required`. Which state is newer is the board's call (it orders by
/// `updated_at`), so frames are handed over as they come.
///
/// Reconnects use exponential backoff (1 s doubling to 30 s, up to 20 %
/// jitter). A join only counts as having worked once it has held for
/// [ludoRelayStableAfter]; a relay that accepts the socket and drops it at
/// once keeps backing off instead of being retried every second. After
/// [ludoRelayMaxFailures] failures in a row the connection stops trying and
/// leaves the board to HTTP polling (which runs at its fast rate whenever
/// the socket is not joined); the app coming back to the foreground
/// ([LudoRelayConnection.resume]) starts afresh. The connection stops for
/// good when the server gives no relay token (relay off, or not a seat of
/// the match).
library;

import 'dart:async';
import 'dart:math';

import 'ludo_net_log.dart';
import 'ludo_relay_grant.dart';
import 'ludo_relay_socket.dart';
import 'ludo_relay_wire.dart';

/// How often a live socket is pinged. The relay closes a socket silent for 75 s.
const ludoRelayPingInterval = Duration(seconds: 15);

/// How long a ping may go unanswered before the link counts as dead.
const ludoRelayPongTimeout = Duration(seconds: 10);

/// How long opening a socket and getting the relay's `hello` may take.
const ludoRelayJoinTimeout = Duration(seconds: 8);

/// How long a joined socket must stay up before the failures before it are
/// forgotten.
const ludoRelayStableAfter = Duration(seconds: 30);

/// Consecutive failed attempts (about three minutes of backoff) after which
/// the connection stops reconnecting until [LudoRelayConnection.resume].
const ludoRelayMaxFailures = 10;

const _backoffFirst = Duration(seconds: 1);
const _backoffMax = Duration(seconds: 30);

/// Reconnect delays are spread by up to this fraction, so a restarted relay
/// is not hit by every client at once.
const _jitter = 0.2;

/// The delay before the [failures]-th reconnect attempt (1-based), without
/// jitter.
Duration ludoRelayBackoff(int failures) {
  final doublings = max(0, failures - 1);
  final millis = _backoffFirst.inMilliseconds * pow(2, min(doublings, 16));
  return Duration(
    milliseconds: min(millis.toInt(), _backoffMax.inMilliseconds),
  );
}

final class LudoRelayConnection {
  LudoRelayConnection({
    required this.grants,
    required this.socketFactory,
    required this.onEvent,
    required this.onResync,
    required this.onHealthChanged,
    this.onUnavailable,
    Random? random,
  }) : _random = random ?? Random();

  final LudoRelayGrants grants;
  final LudoRelaySocketFactory socketFactory;

  /// A published frame arrived.
  final void Function(LudoRelayEvent event) onEvent;

  /// The relay may have lost the client's place: read the HTTP snapshot.
  final void Function() onResync;

  /// The link became joined (`true`) or stopped being so (`false`).
  final void Function(bool healthy) onHealthChanged;

  /// The server will not give a relay token: the relay cannot be used for
  /// this match, and the connection has stopped for good.
  final void Function()? onUnavailable;

  final Random _random;

  LudoRelaySocket? _socket;
  StreamSubscription<String>? _subscription;
  Timer? _retryTimer;
  Timer? _pingTimer;
  Timer? _pongTimer;
  Timer? _joinTimer;
  Timer? _stableTimer;
  bool _started = false;
  bool _stopped = false;
  bool _paused = false;
  bool _gaveUp = false;
  bool _exhausted = false;
  bool _opening = false;
  bool _healthy = false;
  bool _joined = false;
  bool _forceToken = false;
  int _failures = 0;

  /// The last relay `seq` seen in this connection's lifetime; 0 before the
  /// first frame.
  int _relaySeq = 0;

  /// Whether a join has worked once: the first one has no place to resume
  /// from, so it takes the relay's own `seq`.
  bool _synced = false;

  /// Whether the socket is joined to the room right now.
  bool get isHealthy => _healthy;

  /// Starts connecting. Safe to call more than once.
  void start() {
    if (_started || _stopped) return;
    _started = true;
    unawaited(_open());
  }

  /// Closes the socket, for the app going to the background (iOS kills it
  /// anyway). [resume] opens it again.
  void pause() {
    if (_stopped || _paused) return;
    _paused = true;
    _teardown();
    _retryTimer?.cancel();
    _retryTimer = null;
    _setHealthy(false);
  }

  /// Reconnects at once after [pause] (or after the connection ran out of
  /// attempts), with no backoff to wait out.
  void resume() {
    if (_stopped || !(_paused || _exhausted)) return;
    _paused = false;
    _exhausted = false;
    _failures = 0;
    if (_started && !_gaveUp) unawaited(_open());
  }

  /// Stops for good. No callback fires afterwards.
  void stop() {
    if (_stopped) return;
    _stopped = true;
    _teardown();
    _retryTimer?.cancel();
    _retryTimer = null;
    _healthy = false;
  }

  void _setHealthy(bool value) {
    if (_healthy == value) return;
    _healthy = value;
    if (!_stopped) onHealthChanged(value);
  }

  /// Drops the socket and its timers.
  void _teardown() {
    _pingTimer?.cancel();
    _pongTimer?.cancel();
    _joinTimer?.cancel();
    _stableTimer?.cancel();
    _stableTimer = null;
    _pingTimer = null;
    _pongTimer = null;
    _joinTimer = null;
    unawaited(_subscription?.cancel());
    _subscription = null;
    final socket = _socket;
    _socket = null;
    _joined = false;
    socket?.close();
  }

  void _schedule(Duration delay) {
    if (_stopped || _paused || _gaveUp || _exhausted) return;
    _retryTimer?.cancel();
    final jittered =
        delay.inMilliseconds * (1 + _jitter * _random.nextDouble());
    _retryTimer = Timer(Duration(milliseconds: jittered.round()), () {
      _retryTimer = null;
      unawaited(_open());
    });
  }

  void _failed() {
    _failures += 1;
    if (_failures >= ludoRelayMaxFailures) {
      _exhausted = true;
      ludoNetLog('relay gave up after $_failures failures; polling only');
      return;
    }
    _schedule(ludoRelayBackoff(_failures));
  }

  /// The socket ended or never joined.
  void _lost() {
    final joined = _joined;
    _teardown();
    _setHealthy(false);
    if (_stopped || _paused) return;
    // A socket the relay turned away at the upgrade may have had an expired
    // token. One that joined had a good one, and (once it has held for
    // [ludoRelayStableAfter]) cleared the failure count, so a long-lived
    // link that drops retries after a second while one that flaps backs off.
    if (!joined) _forceToken = true;
    _failed();
  }

  Future<void> _open() async {
    if (_stopped || _paused || _gaveUp || _socket != null || _opening) return;
    _opening = true;
    final LudoRelayToken? grant;
    try {
      grant = await grants.get(fresh: _forceToken);
      _forceToken = false;
    } on Object catch (error) {
      _opening = false;
      ludoNetLog('relay token failed ${error.runtimeType}');
      if (!_stopped && !_paused) _failed();
      return;
    }
    _opening = false;
    if (_stopped || _paused) return;
    if (grant == null) {
      _gaveUp = true;
      ludoNetLog('relay unavailable: no token');
      onUnavailable?.call();
      return;
    }
    final LudoRelaySocket socket;
    try {
      socket = socketFactory(Uri.parse(grant.url), [
        ludoRelaySubprotocol,
        '$ludoRelayBearerPrefix${grant.token}',
      ]);
    } on Object catch (error) {
      ludoNetLog('relay socket failed ${error.runtimeType}');
      _lost();
      return;
    }
    _socket = socket;
    _joined = false;
    _subscription = socket.frames.listen(
      (text) {
        if (identical(_socket, socket)) _handle(text);
      },
      onDone: () {
        if (identical(_socket, socket)) _lost();
      },
    );
    // A relay that never opens or never answers the join leaves the game
    // silent: treat it as a failed attempt.
    _joinTimer = Timer(ludoRelayJoinTimeout, () {
      if (_joined || !identical(_socket, socket)) return;
      ludoNetLog('relay join timed out');
      _lost();
    });
    unawaited(
      socket.opened.then<void>(
        (_) {
          if (!identical(_socket, socket) || _stopped || _paused) return;
          socket.send(ludoRelayJoinFrame(_relaySeq));
          _pingTimer = Timer.periodic(ludoRelayPingInterval, (_) {
            if (!identical(_socket, socket)) return;
            socket.send(ludoRelayPingFrame);
            _pongTimer?.cancel();
            _pongTimer = Timer(ludoRelayPongTimeout, () {
              // A dead link may take minutes to report its own close.
              if (!identical(_socket, socket)) return;
              ludoNetLog('relay pong timed out');
              _lost();
            });
          });
        },
        onError: (Object error) {
          ludoNetLog('relay open failed ${error.runtimeType}');
          if (identical(_socket, socket)) _lost();
        },
      ),
    );
  }

  void _handle(String text) {
    _pongTimer?.cancel();
    _pongTimer = null;
    final frame = parseLudoRelayFrame(text);
    switch (frame) {
      case null:
        return;
      case LudoRelayHello(:final seq):
        if (!_synced) {
          _synced = true;
          _relaySeq = seq;
        }
        _joined = true;
        _joinTimer?.cancel();
        _joinTimer = null;
        _stableTimer?.cancel();
        _stableTimer = Timer(ludoRelayStableAfter, () {
          _stableTimer = null;
          _failures = 0;
        });
        _setHealthy(true);
        // The relay only replays what it was sent: read the snapshot, so a
        // frame dropped while the client was away still shows up.
        onResync();
      case LudoRelayEvent event:
        if (event.seq <= _relaySeq) return;
        _relaySeq = event.seq;
        onEvent(event);
      case LudoRelayResyncRequired(:final seq):
        _relaySeq = seq;
        onResync();
      case LudoRelayPresence() || LudoRelayPong():
        // `presence` names only the caller's own seat (an opponent's would
        // show which one is a bot); `pong` only proves the link is alive.
        return;
      case LudoRelayError(:final code):
        ludoNetLog('relay error $code');
    }
  }
}
