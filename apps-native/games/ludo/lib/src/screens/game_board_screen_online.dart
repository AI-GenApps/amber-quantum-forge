part of 'game_board_screen.dart';

/// The online half of `_GameBoardScreenState`: applying server views,
/// sending the local seat's commands and leaving a finished/quit match.

// ignore_for_file: invalid_use_of_protected_member

extension _OnlineBoardLogic on _GameBoardScreenState {
  Future<void> _refreshPrivateView() async {
    try {
      final view = await widget.onlineMatch!.stateSource.refresh();
      if (mounted) _applyOnlineView(view);
    } on Object {
      // Swallow: a briefly-unavailable network on resume must never crash
      // the board screen. The state source's own stream (Firestore or
      // polling) will pick the next update up on its own.
    }
  }

  DateTime? _parseDeadline(String? deadlineAt) =>
      deadlineAt == null ? null : DateTime.tryParse(deadlineAt);

  /// Entry point for every server-published [LudoMatchView] (the state
  /// source's stream, a resume refetch, a post-command refresh): queues it
  /// and drains the queue serially so two views never animate at once.
  void _applyOnlineView(LudoMatchView view) {
    // Once quitting, the view that reports our own forfeit must not push the
    // results screen over the board the player is leaving.
    if (!mounted || _quitting) return;
    final controls = view.matchState.controls;
    if (controls != null) {
      _learnServerTime(view);
      final newest = math.max(
        _queuedView?.matchState.controls?.revision ?? 0,
        _tableState?.controls?.revision ?? 0,
      );
      if (controls.revision < newest) return;
      if (controls.away.isNotEmpty) _autoMoveTimer?.cancel();
    }
    final queued = _queuedView;
    if (queued != null) {
      final incomingAt = DateTime.tryParse(view.matchState.updatedAt);
      final queuedAt = DateTime.tryParse(queued.matchState.updatedAt);
      // An older view must not replace a newer one waiting its turn.
      if (incomingAt != null &&
          queuedAt != null &&
          incomingAt.isBefore(queuedAt)) {
        return;
      }
    }
    _queuedView = view;
    unawaited(_drainOnlineViews());
  }

  Future<void> _drainOnlineViews() async {
    if (_applyingViews) return;
    _applyingViews = true;
    try {
      while (mounted) {
        final view = _queuedView;
        if (view == null) break;
        _queuedView = null;
        await _applyOnlineViewNow(view);
      }
    } finally {
      _applyingViews = false;
    }
    _maybeAutoMove();
  }

  static int? _newestSequence(LudoMatchView view) => view.recentEvents.isEmpty
      ? null
      : view.recentEvents.map((event) => event.sequence).reduce(math.max);

  /// Exactly identifies a view's content (state plus newest event), so the
  /// same view delivered twice — the Firestore stream and `refresh()` both
  /// carry it, a command response and a poll both carry it — applies once.
  static String _viewKey(LudoMatchView view) =>
      '${jsonEncode(view.matchState.toWire())}#${_newestSequence(view)}';

