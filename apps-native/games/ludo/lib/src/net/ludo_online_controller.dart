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
import 'ludo_auth_controller.dart';
import 'ludo_engine_state_codec.dart' show ludoSubjectIsBot;
import 'ludo_gateway.dart';
import 'ludo_http.dart' show LudoTransportException;
import 'ludo_match_models.dart' as ludo_wire;
import 'ludo_session_models.dart'
    show LudoMatchmakingTicketStatus, LudoRoomStatus;
import 'ludo_wire_json.dart' show LudoApiException, LudoProtocolException;

int _idempotencyCounter = 0;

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
  });

  final String roomCode;
  final String inviteLink;
  final ludo_wire.LudoMode mode;
  final int seatTarget;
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
  LudoOnlineWait._(this._onCancel);

  final Future<void> Function() _onCancel;
  var _completer = Completer<LudoOnlineMatchReadyResult>();
  bool _cancelled = false;

  /// Re-runs the wait's polling loop; set by the controller that created
  /// this wait. See [retry].
  Future<void> Function()? _restart;

  /// The match id once the room/ticket was seen `matched`, even if the
  /// follow-up match-state fetch then failed. A failed wait with a known
  /// [matchedMatchId] means the match exists server-side and this player
  /// holds a seat in it.
  String? _matchedMatchId;

  /// The matchmaking ticket this wait is polling (`null` for a room wait,
  /// or once the ticket ended and a retry must create a fresh one).
  String? _ticketId;

  /// The eventual outcome: the ready match, or a thrown error (including
  /// [StateError]("cancelled") if [cancel] was called first).
  Future<LudoOnlineMatchReadyResult> get result => _completer.future;

  /// The id of the match this wait was matched into, if it got that far.
  String? get matchedMatchId => _matchedMatchId;

  /// Cancels this wait: stops polling and (for a matchmaking search) sends
  /// the ticket-cancel gateway call, so no ticket is left `searching` on
  /// the server. Safe to call more than once; a no-op once [result] has
  /// already resolved.
  Future<void> cancel() async {
    if (_cancelled || _completer.isCompleted) return;
    _cancelled = true;
    await _onCancel();
    if (!_completer.isCompleted) {
      _completer.completeError(StateError('cancelled'));
    }
  }

  /// Re-runs a wait that already failed (not cancelled): [result] returns a
  /// fresh future (read it again after calling this) and the same polling
  /// loop restarts — for a matchmaking search, on the same ticket if it is
  /// still live, otherwise with a new one. A no-op unless the wait has
  /// failed.
  void retry() {
    final restart = _restart;
    if (restart == null || _cancelled || !_completer.isCompleted) return;
    _completer = Completer<LudoOnlineMatchReadyResult>();
    unawaited(restart());
  }

  void _complete(LudoOnlineMatchReadyResult value) {
    if (!_completer.isCompleted) _completer.complete(value);
  }

  void _fail(Object error) {
    if (!_completer.isCompleted) {
      _completer.completeError(error);
      // A caller that only reads [result] later (e.g. after a screen
      // rebuild) must not see an unhandled-async-error report for a
      // failure it will observe through that future.
      unawaited(_completer.future.then<void>((_) {}, onError: (_) {}));
    }
  }
}

final class LudoOnlineController {
  LudoOnlineController({
    required this.gateway,
    required this.authController,
    required this.telemetry,
    this.pollInterval = const Duration(seconds: 2),
    this.maxTransientFailures = 5,
    Clock? clock,
  }) : clock = clock ?? const SystemClock();

  final LudoGateway gateway;
  final LudoAuthController authController;
  final LudoTelemetry telemetry;
  final Duration pollInterval;

  /// How many consecutive transient failures (transport error, 5xx/429/401,
  /// malformed response) a room/matchmaking wait absorbs before it gives
  /// up. Each failure backs off by an extra [pollInterval], so the default
  /// budget of 5 rides out roughly 20s of trouble at the default 2s poll.
  /// Definitive answers (404, expired room, cancelled/expired ticket) never
  /// consume this budget — they fail the wait immediately.
  final int maxTransientFailures;
  final Clock clock;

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
  Future<LudoCreatedRoom> createRoom({
    required ludo_wire.LudoMode mode,
    required int seatTarget,
  }) async {
    final token = await _gameToken();
    final result = await gateway.createRoom(
      mode: mode,
      seatTarget: seatTarget,
      idempotencyKey: _newIdempotencyKey('room-create'),
      gameToken: token,
    );
    telemetry.roomCreated(mode: mode.toWire(), seatTarget: seatTarget);
    return LudoCreatedRoom(
      roomCode: result.room.roomCode,
      inviteLink: result.inviteLink,
      mode: mode,
      seatTarget: seatTarget,
    );
  }

