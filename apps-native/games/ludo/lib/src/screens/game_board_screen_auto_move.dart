part of 'game_board_screen.dart';

/// Auto-move: when the local human's roll leaves only one real choice, the
/// screen plays it for them (like Ludo King) instead of waiting for a tap.
///
/// "One real choice" is a single legal token, or several legal tokens that
/// all sit on the same square (e.g. every token still in the yard after a
/// 6): moving any of them gives the same board. Works for vs-Computer, Pass
/// N Play and online (the online path sends the normal `move_token`; the
/// server still validates it).

extension _AutoMove on _GameBoardScreenState {
  /// The pause before an automatic move, so the player sees the roll and
  /// the highlighted token first. Tied to the bot pacing ([GameBoardScreen.
  /// botTurnDelay], 700 ms by default) so tests that zero the bot delay get
  /// an immediate auto-move too.
  Duration get _autoMoveDelay => widget.botTurnDelay * 0.6;

  /// What the board currently shows: the server view key online, the
  /// engine state object locally. An auto-move only fires if this is
  /// unchanged since it was scheduled.
  Object? get _autoMoveSubject => _isOnline ? (_lastViewKey ?? '') : _state;

  /// The token to move automatically, or `null` when the player has a real
  /// choice (or nothing to move).
  int? _autoMoveToken() {
    if (_state.phase != LudoMatchPhase.awaitingMove) return null;
    final moves = legalMoves(_state);
    if (moves.isEmpty) return null;
    final player = _state.players[_state.currentPlayerIndex];
    final positions = {
      for (final token in player.tokens)
        if (moves.contains(token.id)) token.pathPosition,
    };
    return positions.length == 1 ? moves.first : null;
  }

  /// Schedules the automatic move if it is the local human's move and only
  /// one real choice exists. Safe to call after any state change: it runs
  /// at most once per board state and re-checks everything when it fires,
  /// so a manual tap in the meantime wins.
  void _maybeAutoMove() {
    if (!mounted || !widget.autoMove || !_canMove) return;
    final tokenId = _autoMoveToken();
    if (tokenId == null) return;
    final subject = _autoMoveSubject;
    if (_autoMoveFor == subject) return;
    _autoMoveFor = subject;
    final color = _state.players[_state.currentPlayerIndex].color;
    _autoMoveTimer?.cancel();
    _autoMoveTimer = Timer(_autoMoveDelay, () {
      if (!mounted || _autoMoveSubject != subject || !_canMove) return;
      unawaited(_handleTokenTap(color, tokenId));
    });
  }
}