  /// Applies a server-published [LudoMatchView]: updates `_state` and
  /// `_turnDeadline`, then renders the transition on [_game].
  ///
  /// Server state is authoritative — nothing here runs the rules engine. The
  /// transition is animated with the existing `LudoGame.applyEvents`
  /// (dice tumble, token hops, capture flight-back, home-arrival burst)
  /// driven by the server's `recent_events` newer than the last rendered
  /// sequence. It *snaps* to the final state instead (no replay) when
  ///
  /// - this is the first view (the baseline: never replay history),
  /// - the view carries no new events to explain a state change, or
  /// - `recent_events` is a 20-event window, so a gap (the lowest new
  ///   sequence is above watermark + 1) means events were missed and a
  ///   partial replay would show a wrong sequence of moves.
  Future<void> _applyOnlineViewNow(LudoMatchView view) async {
    if (!mounted) return;
    final key = _viewKey(view);
    if (key == _lastViewKey) return;
    final updatedAt = DateTime.tryParse(view.matchState.updatedAt);
    final lastUpdatedAt = _lastViewUpdatedAt;
    if (updatedAt != null &&
        lastUpdatedAt != null &&
        updatedAt.isBefore(lastUpdatedAt)) {
      return;
    }
    _lastViewKey = key;
    if (updatedAt != null) _lastViewUpdatedAt = updatedAt;

    if (!_isTable && view.matchState.friendTableId != null) {
      _isTable = true;
    }
    if (_isTable) {
      final me = widget.onlineMatch!.localSeat;
      final controls = view.matchState.controls;
      final missing =
          controls != null &&
          (controls.bots.contains(me) || controls.away.contains(me));
      if (!missing) _canReclaimSeat = false;
      if (missing &&
          !_canReclaimSeat &&
          view.matchState.yourSeat == null &&
          !view.matchState.winnerOrder.contains(me)) {
        unawaited(_refreshPrivateView());
      }
      _tableState = view.matchState;
      if (_checkTimer == null) _checkPresence();
      if (view.matchState.status == ludo_wire.LudoMatchStatus.abandoned) {
        _leaveEndedMatch();
        return;
      }
    }
    final engineState = _toEngineState(view.matchState);
    final watermark = _eventWatermark;
    final newestSequence = _newestSequence(view);
    final fresh = watermark == null
        ? const <int>[]
        : [
            for (final event in view.recentEvents)
              if (event.sequence > watermark) event.sequence,
          ];
    final lowestFresh = fresh.isEmpty ? null : fresh.reduce(math.min);
    final snap =
        watermark == null || lowestFresh == null || lowestFresh > watermark + 1;
    // A baseline with no events yet is -1 (sequences start at 0), so the
    // very first event of the match still replays.
    if (newestSequence != null && newestSequence > (watermark ?? -2)) {
      _eventWatermark = newestSequence;
    } else {
      _eventWatermark ??= -1;
    }
    final replayEvents = snap
        ? const <LudoReplayEvent>[]
        : ludoReplayEventsFromWire(
            view.recentEvents.where((event) => event.sequence > watermark),
          );

    if (view.matchState.yourSeat == null &&
        view.recentEvents.any(
          (event) =>
              event is LudoTurnTimedOutEvent &&
              event.seat == widget.onlineMatch!.localSeat &&
              event.sequence > (watermark ?? -1),
        )) {
      unawaited(_refreshPrivateView());
    }
    _noteEvents(replayEvents);
    _noteDepartures(view, watermark: watermark);
    setState(() {
      final localSeat = widget.onlineMatch!.localSeat;
      if (view.matchState.status != ludo_wire.LudoMatchStatus.active ||
          view.matchState.winnerOrder.contains(localSeat)) {
        _canReclaimSeat = false;
      } else if (view.matchState.yourSeat == localSeat) {
        _canReclaimSeat = view.matchState.canReclaimSeat;
      }
      _state = engineState;
      _turnDeadline = _parseDeadline(view.matchState.deadlineAt);
      _commandOffline = false;
      _boardBusy = true;
    });
    try {
      if (snap) {
        await _game.setMatchState(engineState, animate: false);
      } else {
        await _game.applyEvents(replayEvents, engineState);
      }
    } finally {
      if (mounted) setState(() => _boardBusy = false);
    }
    // Task 26: a server-driven finish (the opponent's winning move, a
    // claimed timeout, a surrender) must navigate to results the same way
    // a local match's own finishing move does — `_maybeNavigateToResults`
    // is idempotent (`_matchFinishedRecorded`), so a later state-source
    // emission after this screen already navigated away is a safe no-op.
    // Quit may have been tapped while the animation above was running.
    if (_quitting || _maybeNavigateToResults()) return;
    _maybeTurnAlert();
    // A match the server ended without the engine reaching `finished` (an
    // abandoned match, a status-only finish) has no results to show: leave
    // instead of keeping an inert board.
    final status = view.matchState.status;
    if (status == ludo_wire.LudoMatchStatus.finished ||
        status == ludo_wire.LudoMatchStatus.abandoned) {
      _leaveEndedMatch();
    }
  }

  /// Converts the server's wire `LudoMatchState` (`ludo_match_models.dart`,
  /// mirroring `packages/api/src/games/ludo/contracts.ts`) into the
  /// `ludo_rules` engine state this screen (and [LudoGame]) render — the
  /// two types share every enum's Dart-side member names (`LudoColor`,
  /// `LudoMatchPhase`) by construction, so no server-side field rename can
  /// silently desync them without also failing `ludo_match_models.dart`'s
  /// own decode.
  LudoMatchState _toEngineState(ludo_wire.LudoMatchState wire) =>
      ludoEngineStateFromWire(wire);

  /// An online match's input is blocked while a board animation is still
  /// resolving, while a command is in flight, and from a server-accepted
  /// command until a newer state has actually been applied (so the stale
  /// pre-command state can never accept a second command).
  bool get _onlineInputBlocked =>
      (_isTable &&
          (_tableState?.controls == null ||
              _tableState!.controls!.away.isNotEmpty ||
              _tableState!.controls!.bots.contains(
                widget.onlineMatch!.localSeat,
              ))) ||
      _canReclaimSeat ||
      _quitting ||
      _boardBusy ||
      _commandInFlight ||
      (_awaitingBaseline != null && _awaitingBaseline == (_lastViewKey ?? ''));

  /// Whether, in the server state this screen last applied, it is the
  /// *local seat's* turn (online only).
  bool get _isLocalSeatsTurn =>
      _state.phase != LudoMatchPhase.finished &&
      _state.currentPlayerIndex == widget.onlineMatch!.localSeat;

