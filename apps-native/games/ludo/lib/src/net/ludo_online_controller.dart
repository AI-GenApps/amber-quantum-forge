/// Orchestrates every online flow task 26's UI drives: room create/join and
/// random-matchmaking search. Pure net/domain layer — no widget or screen
/// type is imported here, so `home_lobby_screen.dart`/`mode_setup_sheet.dart`
/// (the only callers) own all navigation and `LudoLocalMatchConfig`/seat-
/// identity construction from the wire data this file hands back.
///
/// Matchmaking-search detection: `POST .../matchmaking/tickets`'s own
/// idempotent-replay lookup only ever finds a still-`searching` ticket (see
/// `matchmaking-service.ts`'s `createTicket` docstring), so a search polls
/// the ticket-status GET route this task adds
/// (`LudoGateway.getMatchmakingTicket`) instead. Room discovery mirrors the
/// same shape via `LudoGateway.getRoom` for the room *creator* waiting on
/// someone else to join (a joining caller gets `match_state` back
/// synchronously from `joinRoom` and never needs to poll).
library;

import 'dart:async';

import 'package:platform_core/platform_core.dart' show Clock, SystemClock;

import '../telemetry/ludo_telemetry.dart';
import 'friends_table.dart';
import 'ludo_active_match_models.dart';
import 'ludo_auth_controller.dart';
import 'ludo_gateway.dart';
import 'ludo_http.dart' show LudoTransportException;
import 'ludo_match_models.dart' as ludo_wire;
import 'ludo_net_log.dart';
import 'ludo_session_models.dart'
    show LudoMatchmakingTicketStatus, LudoRoomStatus;
import 'ludo_wire_json.dart' show LudoApiException;

int _idempotencyCounter = 0;

/// Whether [error] is worth retrying inside a room-fill/matchmaking wait
/// rather than ending it: a dropped connection or timeout, a 5xx, a 401
/// (the game token expired mid-wait; the next iteration re-mints it), a
/// 408/429, or an auth refresh that itself failed on the network. A
/// definitive answer (403/404/409/422, a protocol error, a seat-lookup
/// [StateError]) is never transient — retrying would only repeat it.
bool ludoIsTransientWaitError(Object error) => switch (error) {
  LudoTransportException() => true,
  TimeoutException() => true,
  LudoApiException(:final statusCode) => _isTransientStatus(statusCode),
  LudoAuthFailure(reason: LudoAuthFailureReason.network) => true,
  LudoAuthFailure(reason: LudoAuthFailureReason.server, :final cause) =>
    cause is LudoApiException && _isTransientStatus(cause.statusCode),
  _ => false,
};

bool _isTransientStatus(int statusCode) =>
    statusCode >= 500 ||
    statusCode == 401 ||
    statusCode == 408 ||
    statusCode == 429;

String _newIdempotencyKey(String prefix) {
  _idempotencyCounter += 1;
  return '$prefix-${DateTime.now().microsecondsSinceEpoch}-$_idempotencyCounter';
}

/// A room just created by this device, still `waiting` for someone else to
/// join it.
final class LudoCreatedRoom {
  const LudoCreatedRoom({
    required this.roomCode,
    required this.inviteLink,
    required this.mode,
    required this.seatTarget,
    this.coinTier,
  });

  final String roomCode;
  final String inviteLink;
  final ludo_wire.LudoMode mode;
  final int seatTarget;

  /// The coin table this room stakes, or `null` for a free room.
  final LudoCoinTier? coinTier;
}

/// Everything needed to build an online match launch: the caller's own
/// seat and the wire match state a screen converts (via
/// `ludoEngineStateFromWire`) into the `ludo_rules` state
/// `GameBoardScreen.initialState` takes.
final class LudoOnlineMatchReadyResult {
  const LudoOnlineMatchReadyResult({
    required this.matchId,
    required this.gameToken,
    required this.wireMatchState,
    required this.localSeat,
  });