  /// Joins an existing room by code, records `ludo_room_joined`, and
  /// returns the resulting match — always ready immediately (a room's
  /// underlying match is created on its first join and every join fills a
  /// seat, so `joinRoom` itself always returns a fresh `match_state`).
  Future<LudoOnlineMatchReadyResult> joinRoom({
    required String roomCode,
  }) async {
    final token = await _gameToken();
    final result = await gateway.joinRoom(
      roomCode: roomCode,
      idempotencyKey: _newIdempotencyKey('room-join'),
      gameToken: token,
    );
    telemetry.roomJoined(
      mode: result.room.mode.toWire(),
      seatTarget: result.room.seatTarget,
    );
    return LudoOnlineMatchReadyResult(
      matchId: result.matchState.matchId,
      gameToken: token,
      wireMatchState: result.matchState,
      localSeat: _seatForSubject(result.matchState),
    );
  }

  /// Whether [error] is worth retrying inside a wait loop: network and
  /// framing trouble, server-side 5xx/429/408, and a 401 (the game token
  /// expired mid-wait — the next iteration mints a fresh one through
  /// `ensureGameToken`). A 404 or any other definitive 4xx is not.
  static bool _isTransient(Object error) => switch (error) {
    LudoTransportException() => true,
    LudoProtocolException() => true,
    LudoApiException(:final statusCode) =>
      statusCode >= 500 ||
          statusCode == 429 ||
          statusCode == 408 ||
          statusCode == 401,
    LudoAuthFailure(:final reason) =>
      reason != LudoAuthFailureReason.firebaseUnavailable,
    _ => false,
  };

  /// Polls `GET /rooms/:roomCode` until it is `matched` (resolves the
  /// returned wait) or [LudoOnlineWait.cancel] is called. A room has no
  /// cancel-on-server semantics (unlike a matchmaking ticket) — cancelling
  /// only stops this device's own poll loop; an unfilled room simply
  /// expires server-side per task 21's sweep.
  ///
  /// The game token is minted per iteration (it is cached and refreshed
  /// ahead of its 300s expiry), so a room that waits longer than one token
  /// lifetime for a friend keeps working. Transient errors are retried up
  /// to [maxTransientFailures] times in a row.
  LudoOnlineWait awaitRoomFilled({required String roomCode}) {
    final wait = LudoOnlineWait._(() async {});
    wait._restart = () => _pollRoom(roomCode: roomCode, wait: wait);
    unawaited(wait._restart!());
    return wait;
  }

  Future<void> _pollRoom({
    required String roomCode,
    required LudoOnlineWait wait,
  }) async {
    var failures = 0;
    while (!wait._cancelled) {
      try {
        final token = await _gameToken();
        final room = await gateway.getRoom(
          roomCode: roomCode,
          gameToken: token,
        );
        if (room.status == LudoRoomStatus.matched && room.matchId != null) {
          wait._matchedMatchId = room.matchId;
          final matchState = await gateway.getMatchState(
            matchId: room.matchId!,
            gameToken: token,
          );
          wait._complete(
            LudoOnlineMatchReadyResult(
              matchId: room.matchId!,
              gameToken: token,
              wireMatchState: matchState,
              localSeat: _seatForSubject(matchState),
            ),
          );
          return;
        }
        if (room.status == LudoRoomStatus.expired) {
          wait._fail(StateError('Room $roomCode expired before it filled'));
          return;
        }
        failures = 0;
      } on Object catch (error) {
        if (wait._cancelled) return;
        failures += 1;
        if (!_isTransient(error) || failures >= maxTransientFailures) {
          await _failWait(wait, error);
          return;
        }
      }
      await Future<void>.delayed(pollInterval * (failures + 1));
    }
  }

  /// Fails [wait] with [error] — unless the wait already knew its match id,
  /// in which case the match exists and this player is seated in it, so one
  /// last `GET active-match` lookup tries to resume into it instead of
  /// dropping the player on an error card.
  Future<void> _failWait(LudoOnlineWait wait, Object error) async {
    if (wait._matchedMatchId != null) {
      try {
        final resumed = await fetchActiveMatch();
        if (resumed != null && resumed.matchId == wait._matchedMatchId) {
          wait._complete(resumed);
          return;
        }
      } on Object {
        // Fall through: report the original failure.
      }
    }
    wait._fail(error);
  }

