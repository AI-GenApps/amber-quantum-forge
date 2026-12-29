/// Online match-state sources (task 25): gives `game_board_screen.dart` a
/// single [LudoMatchStateSource] interface for an online match's live
/// state, whether the concrete implementation behind it is a
/// `cloud_firestore` snapshot listener ([FirestoreMatchStateSource]) or
/// plain HTTP polling of task 22's `GET
/// /games/ludo/:environment/matches/:matchId/state` fallback route
/// ([PollingMatchStateSource]) — the screen never branches on which one is
/// active.
///
/// [FirestoreMatchStateSource] itself owns a [PollingMatchStateSource] as
/// its fallback and switches to it (permanently, for that instance) the
/// moment Firestore is unavailable at construction time or its snapshot
/// stream ever errors — never surfacing that error to the screen. This
/// keeps the "degrade gracefully when Firebase isn't configured" guarantee
/// task 24 established for auth true for match state too.
library;

import 'dart:async';

import 'ludo_command_models.dart';
import 'ludo_firebase_gateway.dart' show ludoFirestoreAvailable, ludoFirestore;
import 'ludo_gateway.dart';
import 'ludo_match_models.dart' show LudoMatchState;
import 'ludo_net_log.dart';
import 'ludo_session_models.dart' show LudoMatchView;
import 'ludo_wire_json.dart' show LudoApiException;

/// A match's live online state, sourced either from Firestore or HTTP
/// polling. Never emits a stream error on [states] — every failure is
/// absorbed internally (a bad tick is simply skipped, or the source falls
/// back to polling), so `game_board_screen.dart` is never asked to handle
/// a match-state stream throwing.
abstract interface class LudoMatchStateSource {
  /// Broadcast stream of every state update this source produces.
  Stream<LudoMatchView> get states;

  /// Broadcast stream of connectivity transitions: `false` the moment a
  /// state fetch fails (a dropped poll, or — while still on the primary
  /// Firestore listener — a snapshot-stream error that hasn't yet
  /// triggered a permanent fallback switch), `true` again the moment a
  /// fetch next succeeds. `game_board_screen.dart` shows
  /// `LudoReconnectingBanner` while the most recently emitted value is
  /// `false`. Never emits more than once for the same transition (no
  /// duplicate `true`/`true` or `false`/`false` in a row).
  Stream<bool> get connected;

  /// Fetches the latest match state once via the ground-truth HTTP route
  /// (task 22's polling fallback is documented as the ground truth the
  /// Firestore doc merely mirrors), independent of whichever stream is
  /// currently active. Used for reconnect-on-resume, so a caller can await
  /// a fresh state rather than trusting whatever [states] last delivered
  /// before the app was backgrounded. Also re-emitted on [states].
  Future<LudoMatchView> refresh();

  /// Releases every resource (timers, subscriptions) this source holds.
  /// Safe to call more than once.
  void dispose();
}

/// Optional capability of a [LudoMatchStateSource]: reports that the match
/// can never be fetched again by this player (the server answered 403/404
/// repeatedly: the player is not seated in it, or it no longer exists), so
/// the board can offer an exit instead of showing a frozen last-known state
/// forever. Kept separate from [LudoMatchStateSource] so existing
/// implementations (and test fakes) need not change; the board checks
/// `source is LudoMatchPermanentFailureSource`.
abstract interface class LudoMatchPermanentFailureSource {
  /// Broadcast stream that emits once the source has seen
  /// [permanentFailureThreshold] consecutive 403/404 [LudoApiException]s.
  /// Emits again only after a successful fetch re-arms it.
  Stream<LudoApiException> get permanentFailures;
}

/// Optional capability of a [LudoMatchStateSource]: its HTTP poll rate can
/// be changed while it runs. The relay source (`ludo_relay_source.dart`)
/// slows the poll while its socket is joined and speeds it up again the
/// moment the socket is lost.
abstract interface class LudoPollRateControl {
  /// Polls every [interval] from now on. A shorter interval than the current
  /// one also polls at once.
  void setPollInterval(Duration interval);
}

