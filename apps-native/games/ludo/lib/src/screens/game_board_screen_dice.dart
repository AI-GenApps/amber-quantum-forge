part of 'game_board_screen.dart';

/// Where the visible die is thrown (the "Dice position" setting) and what
/// each roll does to the dice on screen.

// ignore_for_file: invalid_use_of_protected_member

extension _BoardDice on _GameBoardScreenState {
  bool get _diceInCentre =>
      (_dicePositionSetting?.value ?? LudoDicePosition.centre) ==
      LudoDicePosition.centre;

  /// Listens to the dice-position setting (the widget's, else the app-level
  /// scope's, else none, which means Centre).
  void _bindDicePosition() {
    final setting =
        widget.dicePosition ?? LudoSettingsScope.maybeOf(context)?.dicePosition;
    if (identical(setting, _dicePositionSetting)) return;
    _dicePositionSetting?.removeListener(_onDicePositionChanged);
    _dicePositionSetting = setting;
    setting?.addListener(_onDicePositionChanged);
  }

  void _onDicePositionChanged() {
    if (mounted) setState(() {});
  }

  /// Records [seat]'s [roll] for whichever dice are on screen.
  void _noteDiceRoll(int seat, int roll) {
    // With Reduce Motion on, the dice just show the new value.
    if (!_reducedMotion.value) {
      _centreThrowSerial++;
      // In Centre mode the pad and pod dice stay still: one die, not two.
      if (!_diceInCentre) {
        _rollSerialBySeat[seat] = (_rollSerialBySeat[seat] ?? 0) + 1;
        _rollSerial++;
      }
    }
    _centreRoll = LudoCentreRoll(
      face: roll,
      color: _state.players[seat].color,
      fromPad: _isOnline
          ? seat == widget.onlineMatch!.localSeat
          : !widget.config.seats[seat].isBot,
      throwSerial: _centreThrowSerial,
    );
  }

  /// A roll with no legal move passes the turn at once, so the next seat
  /// (a bot, or the Pass N Play hand-over screen) would take over just as
  /// the centre die lands. Waits out the centre hold and settle first so
  /// the roller sees their result. No wait in By-player mode, with Reduce
  /// Motion on (app or system setting), or when tests turn bot delays off.
  /// The board stays busy throughout, so the next Pass N Play player can't
  /// roll on the previous player's screen before the hand-over shows.
  Future<void> _letCentreDieSettle() async {
    if (!_diceInCentre || _reducedMotion.value) return;
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) return;
    if (widget.botTurnDelay <= Duration.zero) return;
    setState(() => _boardBusy = true);
    try {
      await Future<void>.delayed(ludoCentreDieHold + ludoCentreDieSettle);
    } finally {
      if (mounted) setState(() => _boardBusy = false);
    }
  }

  Widget _buildCentreDice() => LudoCentreDiceOverlay(
    roll: _centreRoll,
    boardKey: _boardKey,
    anchors: _diceAnchors,
    view: _game.view,
    style: _game.skin.dice,
  );
}