  /// Looks up the caller's in-progress online match
  /// (`GET /active-match`), for the lobby's "Resume online match" entry.
  /// Returns `null` when there is none. Throws on a network/auth failure —
  /// the caller decides whether that is worth surfacing (the lobby just
  /// hides the entry).
  Future<LudoOnlineMatchReadyResult?> fetchActiveMatch() async {
    final token = await _gameToken();
    final matchState = await gateway.getActiveMatch(gameToken: token);
    if (matchState == null) return null;
    return LudoOnlineMatchReadyResult(
      matchId: matchState.matchId,
      gameToken: token,
      wireMatchState: matchState,
      localSeat: _seatForSubject(matchState),
    );
  }

  /// Submits a matchmaking ticket, records `ludo_matchmaking_started`, and
  /// returns a wait handle: [LudoOnlineWait.cancel] sends the
  /// ticket-cancel gateway call, so no ticket is left `searching` on the
  /// server (this task's "no orphaned ticket state" acceptance criterion).
  LudoOnlineWait startMatchmaking({
    required ludo_wire.LudoMode mode,
    required int seatTarget,
  }) {
    late final LudoOnlineWait wait;
    wait = LudoOnlineWait._(() async {
      final id = wait._ticketId;
      if (id == null) return;
      final token = await _gameToken();
      await gateway.cancelMatchmakingTicket(ticketId: id, gameToken: token);
    });
    wait._restart = () => _runMatchmaking(
      mode: mode,
      seatTarget: seatTarget,
      wait: wait,
      startedAt: clock.now(),
    );
    unawaited(wait._restart!());
    return wait;
  }

  Future<void> _runMatchmaking({
    required ludo_wire.LudoMode mode,
    required int seatTarget,
    required LudoOnlineWait wait,
    required DateTime startedAt,
  }) async {
    var failures = 0;
    // One key for every create attempt of this run, so a retry after a lost
    // response replays the same ticket instead of opening a second one.
    final createKey = _newIdempotencyKey('ticket-create');
    while (!wait._cancelled) {
      try {
        final token = await _gameToken();
        if (wait._ticketId == null) {
          final created = await gateway.createMatchmakingTicket(
            mode: mode,
            seatTarget: seatTarget,
            idempotencyKey: createKey,
            gameToken: token,
          );
          wait._ticketId = created.ticket.ticketId;
          if (wait._cancelled) return;
          telemetry.matchmakingStarted(
            mode: mode.toWire(),
            seatTarget: seatTarget,
          );
        }
        final ticket = await gateway.getMatchmakingTicket(
          ticketId: wait._ticketId!,
          gameToken: token,
        );
        if (ticket.status == LudoMatchmakingTicketStatus.matched &&
            ticket.matchedMatchId != null) {
          wait._matchedMatchId = ticket.matchedMatchId;
          final matchState = await gateway.getMatchState(
            matchId: ticket.matchedMatchId!,
            gameToken: token,
          );
          final botCount = matchState.players
              .where((player) => ludoSubjectIsBot(player.subject))
              .length;
          telemetry.matchmakingMatched(
            mode: mode.toWire(),
            seatCount: matchState.players.length,
            searchDuration: clock.now().difference(startedAt),
          );
          if (botCount > 0) {
            telemetry.botFillTriggered(mode: mode.toWire(), botCount: botCount);
          }
          wait._complete(
            LudoOnlineMatchReadyResult(
              matchId: ticket.matchedMatchId!,
              gameToken: token,
              wireMatchState: matchState,
              localSeat: _seatForSubject(matchState),
            ),
          );
          return;
        }
        if (ticket.status == LudoMatchmakingTicketStatus.cancelled ||
            ticket.status == LudoMatchmakingTicketStatus.expired) {
          // A retry after a dead ticket must search again from scratch.
          wait._ticketId = null;
          wait._fail(StateError('Matchmaking ticket ${ticket.status.name}'));
          return;
        }
        failures = 0;
      } on Object catch (error) {
        if (wait._cancelled) return;
        failures += 1;
        if (!_isTransient(error) || failures >= maxTransientFailures) {
          if (error is LudoApiException && error.statusCode == 404) {
            // The ticket is gone server-side; a retry must open a new one.
            wait._ticketId = null;
          }
          await _failWait(wait, error);
          return;
        }
      }
      await Future<void>.delayed(pollInterval * (failures + 1));
    }
  }

  int _seatForSubject(ludo_wire.LudoMatchState wireMatchState) {
    final subject = _subject;
    for (final player in wireMatchState.players) {
      if (player.subject == subject) return player.seat;
    }
    throw StateError('Local subject $subject is not seated in this match');
  }
}