/// How many consecutive 403/404 answers make a match "permanently
/// unavailable" (a single one could be a transient deploy/replication
/// blip).
const permanentFailureThreshold = 2;

/// Default match-state poll interval. The poll is the ground truth even
/// while the Firestore listener is primary (see [FirestoreMatchStateSource]),
/// so it bounds how stale the board can be: an opponent's move or the start
/// of the local seat's turn shows within about one interval plus one round
/// trip. 3 s left the board up to ~4 s behind the server, so a tap on a roll
/// button the server already enabled was often ignored (ludo-e2e r3 S2).
const ludoMatchStatePollInterval = Duration(milliseconds: 1500);

/// Poll interval while the relay socket is joined (epic 33, milestone 7). The
/// relay pushes every change, so the poll is only the safety net for a frame
/// the API never published (it publishes without waiting for the relay and
/// drops frames while the relay is failing), and so bounds how stale the
/// board can get in that case.
const ludoRelayHealthyPollInterval = Duration(seconds: 10);

/// Polls `GET /games/ludo/:environment/matches/:matchId/state` on an
/// interval (see [LudoPollRateControl] for changing it). A failed fetch is swallowed (logged nowhere — this class has
/// no logger dependency — but never thrown from the timer callback) so a
/// single dropped network call doesn't tear down the poll loop; the next
/// tick simply tries again.
final class PollingMatchStateSource
    implements
        LudoMatchStateSource,
        LudoMatchPermanentFailureSource,
        LudoPollRateControl {
  PollingMatchStateSource({
    required LudoGateway gateway,
    required String matchId,
    required String gameToken,
    this.gameTokenProvider,
    Duration pollInterval = ludoMatchStatePollInterval,
  }) : _gateway = gateway,
       _matchId = matchId,
       _gameToken = gameToken,
       _pollInterval = pollInterval {
    _timer = Timer.periodic(pollInterval, (_) => _tick());
    _tick();
  }

  final LudoGateway _gateway;
  final String _matchId;
  final String _gameToken;

  /// Mints a currently-valid game token for every poll. Game tokens expire
  /// after 300s server-side, so a match that outlasts that must re-mint
  /// (`LudoAuthController.ensureGameToken` does so before expiry). `null`
  /// polls with the fixed `gameToken` for the source's whole life.
  final Future<String> Function()? gameTokenProvider;
  Duration _pollInterval;

  /// The interval between polls right now.
  Duration get pollInterval => _pollInterval;

  final _controller = StreamController<LudoMatchView>.broadcast();
  final _connectedController = StreamController<bool>.broadcast();
  final _permanentFailureController =
      StreamController<LudoApiException>.broadcast();
  Timer? _timer;
  bool _disposed = false;
  bool _lastConnected = true;
  int _consecutiveGone = 0;
  bool _tickInFlight = false;

  @override
  Stream<LudoMatchView> get states => _controller.stream;

  @override
  Stream<bool> get connected => _connectedController.stream;

  @override
  Stream<LudoApiException> get permanentFailures =>
      _permanentFailureController.stream;

  void _setConnected(bool value) {
    if (_disposed || value == _lastConnected) return;
    _lastConnected = value;
    _connectedController.add(value);
  }

  @override
  void setPollInterval(Duration interval) {
    if (_disposed || interval == _pollInterval) return;
    final faster = interval < _pollInterval;
    _pollInterval = interval;
    _timer?.cancel();
    _timer = Timer.periodic(interval, (_) => _tick());
    // Coming back from the slow rate: a frame may have been missed while the
    // poll was slow, so read now instead of waiting out a whole interval.
    if (faster) unawaited(_tick());
  }

  Future<void> _tick() async {
    // A slow response must not stack timer ticks into parallel requests
    // (each one a server-side match transaction): skip until it returns.
    if (_tickInFlight || _disposed) return;
    _tickInFlight = true;
    try {
      await refresh();
      _consecutiveGone = 0;
      _setConnected(true);
    } on Object catch (error) {
      // A 403/404 is a definitive answer, not a dropped connection: after
      // [permanentFailureThreshold] in a row, tell the board the match is
      // gone so it can offer an exit (this tick otherwise looks exactly
      // like a network drop and the player would be stuck forever).
      if (error is LudoApiException &&
          (error.statusCode == 403 || error.statusCode == 404)) {
        _consecutiveGone += 1;
        if (_consecutiveGone == permanentFailureThreshold && !_disposed) {
          _permanentFailureController.add(error);
        }
      } else {
        _consecutiveGone = 0;
      }
      // Transient network failure: this tick produces no update, and the
      // next timer tick tries again. The board screen keeps showing its
      // last-known state rather than crashing, but does surface the drop
      // via [connected] so `LudoReconnectingBanner` can show.
      _setConnected(false);
    } finally {
      _tickInFlight = false;
    }
  }

  @override
  Future<LudoMatchView> refresh() async {
    final provider = gameTokenProvider;
    final view = await _gateway.getMatchView(
      matchId: _matchId,
      gameToken: provider == null ? _gameToken : await provider(),
    );
    if (!_disposed) _controller.add(view);
    return view;
  }

  @override
  void dispose() {
    if (_disposed) return;
    _disposed = true;
    _timer?.cancel();
    unawaited(_controller.close());
    unawaited(_connectedController.close());
    unawaited(_permanentFailureController.close());
  }
}