  /// Online only: whether tapping [color]'s token [tokenId] would send a
  /// `move_token` right now — the local seat's turn to move, its own color,
  /// and a token the roll lets it move. `legalMoves` is used purely as a UI
  /// predicate (it is what the board's legal-move highlight already uses);
  /// the server still validates and decides the outcome.
  bool _isTokenTappableOnline(LudoColor color, int tokenId) {
    if (!_canMove) return false;
    final localColor = _state.players[widget.onlineMatch!.localSeat].color;
    return color == localColor && legalMoves(_state).contains(tokenId);
  }

  Future<void> _reclaimSeat() async {
    if (!_canReclaimSeat || _commandInFlight || _quitting) return;
    await _sendOnlineCommand(
      kind: 'reclaim_seat',
      tokenId: null,
      send: (key) => widget.onlineMatch!.reclaimSeat(idempotencyKey: key),
    );
  }

  Future<void> _rollDiceOnline() async {
    if (!_canRoll) return;
    final online = widget.onlineMatch!;
    await _sendOnlineCommand(
      kind: 'roll_dice',
      tokenId: null,
      send: (key) => online.rollDice(idempotencyKey: key),
    );
  }

  Future<void> _moveTokenOnline(LudoColor color, int tokenId) async {
    if (!_isTokenTappableOnline(color, tokenId)) return;
    final online = widget.onlineMatch!;
    await _sendOnlineCommand(
      kind: 'move_token',
      tokenId: tokenId,
      send: (key) => online.moveToken(tokenId: tokenId, idempotencyKey: key),
    );
  }

  /// The idempotency key for a (re)attempt of [kind]/[tokenId] against the
  /// state this screen currently shows: a retry of an attempt whose outcome
  /// is unknown reuses its key (the server replays instead of acting
  /// twice), while a new action — or the same action once the board has
  /// moved on — gets a fresh one.
  _OnlineAttempt _attemptFor(String kind, int? tokenId) {
    final stamp = _lastViewKey ?? '';
    final existing = _attempt;
    if (existing != null &&
        existing.kind == kind &&
        existing.tokenId == tokenId &&
        existing.stamp == stamp) {
      return existing;
    }
    return _attempt = _OnlineAttempt(
      kind: kind,
      tokenId: tokenId,
      stamp: stamp,
      key: ludoNewIdempotencyKey('ludo-$kind'),
    );
  }

  /// Sends one local-seat command and reconciles with the server. The
  /// in-flight flag is raised synchronously (before the first `await`) so
  /// input is disabled immediately and a duplicate tap sends nothing.
  Future<void> _sendOnlineCommand({
    required String kind,
    required int? tokenId,
    required Future<LudoMatchStateResult> Function(String key) send,
  }) async {
    _commandInFlight = true;
    final baseline = _lastViewKey ?? '';
    final attempt = _attemptFor(kind, tokenId);
    setState(() {});
    try {
      final result = await send(attempt.key);
      if (kind == 'reclaim_seat' && mounted && !result.idempotent) {
        setState(() => _canReclaimSeat = false);
      }
      _attempt = null;
      if (!mounted) return;
      // `sendCommand` returns only the new match state, not events, so
      // fetch the full view (state + events) to animate from. Until some
      // newer view is applied the stale pre-command state stays locked.
      if (kind != 'reclaim_seat' && (_lastViewKey ?? '') == baseline) {
        _awaitingBaseline = baseline;
      }
      await _resyncOnline();
    } on Object catch (error) {
      if (kind == 'reclaim_seat' && mounted) {
        if (error is LudoApiException && error.statusCode < 500) {
          _attempt = null;
        }
        _showOnlineNotice("Couldn't take your seat back. Try again shortly.");
        await _resyncOnline();
      } else {
        await _handleOnlineCommandError(error);
      }
    } finally {
      _commandInFlight = false;
      if (mounted) setState(() {});
      _maybeAutoMove();
    }
  }

  /// Fetches the ground-truth view and applies it directly:
  /// `FirestoreMatchStateSource.refresh()` does not emit on its `states`
  /// stream, so relying on the stream alone would never show the result of
  /// our own command. A view that also arrives via the stream is applied
  /// once (see [_viewKey]). Returns `false` (and raises the reconnect
  /// banner) when the server can't be reached.
  Future<bool> _resyncOnline() async {
    try {
      final view = await widget.onlineMatch!.stateSource.refresh();
      if (!mounted) return false;
      _applyOnlineView(view);
      return true;
    } on Object {
      if (mounted) setState(() => _commandOffline = true);
      return false;
    }
  }