  final String matchId;
  final String gameToken;
  final ludo_wire.LudoMatchState wireMatchState;
  final int localSeat;
}

/// A cancelable, awaitable handle on a room-fill or matchmaking-search
/// wait: [result] resolves once matched, or throws if cancelled or the
/// wait otherwise failed (an expired room, a cancelled/expired ticket, a
/// network error) — every failure path is a normal, displayable UI state,
/// never an unhandled exception.
final class LudoOnlineWait {
  LudoOnlineWait._(this._onCancel) {
    // A wait can fail (e.g. a 403 `ludo_coin_tables_disabled` on the first
    // ticket create) before the search screen has subscribed to [result];
    // the screen still receives the error, but it must not also surface as
    // an unhandled async error.
    _completer.future.ignore();
  }

  /// Server-side half of [cancel]. Returns a ready match instead of `null`
  /// when the server had already matched this wait (a ticket cannot be
  /// cancelled once matched): the player is seated, and for a coin table
  /// already staked, so the wait resolves with that match.
  final Future<LudoOnlineMatchReadyResult?> Function() _onCancel;
  final _completer = Completer<LudoOnlineMatchReadyResult>();
  bool _cancelled = false;

  /// The eventual outcome: the ready match, or a thrown error (including
  /// [StateError]("cancelled") if [cancel] was called first).
  Future<LudoOnlineMatchReadyResult> get result => _completer.future;

  /// Cancels this wait: stops polling and (for a matchmaking search) sends
  /// the ticket-cancel gateway call, so no ticket is left `searching` on
  /// the server. Safe to call more than once; a no-op once [result] has
  /// already resolved.
  Future<void> cancel() async {
    if (_cancelled || _completer.isCompleted) return;
    _cancelled = true;
    LudoOnlineMatchReadyResult? matchedInstead;
    try {
      matchedInstead = await _onCancel();
    } on Object catch (error) {
      // The server-side cancel failed (network, expired token, ...). The
      // wait must still end here: before, the error escaped, [result] never
      // completed and the screen sat on a disabled "Cancelling..." button.
      ludoNetLog('state cancel-failed ${error.runtimeType}');
    }
    if (matchedInstead != null) {
      ludoNetLog('state matched-on-cancel match=${matchedInstead.matchId}');
      _complete(matchedInstead);
      return;
    }
    ludoNetLog('state cancelled');
    if (!_completer.isCompleted) {
      _completer.completeError(StateError('cancelled'));
    }
  }

  void _complete(LudoOnlineMatchReadyResult value) {
    if (!_completer.isCompleted) _completer.complete(value);
  }

  void _fail(Object error) {
    if (!_completer.isCompleted) _completer.completeError(error);
  }
}

final class LudoOnlineController {
  LudoOnlineController({
    required this.gateway,
    required this.authController,
    required this.telemetry,
    this.pollInterval = const Duration(seconds: 1),
    this.transientFailureBudget = 5,
    Clock? clock,
  }) : clock = clock ?? const SystemClock();

  final LudoGateway gateway;
  Future<List<FriendsTable>> friendsTables(Map<String, Object?> command) async {
    final payload = {
      ...command,
      if (command['action'] == 'create')
        'idempotency_key': _newIdempotencyKey('friends'),
    };
    Future<List<FriendsTable>> send() async =>
        gateway.friendsTables(await _gameToken(), payload);
    try {
      return await send();
    } on Object catch (error) {
      if (command['action'] != 'create' || !ludoIsTransientWaitError(error)) {
        rethrow;
      }
      return send();
    }
  }

  final LudoAuthController authController;
  final LudoTelemetry telemetry;

  /// Delay between room/ticket status polls while waiting to be matched.
  /// The ticket/room read is a cheap GET, and the wait screen is short
  /// lived, so 1 s keeps "matched on the server" to "board on screen" close
  /// to one round trip.
  final Duration pollInterval;
  final Clock clock;