/// Narrow watcher over a single Firestore document's snapshot stream,
/// abstracted so tests can inject a fake without a real `cloud_firestore`
/// platform channel (which doesn't exist in a `flutter test` host
/// process, per `ludo_firebase_gateway.dart`'s doc comment).
abstract interface class LudoMatchDocumentWatcher {
  /// Emits the document's decoded wire map every time it changes. Emits a
  /// stream error if the document doesn't exist yet, the listener errors,
  /// or Firestore itself is unreachable — [FirestoreMatchStateSource]
  /// treats any of these identically (fall back to polling).
  Stream<Map<String, Object?>> watch();
}

/// The Firestore collection holding match-view documents:
/// `games/{appId}/environments/{environment}/matches`. A collection path
/// needs an odd number of segments (this has 5; a match document has 6).
/// Must equal `ludoMatchViewCollectionPath` in
/// `packages/api/src/games/ludo/firestore-match-view-publisher.ts` and the
/// rule in `firebase/firestore.rules`; all three are pinned to the literal in
/// `firebase/match-view-path.json` by their tests.
String ludoMatchViewCollectionPath(String appId, String environment) =>
    'games/$appId/environments/$environment/matches';

/// Production [LudoMatchDocumentWatcher]: listens to exactly one match
/// document (`<collection>/{matchId}`), never to a query or a collection, as
/// the Firestore rules only allow `get` on a document when the access
/// document `<collection>/{matchId}/access/{uid}` for the signed-in user's UID
/// exists (the server writes one per human seat; no uid list is ever
/// published in the match document). A denied read, a missing document or
/// any other error surfaces as a stream error, which
/// [FirestoreMatchStateSource] turns into a switch to HTTP polling.
final class FirestoreLudoMatchDocumentWatcher
    implements LudoMatchDocumentWatcher {
  FirestoreLudoMatchDocumentWatcher({
    required this.appId,
    required this.environment,
    required this.matchId,
  });

  final String appId;
  final String environment;
  final String matchId;

  @override
  Stream<Map<String, Object?>> watch() {
    final doc = ludoFirestore()
        .collection(ludoMatchViewCollectionPath(appId, environment))
        .doc(matchId);
    return doc.snapshots().map((snapshot) {
      final data = snapshot.data();
      if (data == null) {
        throw StateError(
          'Ludo match-view document $matchId does not exist yet',
        );
      }
      return data;
    });
  }
}