  /// Classifies a failed command (`LudoApiException` status codes come from
  /// `packages/api/src/games/ludo/errors.ts`):
  ///
  /// - 403/404/409/422 (not your turn, wrong phase, illegal move, not
  ///   seated, match gone) and other 4xx: the server rejected it for the
  ///   state it saw — resync, show a short non-blocking notice, and drop
  ///   the attempt so the next tap uses a fresh idempotency key.
  /// - Anything else (transport failure, timeout, 5xx, token-mint failure):
  ///   the outcome is unknown — keep the attempt (a retry reuses its key),
  ///   show the reconnect banner, and resync.
  Future<void> _handleOnlineCommandError(Object error) async {
    if (!mounted) return;
    final rejected =
        error is LudoApiException &&
        error.statusCode >= 400 &&
        error.statusCode < 500 &&
        error.statusCode != 429;
    if (rejected) {
      _attempt = null;
      final stale = const {403, 404, 409, 422}.contains(error.statusCode);
      _showOnlineNotice(
        stale
            ? 'Board updated - that move was out of date.'
            : "Couldn't send that move. Try again.",
      );
    } else {
      setState(() => _commandOffline = true);
    }
    await _resyncOnline();
  }

  /// Shows [message] in a short-lived [LudoNoticePill] (non-blocking: it
  /// ignores pointers and clears itself).
  void _showOnlineNotice(String message) {
    _noticeTimer?.cancel();
    setState(() => _notice = message);
    _noticeTimer = Timer(const Duration(seconds: 2), () {
      if (mounted) setState(() => _notice = null);
    });
  }

  /// Quit for an online match: forfeits server-side, then leaves. The board
  /// stays up (input blocked, "Leaving match...") until the server answers
  /// or [ludoSurrenderTimeout] passes, so the lobby behind it is re-read
  /// after the forfeit; an unreachable server never traps the player, and
  /// [LudoOnlineMatchSession.quit] keeps retrying after the board is gone.
  Future<void> _quitOnlineMatch() async {
    if (_quitting || _matchFinishedRecorded) return;
    final messenger = ScaffoldMessenger.maybeOf(context);
    _autoMoveTimer?.cancel();
    setState(() => _quitting = true);
    final delivered = await widget.onlineMatch!.quit();
    if (!mounted) return;
    if (!delivered) {
      messenger?.showSnackBar(
        SnackBar(
          key: const Key('surrender-pending-notice'),
          content: Text(
            _isTable
                ? 'Connection lost. Your seat is safe.'
                : "Couldn't reach the server. We'll keep trying to forfeit your "
                      'match.',
          ),
          duration: const Duration(seconds: 4),
        ),
      );
    }
    _leaveBoard();
  }

  /// Pops this board and anything above it (the pause dialog, Settings).
  /// Uses `pop`, which the board's [PopScope] does not block.
  void _leaveBoard() {
    if (!mounted) return;
    final route = ModalRoute.of(context);
    if (route == null || route.isFirst) return;
    Navigator.of(context)
      ..popUntil((other) => other == route)
      ..pop();
  }

  /// Tells the player who just left (quit, or timed out for good): a pill
  /// while the match plays on, a snack bar when that ended it, so it is
  /// still readable over the results screen. Each seat is announced once
  /// (the server can repeat a forfeited seat's event), and seats already
  /// gone in the first view are not announced at all.
  void _noteDepartures(LudoMatchView view, {required int? watermark}) {
    final names = <String>[];
    for (final event in view.recentEvents) {
      if (event is! LudoSeatForfeitedEvent) continue;
      if (!_departedSeats.add(event.seat)) continue;
      if (watermark == null || event.sequence <= watermark) continue;
      if (event.seat == widget.onlineMatch!.localSeat) continue;
      names.add(widget.seatIdentities[event.seat].name);
    }
    if (names.isEmpty) return;
    final message = '${names.join(' and ')} left the match';
    if (view.matchState.status == ludo_wire.LudoMatchStatus.active) {
      _showOnlineNotice(message);
      return;
    }
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      SnackBar(
        key: const Key('seat-left-notice'),
        content: Text(message),
        duration: const Duration(seconds: 3),
      ),
    );
  }

  /// Leaves a board whose server match is terminal ([ludo_wire.
  /// LudoMatchStatus.finished] or [ludo_wire.LudoMatchStatus.abandoned])
  /// although the engine phase never reached finished (so no results screen
  /// applies): an inert board would otherwise sit there forever. The notice
  /// is shown through the app-level [ScaffoldMessenger] so it outlives this
  /// route.
  void _leaveEndedMatch() {
    if (_endedMatchHandled || _quitting || !mounted) return;
    _endedMatchHandled = true;
    ScaffoldMessenger.maybeOf(context)?.showSnackBar(
      const SnackBar(
        key: Key('match-ended-notice'),
        content: Text('This match has ended'),
        duration: Duration(seconds: 3),
      ),
    );
    _leaveBoard();
  }
}