  /// How many *consecutive* transient failures ([ludoIsTransientWaitError])
  /// a room-fill or matchmaking wait absorbs before giving up and showing
  /// the "Couldn't reach the server" card. Any successful poll resets the
  /// count, so a long wait over a flaky network survives scattered blips.
  final int transientFailureBudget;

  Future<String> _gameToken() => authController.ensureGameToken();

  String get _subject {
    final state = authController.state;
    if (state == null) {
      throw StateError(
        "LudoAuthController.state is null — ensureGameToken() must "
        "succeed before reading the caller's own subject",
      );
    }
    return state.uid;
  }

  /// Creates a private room and records `ludo_room_created`. The returned
  /// [LudoCreatedRoom] is `waiting`; pass its `roomCode` to
  /// [awaitRoomFilled] to learn once another player joins.
  ///
  /// [coinTier] `null` (the default) creates a free room; a tier stakes
  /// that table's entry fee server-side.
  ///
  /// [profileName] is the player's own profile name; the server shows it to
  /// the friend in the room (private rooms only, where no bot can sit).
  Future<LudoCreatedRoom> createRoom({
    required ludo_wire.LudoMode mode,
    required int seatTarget,
    LudoCoinTier? coinTier,
    String? profileName,
  }) async {
    final token = await _gameToken();
    final result = await gateway.createRoom(
      mode: mode,
      seatTarget: seatTarget,
      idempotencyKey: _newIdempotencyKey('room-create'),
      gameToken: token,
      coinTier: coinTier,
      displayName: profileName,
    );
    telemetry.roomCreated(mode: mode.toWire(), seatTarget: seatTarget);
    return LudoCreatedRoom(
      roomCode: result.room.roomCode,
      inviteLink: result.inviteLink,
      mode: mode,
      seatTarget: seatTarget,
      coinTier: coinTier,
    );
  }

  /// Joins an existing room by code, records `ludo_room_joined`, and
  /// returns the resulting match — always ready immediately (a room's
  /// underlying match is created on its first join and every join fills a
  /// seat, so `joinRoom` itself always returns a fresh `match_state`).
  ///
  /// [profileName] is the player's own profile name, shown to the room owner.
  Future<LudoOnlineMatchReadyResult> joinRoom({
    required String roomCode,
    String? profileName,
  }) async {
    final token = await _gameToken();
    final result = await gateway.joinRoom(
      roomCode: roomCode,
      idempotencyKey: _newIdempotencyKey('room-join'),
      gameToken: token,
      displayName: profileName,
    );
    telemetry.roomJoined(
      mode: result.room.mode.toWire(),
      seatTarget: result.room.seatTarget,
    );
    ludoNetLog(
      'state matched match=${result.matchState.matchId} room=$roomCode '
      'status=${result.matchState.status.name}',
    );
    return LudoOnlineMatchReadyResult(
      matchId: result.matchState.matchId,
      gameToken: token,
      wireMatchState: result.matchState,
      localSeat: _seatForSubject(result.matchState),
    );
  }

  /// Polls `GET /rooms/:roomCode` until it is `matched` (resolves the
  /// returned wait) or [LudoOnlineWait.cancel] is called. A room has no
  /// cancel-on-server semantics (unlike a matchmaking ticket) — cancelling
  /// only stops this device's own poll loop; an unfilled room simply
  /// expires server-side per task 21's sweep.
  LudoOnlineWait awaitRoomFilled({required String roomCode}) {
    final wait = LudoOnlineWait._(() async => null);
    ludoNetLog('state waiting room=$roomCode');
    unawaited(_pollRoom(roomCode: roomCode, wait: wait));
    return wait;
  }