/// A `cloud_firestore` snapshot listener on the match-view document,
/// falling back to HTTP polling ([fallback]) whenever Firestore is
/// unavailable at construction time or its stream errors. See this
/// library's doc comment.
final class FirestoreMatchStateSource
    implements
        LudoMatchStateSource,
        LudoMatchPermanentFailureSource,
        LudoPollRateControl {
  FirestoreMatchStateSource({
    required this.watcher,
    required this.fallback,
    bool firestoreAvailable = true,
  }) {
    // The polling fallback ticks from construction whichever stream is
    // primary, and it is the ground truth, so its permanent failures are
    // forwarded regardless of whether Firestore is in use.
    final fallbackSource = fallback;
    if (fallbackSource is LudoMatchPermanentFailureSource) {
      _permanentFailureSubscription =
          (fallbackSource as LudoMatchPermanentFailureSource).permanentFailures
              .listen((error) {
                if (!_disposed) _permanentFailureController.add(error);
              });
    }
    // The polling fallback's views are the ground truth, so they are always
    // forwarded, also while the Firestore listener is primary: a listener
    // that stalls silently (no error, no snapshots) would otherwise leave
    // the board on a stale state forever. The board dedupes and orders
    // views by content and `updated_at`, so a view delivered by both
    // sources applies once.
    _fallbackSubscription = fallback.states.listen((view) {
      if (!_disposed) _controller.add(view);
    });
    if (firestoreAvailable) {
      _listen();
    } else {
      _useFallback();
    }
  }

  final LudoMatchDocumentWatcher watcher;
  final LudoMatchStateSource fallback;

  final _controller = StreamController<LudoMatchView>.broadcast();
  final _connectedController = StreamController<bool>.broadcast();
  final _permanentFailureController =
      StreamController<LudoApiException>.broadcast();
  StreamSubscription<LudoApiException>? _permanentFailureSubscription;
  StreamSubscription<Map<String, Object?>>? _subscription;
  StreamSubscription<LudoMatchView>? _fallbackSubscription;
  StreamSubscription<bool>? _fallbackConnectedSubscription;
  bool _onFallback = false;
  bool _disposed = false;

  @override
  Stream<LudoMatchView> get states => _controller.stream;

  /// Delegates to [fallback]'s own connectivity signal once this source has
  /// switched to it ([_useFallback]); while still on the primary Firestore
  /// listener, connectivity is assumed steady (a snapshot-stream error
  /// triggers an immediate, permanent fallback switch rather than a
  /// transient "reconnecting" blip — see this library's doc comment), so
  /// no `false` is ever emitted before that switch.
  @override
  Stream<bool> get connected => _connectedController.stream;

  @override
  Stream<LudoApiException> get permanentFailures =>
      _permanentFailureController.stream;

  void _listen() {
    final Stream<Map<String, Object?>> stream;
    try {
      stream = watcher.watch();
    } on Object {
      // `watch()` can throw synchronously (Firebase gone, an invalid
      // path): never let that escape the constructor, just poll.
      _useFallback();
      return;
    }
    _subscription = stream.listen(
      (data) {
        if (_disposed || _onFallback) return;
        try {
          _controller.add(LudoMatchView.fromWire(data));
        } on Object {
          // A malformed document is treated the same as a stream error:
          // fall back rather than propagate a decode exception.
          _useFallback();
        }
      },
      onError: (Object _, StackTrace _) {
        if (!_disposed) _useFallback();
      },
      cancelOnError: true,
    );
  }

  void _useFallback() {
    if (_onFallback || _disposed) return;
    _onFallback = true;
    unawaited(_subscription?.cancel());
    _fallbackConnectedSubscription = fallback.connected.listen((value) {
      if (!_disposed) _connectedController.add(value);
    });
  }

  /// Whether this source has fallen back to polling. Exposed for tests
  /// only — the screen never needs to know.
  bool get isOnFallbackForTest => _onFallback;

  /// The poll is the ground truth under this source too, so its rate is the
  /// fallback's.
  @override
  void setPollInterval(Duration interval) {
    final Object fallbackSource = fallback;
    if (fallbackSource is LudoPollRateControl) {
      fallbackSource.setPollInterval(interval);
    }
  }

  @override
  Future<LudoMatchView> refresh() => fallback.refresh();

  @override
  void dispose() {
    if (_disposed) return;
    _disposed = true;
    unawaited(_subscription?.cancel());
    unawaited(_fallbackSubscription?.cancel());
    unawaited(_fallbackConnectedSubscription?.cancel());
    unawaited(_permanentFailureSubscription?.cancel());
    fallback.dispose();
    unawaited(_controller.close());
    unawaited(_connectedController.close());
    unawaited(_permanentFailureController.close());
  }
}

