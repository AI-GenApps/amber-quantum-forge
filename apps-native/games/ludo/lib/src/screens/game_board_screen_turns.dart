part of 'game_board_screen.dart';

/// Turn hand-off for local matches: what runs after a roll or move changes
/// the active seat (the bot runner or the Pass N Play interstitial).

// ignore_for_file: invalid_use_of_protected_member

extension _TurnAdvance on _GameBoardScreenState {
  /// After a roll/move resolves, drives whatever the *new* active seat
  /// needs: nothing if it's still the same seat (a bonus roll), the
  /// bot-turn runner if it's a bot seat, or the Pass N Play interstitial if
  /// it's a different human seat in a Pass N Play match. Never both — a
  /// vs-Computer match has at most one human seat, and a Pass N Play match
  /// has no bot seats at all.
  ///
  /// A turn change that arrives while one is still being handled (the human
  /// moving, e.g. by auto-move, before the bot runner has fully returned)
  /// is queued, not dropped: dropping it left the bots' turn with nobody
  /// to play it and froze the match.
  Future<void> _handleTurnAdvanced(int previousSeat) async {
    if (_state.phase == LudoMatchPhase.finished) return;
    if (_state.currentPlayerIndex == previousSeat) return;
    if (_turnAdvanceInFlight) {
      _turnAdvanceQueued = true;
      return;
    }
    _turnAdvanceInFlight = true;
    try {
      do {
        _turnAdvanceQueued = false;
        final currentSeat = _state.currentPlayerIndex;
        if (widget.config.seats[currentSeat].isBot) {
          await _runBotTurns();
        } else if (!widget.config.isComputerMatch &&
            !_suppressPassAndPlayInterstitial) {
          await _showPassAndPlayInterstitial(currentSeat);
        }
      } while (_turnAdvanceQueued &&
          mounted &&
          _state.phase != LudoMatchPhase.finished);
    } finally {
      _turnAdvanceInFlight = false;
    }
    _maybeTurnAlert();
  }

  /// Plays the "your turn" chime once each time the turn passes to a seat
  /// a person on this device plays (not on a bonus roll by the same seat).
  void _maybeTurnAlert() {
    if (!mounted || _state.phase == LudoMatchPhase.finished) return;
    final seat = _state.currentPlayerIndex;
    final humanUp = _isOnline
        ? _isLocalSeatsTurn
        : !widget.config.seats[seat].isBot;
    if (!humanUp) {
      _alertedSeat = null;
      return;
    }
    if (_alertedSeat == seat) return;
    _alertedSeat = seat;
    unawaited(LudoArtManifest.sfxTurnAlert());
  }

  /// Drives every consecutive bot seat's turn from the current state via
  /// [LudoBotTurnRunner], applying each step's animation/persistence one at
  /// a time (never jumping straight to the end of the bot sequence), then
  /// navigates to results if that sequence ended the match.
  Future<void> _runBotTurns() async {
    final runner = LudoBotTurnRunner(
      seats: [
        for (final seat in widget.config.seats)
          LudoBotSeat(isBot: seat.isBot, difficulty: seat.botDifficulty),
      ],
      delayBetweenSteps: widget.botTurnDelay,
    );
    await runner.run(
      _state,
      _rng,
      onStep: (step) async {
        if (!mounted) return;
        _noteEvents(step.events);
        setState(() {
          _state = step.state;
          _boardBusy = true;
          _armDeadlineForCurrentTurn();
        });
        try {
          await _game.applyEvents(step.events, step.state);
        } finally {
          if (mounted) setState(() => _boardBusy = false);
        }
        await _persistLocalSave();
      },
    );
    _maybeNavigateToResults();
  }
}