  /// Reads [matchId]'s state and builds the launch result, or returns
  /// `null` while the match is still `waiting` for seats. A room reports
  /// `matched` as soon as its match row exists, which is *before* the
  /// joiner's seat is committed; launching then would open a board with a
  /// one-player roster, so the caller keeps polling instead.
  Future<LudoOnlineMatchReadyResult?> _readyMatch({
    required String matchId,
    required String token,
  }) async {
    final matchState = await gateway.getMatchState(
      matchId: matchId,
      gameToken: token,
    );
    if (matchState.status == ludo_wire.LudoMatchStatus.waiting) return null;
    return LudoOnlineMatchReadyResult(
      matchId: matchId,
      gameToken: token,
      wireMatchState: matchState,
      localSeat: _seatForSubject(matchState),
    );
  }

  void _logMatched(LudoOnlineMatchReadyResult ready, DateTime startedAt) {
    ludoNetLog(
      'state matched match=${ready.matchId} seat=${ready.localSeat} '
      'status=${ready.wireMatchState.status.name} '
      'after=${clock.now().difference(startedAt).inMilliseconds}ms',
    );
  }

  Future<void> _pollRoom({
    required String roomCode,
    required LudoOnlineWait wait,
  }) async {
    final startedAt = clock.now();
    var consecutiveFailures = 0;
    while (!wait._cancelled) {
      try {
        // Re-read every iteration: `ensureGameToken` is cached and only
        // re-mints near expiry, and a game token lives 300s — a wait that
        // reused the first token would start failing with 401 mid-wait.
        final token = await _gameToken();
        final room = await gateway.getRoom(
          roomCode: roomCode,
          gameToken: token,
        );
        if (room.status == LudoRoomStatus.matched && room.matchId != null) {
          final ready = await _readyMatch(matchId: room.matchId!, token: token);
          if (ready != null) {
            if (wait._cancelled) return;
            _logMatched(ready, startedAt);
            wait._complete(ready);
            return;
          }
        }
        if (room.status == LudoRoomStatus.expired) {
          wait._fail(StateError('Room $roomCode expired before it filled'));
          return;
        }
        consecutiveFailures = 0;
      } on Object catch (error) {
        if (wait._cancelled) return;
        consecutiveFailures += 1;
        if (!ludoIsTransientWaitError(error) ||
            consecutiveFailures >= transientFailureBudget) {
          wait._fail(error);
          return;
        }
      }
      await Future<void>.delayed(pollInterval);
    }
  }

  /// Submits a matchmaking ticket, records `ludo_matchmaking_started`, and
  /// returns a wait handle: [LudoOnlineWait.cancel] sends the
  /// ticket-cancel gateway call, so no ticket is left `searching` on the
  /// server (this task's "no orphaned ticket state" acceptance criterion).
  ///
  /// [coinTier] `null` (the default) queues for free play; a tier queues
  /// only against other tickets at that coin table.
  LudoOnlineWait startMatchmaking({
    required ludo_wire.LudoMode mode,
    required int seatTarget,
    LudoCoinTier? coinTier,
  }) {
    late final LudoOnlineWait wait;
    // One key for every create attempt: a retried create after a dropped
    // response replays the same ticket server-side instead of queueing a
    // second one, and a cancel can look the ticket up by it.
    final idempotencyKey = _newIdempotencyKey('ticket-create');
    String? ticketId;
    // The latest create request, if one was ever sent. It pairs inline on
    // the server, so a coin-table player can be seated and charged by a
    // create that returns after Cancel was tapped: cancel waits for it and
    // then cancels (or adopts) that ticket like any other.
    Future<String?>? createInFlight;
    wait = LudoOnlineWait._(() async {
      var id = ticketId;
      final pending = createInFlight;
      if (id == null && pending != null) id = await pending;
      if (id == null && pending == null) return null; // nothing ever sent
      final token = await _gameToken();
      if (id == null) {
        // A create was sent but its response was lost (a timeout): it may
        // still have landed, and paired. Ask the server by key.
        try {
          final ticket = await gateway.getMatchmakingTicketByKey(
            idempotencyKey: idempotencyKey,
            gameToken: token,
          );
          id = ticket.ticketId;
        } on LudoApiException catch (error) {
          if (error.statusCode != 404) rethrow;
          return null; // the create never landed: nothing to cancel
        }
      }
      try {
        await gateway.cancelMatchmakingTicket(ticketId: id, gameToken: token);
        return null;
      } on LudoApiException catch (error) {
        // 409 `ludo_ticket_not_cancellable`: the ticket left `searching`
        // between the last poll and this cancel. If it was matched, the
        // player is already seated (and staked), so take the match.
        if (error.statusCode != 409) rethrow;
        final ticket = await gateway.getMatchmakingTicket(
          ticketId: id,
          gameToken: token,
        );
        final matchId = ticket.matchedMatchId;
        if (ticket.status != LudoMatchmakingTicketStatus.matched ||
            matchId == null) {
          return null;
        }
        return _readyMatch(matchId: matchId, token: token);
      }
    });
    unawaited(
      _runMatchmaking(
        mode: mode,
        seatTarget: seatTarget,
        coinTier: coinTier,
        wait: wait,
        idempotencyKey: idempotencyKey,
        onTicketCreated: (id) => ticketId = id,
        onCreateStarted: (created) => createInFlight = created,
      ),
    );
    return wait;
  }