/// Builds the production online match-state source: Firestore-backed when
/// Firebase initialized successfully, plain polling otherwise. Always
/// constructs the [PollingMatchStateSource] fallback regardless (it is the
/// ground truth either way), and hands the caller a single object either
/// way.
LudoMatchStateSource createLudoMatchStateSource({
  required LudoGateway gateway,
  required String appId,
  required String environment,
  required String matchId,
  required String gameToken,
  Future<String> Function()? gameTokenProvider,
  Duration pollInterval = ludoMatchStatePollInterval,
}) {
  final polling = PollingMatchStateSource(
    gateway: gateway,
    matchId: matchId,
    gameToken: gameToken,
    gameTokenProvider: gameTokenProvider,
    pollInterval: pollInterval,
  );
  final available = ludoFirestoreAvailable();
  return FirestoreMatchStateSource(
    watcher: FirestoreLudoMatchDocumentWatcher(
      appId: appId,
      environment: environment,
      matchId: matchId,
    ),
    fallback: polling,
    firestoreAvailable: available,
  );
}

/// How long Quit waits for the server before leaving the board anyway.
const ludoSurrenderTimeout = Duration(seconds: 4);

/// The background retries of a surrender the server could not be given.
const ludoSurrenderRetryDelays = [
  Duration(seconds: 2),
  Duration(seconds: 5),
  Duration(seconds: 15),
  Duration(seconds: 30),
];

/// Everything `game_board_screen.dart` needs to drive an online match
/// beyond the state stream itself: enough gateway/identity plumbing to send
/// the local seat's `roll_dice`/`move_token` commands (M1) and the
/// `surrender` that `PauseQuitDialog.onQuit` sends.
final class LudoOnlineMatchSession {
  LudoOnlineMatchSession({
    required this.gateway,
    required this.matchId,
    required this.gameToken,
    required this.localSeat,
    this.friendTableId,
    this.initialTableState,
    this.initialCanReclaimSeat = false,
    required this.stateSource,
    this.gameTokenProvider,
  });

  final LudoGateway gateway;
  final String matchId;

  /// The game token the match was launched with. Expires 300s after it was
  /// minted, so a long match must use [gameTokenProvider] (via
  /// [currentGameToken]) for every command instead.
  final String gameToken;

  /// This device's own seat index (`players[seat]` on either the wire or
  /// engine match state).
  final int localSeat;
  final String? friendTableId;
  final LudoMatchState? initialTableState;
  final bool initialCanReclaimSeat;

  final LudoMatchStateSource stateSource;

  /// Re-mints a valid game token before each command (production:
  /// `LudoAuthController.ensureGameToken`, which caches and refreshes
  /// ahead of expiry). `null` (tests, or a launch that supplied none) falls
  /// back to the fixed [gameToken].
  final Future<String> Function()? gameTokenProvider;

  /// A currently-valid game token: [gameTokenProvider]'s, else [gameToken].
  Future<String> currentGameToken() {
    final provider = gameTokenProvider;
    return provider == null ? Future.value(gameToken) : provider();
  }