  Future<void> _runMatchmaking({
    required ludo_wire.LudoMode mode,
    required int seatTarget,
    required LudoCoinTier? coinTier,
    required LudoOnlineWait wait,
    required String idempotencyKey,
    required void Function(String ticketId) onTicketCreated,
    required void Function(Future<String?> created) onCreateStarted,
  }) async {
    final startedAt = clock.now();
    String? ticketId;
    var consecutiveFailures = 0;
    while (!wait._cancelled) {
      try {
        // Re-minted every iteration (cached; refreshed near expiry): a
        // search can outlive the 300s game token.
        final token = await _gameToken();
        // A cancel tapped while the token was being minted saw no ticket and
        // no pending create, so it already ended the wait: never send a
        // create after that (it could seat and charge the player).
        if (wait._cancelled) return;
        if (ticketId == null) {
          // Resolves to the ticket id, or `null` if this attempt failed. A
          // cancel tapped meanwhile awaits it (see `startMatchmaking`).
          final createdId = Completer<String?>();
          onCreateStarted(createdId.future);
          final LudoTicketResult created;
          try {
            created = await gateway.createMatchmakingTicket(
              mode: mode,
              seatTarget: seatTarget,
              idempotencyKey: idempotencyKey,
              gameToken: token,
              coinTier: coinTier,
            );
          } on Object {
            createdId.complete(null);
            rethrow;
          }
          ticketId = created.ticket.ticketId;
          onTicketCreated(ticketId);
          createdId.complete(ticketId);
          ludoNetLog(
            'state searching ticket=$ticketId '
            'status=${created.ticket.status.name} '
            'tier=${coinTier?.wire ?? 'free'}',
          );
          if (wait._cancelled) return;
          telemetry.matchmakingStarted(
            mode: mode.toWire(),
            seatTarget: seatTarget,
          );
        }
        final ticket = await gateway.getMatchmakingTicket(
          ticketId: ticketId,
          gameToken: token,
        );
        if (ticket.status == LudoMatchmakingTicketStatus.matched &&
            ticket.matchedMatchId != null) {
          final ready = await _readyMatch(
            matchId: ticket.matchedMatchId!,
            token: token,
          );
          // A matched ticket's match is normally already active (tickets
          // are marked after the last seat joins); keep polling otherwise.
          if (ready == null) {
            consecutiveFailures = 0;
            await Future<void>.delayed(pollInterval);
            continue;
          }
          if (wait._cancelled) return;
          final matchState = ready.wireMatchState;
          telemetry.matchmakingMatched(
            mode: mode.toWire(),
            seatCount: matchState.players.length,
            searchDuration: clock.now().difference(startedAt),
          );
          _logMatched(ready, startedAt);
          wait._complete(ready);
          return;
        }
        if (ticket.status == LudoMatchmakingTicketStatus.cancelled ||
            ticket.status == LudoMatchmakingTicketStatus.expired) {
          // A coin-tier ticket the server ended (cancelled/expired by it, not
          // the player) means coin tables were switched off or the player
          // can no longer cover the fee: surface the same code a refused
          // create/join carries, so the UI shows its friendly message.
          wait._fail(
            coinTier != null
                ? const LudoApiException(
                    statusCode: 403,
                    code: 'ludo_coin_tables_disabled',
                    message: 'Coin table search ended',
                    diagnosticId: '',
                  )
                : StateError('Matchmaking ticket ${ticket.status.name}'),
          );
          return;
        }
        consecutiveFailures = 0;
      } on Object catch (error) {
        if (wait._cancelled) return;
        consecutiveFailures += 1;
        if (!ludoIsTransientWaitError(error) ||
            consecutiveFailures >= transientFailureBudget) {
          wait._fail(error);
          return;
        }
      }
      await Future<void>.delayed(pollInterval);
    }
  }