  /// Sends `roll_dice` for the local seat. Safe to retry with the same
  /// [idempotencyKey] after an unknown-outcome failure (the server replays
  /// instead of rolling twice). Returns the post-command match state; it
  /// carries no events, so callers `stateSource.refresh()` for those.
  Future<LudoMatchStateResult> rollDice({
    required String idempotencyKey,
  }) async {
    final token = await currentGameToken();
    return gateway.sendCommand(
      command: LudoRollDiceCommand(
        idempotencyKey: idempotencyKey,
        matchId: matchId,
      ),
      gameToken: token,
    );
  }

  Future<LudoMatchStateResult> reclaimSeat({
    required String idempotencyKey,
  }) async {
    final token = await currentGameToken();
    return gateway.sendCommand(
      command: LudoReclaimSeatCommand(
        idempotencyKey: idempotencyKey,
        matchId: matchId,
      ),
      gameToken: token,
    );
  }

  /// Sends `move_token` (`tokenId` 0-3) for the local seat. See [rollDice]
  /// on retry/idempotency and the returned state.
  Future<LudoMatchStateResult> moveToken({
    required int tokenId,
    required String idempotencyKey,
  }) async {
    final token = await currentGameToken();
    return gateway.sendCommand(
      command: LudoMoveTokenCommand(
        idempotencyKey: idempotencyKey,
        matchId: matchId,
        tokenId: tokenId,
      ),
      gameToken: token,
    );
  }

  /// Forfeits the local seat (`surrender`), for the pause dialog's Quit. Any
  /// turn, any phase: the server applies what is already due first, so an
  /// opponent's expired turn still counts before the forfeit does.
  ///
  /// Returns `true` once the server has answered: it accepted, or refused
  /// because there is nothing left to forfeit. Returns `false` if it could
  /// not be reached within [timeout]; the surrender is then retried in the
  /// background with the same idempotency key, after each of [retryDelays],
  /// while the app stays alive. Never throws, and survives [dispose]. If the
  /// app is killed first, the server's turn timeouts take over.
  Future<bool> quit({
    Duration timeout = ludoSurrenderTimeout,
    List<Duration> retryDelays = ludoSurrenderRetryDelays,
  }) async {
    final key = ludoNewIdempotencyKey('ludo-quit');
    if (await _trySurrender(key, timeout)) return true;
    if (friendTableId == null) {
      unawaited(_retrySurrender(key, timeout, retryDelays));
    }
    return false;
  }

  Future<void> _retrySurrender(
    String key,
    Duration timeout,
    List<Duration> delays,
  ) async {
    for (final delay in delays) {
      await Future<void>.delayed(delay);
      if (await _trySurrender(key, timeout)) return;
    }
    ludoNetLog('state surrender-undelivered match=$matchId');
  }

  /// One attempt; `true` when there is no point in sending it again.
  Future<bool> _trySurrender(String key, Duration timeout) async {
    Future<void> send() async {
      await gateway.sendCommand(
        command: LudoSurrenderCommand(idempotencyKey: key, matchId: matchId),
        gameToken: await currentGameToken(),
      );
    }

    try {
      await send().timeout(timeout);
      return true;
    } on LudoApiException catch (error) {
      final status = error.statusCode;
      ludoNetLog('state surrender-refused match=$matchId status=$status');
      return status >= 400 &&
          status < 500 &&
          !const {401, 408, 429}.contains(status);
    } on Object catch (error) {
      ludoNetLog('state surrender-failed ${error.runtimeType}');
      return false;
    }
  }

  void dispose() => stateSource.dispose();
}

int _idempotencyCounter = 0;

/// A fresh, unique idempotency key: `<prefix>-<microseconds>-<counter>`.
String ludoNewIdempotencyKey(String prefix) {
  _idempotencyCounter += 1;
  return '$prefix-${DateTime.now().microsecondsSinceEpoch}-$_idempotencyCounter';
}