  /// The caller's own waiting/active matches with a live seat
  /// (`GET .../matches/active`), for the lobby's "Resume match" banner after
  /// the app was killed mid-match.
  Future<List<LudoActiveMatchSummary>> activeMatches() async {
    final token = await _gameToken();
    final matches = await gateway.getActiveMatches(gameToken: token);
    ludoNetLog(
      'state active-matches n=${matches.length}'
      '${matches.isEmpty ? '' : ' first=${matches.first.matchId} '
                'status=${matches.first.status.name}'}',
    );
    return matches;
  }

  /// Re-enters [matchId] (an [activeMatches] entry): reads its full state and
  /// builds the same launch result a finished room/matchmaking wait hands
  /// the board, so a resumed board is opened exactly like a fresh one.
  /// Throws [StateError] while the match is still `waiting` (no board yet).
  Future<LudoOnlineMatchReadyResult> resumeMatch({
    required String matchId,
  }) async {
    // One retry on a transport failure: right after a relaunch the first
    // read often lands on a cold or flaky connection (ludo-e2e r9 S10, the
    // first Resume tap failed and the second worked).
    LudoOnlineMatchReadyResult? ready;
    for (var attempt = 1; ; attempt++) {
      try {
        final token = await _gameToken();
        ready = await _readyMatch(matchId: matchId, token: token);
        break;
      } on Object catch (error) {
        // Minting the game token reports a transport error as a network
        // LudoAuthFailure; the match read reports it as-is. Both are
        // read-only, so retrying cannot seat or charge anyone.
        final transient =
            error is LudoTransportException ||
            (error is LudoAuthFailure &&
                error.reason == LudoAuthFailureReason.network);
        if (!transient || attempt >= 2) rethrow;
        ludoNetLog('state resume-retry after ${error.runtimeType}');
      }
    }
    if (ready == null) {
      throw StateError('Match $matchId is still waiting for players');
    }
    ludoNetLog(
      'state resumed match=$matchId seat=${ready.localSeat} '
      'status=${ready.wireMatchState.status.name}',
    );
    return ready;
  }

  /// The caller's own seat. Prefers the server's `your_seat`; falls back to
  /// the own-seat `subject` (a server that predates the field, and the one
  /// release in which both are sent).
  int _seatForSubject(ludo_wire.LudoMatchState wireMatchState) {
    final yourSeat = wireMatchState.yourSeat;
    if (yourSeat != null &&
        wireMatchState.players.any((player) => player.seat == yourSeat)) {
      return yourSeat;
    }
    final subject = _subject;
    for (final player in wireMatchState.players) {
      if (player.subject == subject) return player.seat;
    }
    throw StateError('Local subject $subject is not seated in this match');
  }
}
