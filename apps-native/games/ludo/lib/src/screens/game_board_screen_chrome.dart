part of 'game_board_screen.dart';

/// Presentation glue for `_GameBoardScreenState`: the automation overlay,
/// the feed text and the [LudoBoardChromeData] handed to the layout.

// ignore_for_file: invalid_use_of_protected_member

extension _BoardChromeBuilder on _GameBoardScreenState {
  /// Switches to [layout]: re-skins and re-orients the live game (mid-match
  /// safe) and marks the empty seats' yards dimmed.
  void _adoptLayout(LudoBoardLayout layout) {
    _layout = layout;
    _game
      ..skin = skinFor(layout)
      ..view = _viewFor(layout)
      ..dimmedColors = _emptySeatColors();
  }

  /// The board orientation for [layout]: turned so the single local human's
  /// yard is bottom-left (online, or the human vs the computer), unturned
  /// when several people share the phone.
  LudoBoardView _viewFor(LudoBoardLayout layout) {
    final diamond = isDiamond(layout);
    final local = _localColor();
    return local == null
        ? LudoBoardView(diamond: diamond)
        : LudoBoardView.forLocalColor(local, diamond: diamond);
  }

  /// The colour of the one human seat on this device, or `null` for
  /// pass-and-play (several local humans).
  LudoColor? _localColor() {
    final online = widget.onlineMatch;
    if (online != null) return _state.players[online.localSeat].color;
    final humans = [
      for (var seat = 0; seat < widget.config.seats.length; seat++)
        if (!widget.config.seats[seat].isBot) _state.players[seat].color,
    ];
    return humans.length == 1 ? humans.single : null;
  }

  /// Colours with no seat in this match (the unused corners of a 2-player
  /// game). Seat colours come from the engine state, the same source the
  /// board's tokens are drawn from.
  Set<LudoColor> _emptySeatColors() => {
    for (final color in LudoColor.values)
      if (!_state.players.any((player) => player.color == color)) color,
  };

  /// The online board: the Flame canvas plus, in non-release builds only
  /// (`ludoAutomationEnabled`), the automation layer — a transparent hit
  /// target over each token and the invisible match-id / local-seat nodes.
  /// Release builds render only the [GameWidget]; local boards never come
  /// through here at all.
  Widget _buildOnlineBoard() {
    final game = GameWidget(game: _game);
    if (!ludoAutomationEnabled) {
      return Stack(fit: StackFit.expand, children: [game]);
    }
    final online = widget.onlineMatch!;
    final localColor = _state.players[online.localSeat].color;
    final view = _game.view;
    return Stack(
      fit: StackFit.expand,
      children: [
        game,
        LayoutBuilder(
          builder: (context, constraints) {
            final side = math.min(constraints.maxWidth, constraints.maxHeight);
            final boardRect = Rect.fromLTWH(0, 0, side, side);
            final cell = view.cellSize(boardRect);
            return Stack(
              clipBehavior: Clip.none,
              children: [
                for (final placement in LudoGame.placementsFor(_state))
                  _tokenHitTarget(placement, boardRect, view, cell),
                _automationMarker(ludoMatchIdId, online.matchId, left: 0),
                _automationMarker(ludoLocalSeatId, localColor.name, left: 2),
              ],
            );
          },
        ),
      ],
    );
  }

  /// A 1x1 invisible, non-interactive semantics node whose label carries
  /// [label] under the automation [identifier].
  Widget _automationMarker(
    String identifier,
    String label, {
    required double left,
  }) {
    return Positioned(
      left: left,
      top: 0,
      width: 1,
      height: 1,
      child: IgnorePointer(
        child: Semantics(
          container: true,
          identifier: ludoAutomationIdentifier(identifier),
          label: label,
          excludeSemantics: true,
          child: const SizedBox.expand(),
        ),
      ),
    );
  }

  /// The transparent hit target laid over one token. Enabled only while
  /// that token is a legal move for the local seat; tapping it runs the
  /// very handler the Flame token's own tap does ([_handleTokenTap]), whose
  /// in-flight guard guarantees one tap sends exactly one command even if
  /// both the overlay and the canvas token fire.
  Widget _tokenHitTarget(
    LudoTokenPlacement placement,
    Rect boardRect,
    LudoBoardView view,
    double cell,
  ) {
    final color = placement.color;
    final tokenId = placement.tokenId;
    final enabled = _isTokenTappableOnline(color, tokenId);
    // The view-mapped cell center plus the stack fan-out (kept
    // screen-axis-aligned, as tokens stay upright).
    final center = placement.centerIn(
      boardRect,
      view: view,
      yardSlotSpread: _game.skin.yard.slotSpread,
    );
    final stacked =
        placement.stackOffset.x != 0 || placement.stackOffset.y != 0;
    // Stacked tokens are fanned 0.22 cell apart, so a full pin-sized target
    // would cover its neighbors; keep stacked targets narrower than that.
    final width = stacked ? cell * 0.4 : cell * ludoTokenCellWidthFraction;
    final height = stacked ? cell * 0.4 : cell * ludoTokenCellHeightFraction;
    final cx = center.dx;
    final cy = center.dy;
    return Positioned(
      key: ValueKey('token-hit-${color.name}-$tokenId'),
      left: cx - width / 2,
      top: cy - height / 2,
      width: width,
      height: height,
      child: Semantics(
        container: true,
        identifier: ludoAutomationIdentifier(ludoTokenId(color.name, tokenId)),
        label: 'Token ${color.name} $tokenId',
        button: true,
        enabled: enabled,
        onTap: enabled
            ? () => unawaited(_handleTokenTap(color, tokenId))
            : null,
        excludeSemantics: true,
        child: enabled
            ? GestureDetector(
                behavior: HitTestBehavior.opaque,
                excludeFromSemantics: true,
                onTap: () => unawaited(_handleTokenTap(color, tokenId)),
                child: const SizedBox.expand(),
              )
            // A disabled target must not swallow taps meant for the
            // canvas underneath.
            : const IgnorePointer(child: SizedBox.expand()),
      ),
    );
  }

  /// Records what [events] say happened — each seat's latest roll and a
  /// one-line description of the last move — for the pods and the feed.
  void _noteEvents(List<LudoReplayEvent> events) {
    for (final event in events) {
      switch (event) {
        case LudoDiceRolledEvent(:final seat, :final roll):
          _lastRollBySeat[seat] = roll;
          _noteDiceRoll(seat, roll);
          _lastEventMessage = '${_seatLabel(seat)} rolled a $roll';
        case LudoTokenMovedEvent(:final seat, :final from, :final to):
          final steps = _lastRollBySeat[seat] ?? (to - from);
          _lastEventMessage = from < 0
              ? '${_seatLabel(seat)} brought a token out'
              : '${_seatLabel(seat)} moved $steps';
        case LudoTokenCapturedEvent(:final seat, :final byseat):
          _notePop(byseat, LudoPodPopKind.capture);
          final victim = _seatLabel(seat) == 'You'
              ? 'your'
              : "${_seatLabel(seat)}'s";
          _lastEventMessage = '${_seatLabel(byseat)} captured $victim token';
        case LudoTokenFinishedEvent(:final seat):
          _notePop(seat, LudoPodPopKind.home);
          _lastEventMessage = '${_seatLabel(seat)} got a token home';
        case LudoTurnForfeitedEvent(:final seat, :final reason):
          _lastEventMessage = reason == 'three-consecutive-sixes'
              ? '${_seatLabel(seat)} rolled three 6s: turn lost'
              : '${_seatLabel(seat)} had no move';
        case LudoMatchFinishedEvent():
          break;
      }
    }
  }

  /// Earns [seat]'s pod one pop of [kind].
  void _notePop(int seat, LudoPodPopKind kind) {
    _popSerialBySeat[seat] = (_popSerialBySeat[seat] ?? 0) + 1;
    _popKindBySeat[seat] = kind;
  }

  /// How the feed refers to [seat]: "You" for the single human vs the
  /// computer (or the online local seat), the seat's name otherwise.
  String _seatLabel(int seat) {
    final isYou = _isOnline
        ? seat == widget.onlineMatch!.localSeat
        : widget.config.isComputerMatch && !widget.config.seats[seat].isBot;
    return isYou ? 'You' : widget.seatIdentities[seat].name;
  }

  /// The one-line feed: the next action for a human who is up, otherwise the
  /// last thing that happened.
  String? _feedMessage() {
    if (_state.phase == LudoMatchPhase.finished) return null;
    final seat = _state.currentPlayerIndex;
    if (_isTable && MediaQuery.textScalerOf(context).scale(12) > 18) {
      return null;
    }
    if (_tablePaused) return 'Game paused';
    if (_tableState?.controls?.bots.contains(seat) ?? false) {
      return 'Bot playing';
    }
    final humanUp = _isOnline
        ? _isLocalSeatsTurn
        : !widget.config.seats[seat].isBot;
    final last = _lastEventMessage;
    if (humanUp && _state.phase == LudoMatchPhase.awaitingMove) {
      final roll = _state.currentRoll;
      final canBringOut =
          roll == 6 &&
          _state.ruleset.requiresYardExitRoll &&
          _state.players[seat].tokens.any(
            (token) => token.state(_state.ruleset) == LudoTokenState.yard,
          );
      return 'Rolled a $roll: move a token'
          '${canBringOut ? ' or bring one out' : ''}';
    }
    if (humanUp) {
      final whose = _seatLabel(seat) == 'You'
          ? 'your roll'
          : "${widget.seatIdentities[seat].name}'s roll";
      return last == null ? 'Roll the dice to play' : '$last \u00b7 $whose';
    }
    return last ?? '${widget.seatIdentities[seat].name} is playing';
  }

  /// Everything the selected layout needs, derived from the current state.
  LudoBoardChromeData _chromeData({bool inDock = false}) {
    final view = _game.view;
    final finished = _state.phase == LudoMatchPhase.finished;
    final reducedMotion =
        _reducedMotion.value ||
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false);
    // Exactly one person on this device: online, or the human vs the
    // computer. Pass N Play has several local seats, so no seat is "You".
    final localHumans = _isOnline
        ? 1
        : widget.config.seats.where((seat) => !seat.isBot).length;
    final wallet = widget.walletState;
    final pods = <LudoScreenCorner, LudoSeatPodData>{};
    for (var seat = 0; seat < widget.config.seats.length; seat++) {
      final config = widget.config.seats[seat];
      final isActive =
          !_tablePaused && !finished && _state.currentPlayerIndex == seat;
      final player = _state.players[seat];
      final isLocal = _isOnline
          ? seat == widget.onlineMatch!.localSeat
          : !config.isBot;
      final isYou = isLocal && localHumans == 1;
      pods[view.screenCornerOf(player.color)] = LudoSeatPodData(
        corner: view.screenCornerOf(player.color),
        color: player.color,
        name: widget.seatIdentities[seat].name,
        avatarId: widget.seatIdentities[seat].avatarId,
        tableStatus: _tableState?.controls?.away.contains(seat) == true
            ? 'Away'
            : _tablePaused
            ? 'Paused'
            : _tableState?.controls?.bots.contains(seat) == true
            ? 'Bot'
            : null,
        isActive: isActive,
        isLocal: isLocal,
        isYou: isYou,
        // Only the local player's own level is known (and only once the
        // wallet has synced); an opponent's level is never shown.
        level: isYou && wallet != null && wallet.hasSynced
            ? wallet.level
            : null,
        isBot: config.isBot,
        deadline: isActive && _deadlineTracked ? _turnDeadline : null,
        turnDuration: ludoTurnDuration,
        clock: widget.nowForTest,
        reducedMotion: reducedMotion,
        popSerial: _popSerialBySeat[seat] ?? 0,
        popKind: _popKindBySeat[seat],
        lastRoll: _lastRollBySeat[seat],
        rollSerial: _rollSerialBySeat[seat] ?? 0,
        tokensHome: player.finishedCount(_state.ruleset),
        hasCaptured:
            widget.config.ruleset.winCondition ==
                LudoWinCondition.oneHomeAndOneCapture &&
            player.hasCaptured,
      );
    }
    for (final color in _emptySeatColors()) {
      final corner = view.screenCornerOf(color);
      pods[corner] = LudoSeatPodData.empty(
        corner: corner,
        color: color,
        tableStatus: _isTable ? '${_state.players.length}-player game' : null,
      );
    }
    return LudoBoardChromeData(
      tableDockHeight: inDock
          ? (MediaQuery.textScalerOf(context).scale(16) > 23 ? 166 : 158)
          : null,
      tableDock: inDock ? _tableBar() : null,
      paused: _tablePaused,
      board: KeyedSubtree(
        key: _boardKey,
        child: _isOnline ? _buildOnlineBoard() : GameWidget(game: _game),
      ),
      pods: pods,
      boardSkin: _game.skin,
      view: view,
      diceAnchors: _diceAnchors,
      currentRoll: _state.currentRoll,
      canRoll: _canRoll,
      onRoll: _rollDice,
      onPause: _openPauseDialog,
      rolling: _boardBusy,
      rollSerial: _rollSerial,
      feedMessage: _feedMessage(),
      isOnline: _isOnline,
      activeColor: _state.phase == LudoMatchPhase.finished
          ? null
          : _state.players[_state.currentPlayerIndex].color,
    );
  }
}

/// Top-anchored pill shown when the server keeps answering 403/404 for this
/// match: it explains the board is frozen and offers the exit.
class _MatchUnavailablePill extends StatelessWidget {
  const _MatchUnavailablePill({required this.onLeave});

  final VoidCallback onLeave;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.topCenter,
      child: SafeArea(
        child: Container(
          key: const Key('match-unavailable-pill'),
          margin: const EdgeInsets.only(top: LudoThemeTokens.spaceSm),
          padding: const EdgeInsets.symmetric(
            horizontal: LudoThemeTokens.spaceLg,
            vertical: LudoThemeTokens.spaceXs,
          ),
          decoration: BoxDecoration(
            color: LudoThemeTokens.backgroundDeepBlue,
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
            border: Border.all(color: LudoThemeTokens.gold, width: 2),
            boxShadow: LudoThemeTokens.shadowPanel,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'This match has ended.',
                style: TextStyle(
                  fontFamily: LudoThemeTokens.fontDisplay,
                  color: LudoThemeTokens.textOnDark,
                  fontSize: 14,
                ),
              ),
              const SizedBox(width: LudoThemeTokens.spaceSm),
              Semantics(
                container: true,
                identifier: ludoAutomationIdentifier('ludo-leave-match'),
                label: 'Leave match',
                button: true,
                onTap: onLeave,
                excludeSemantics: true,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 48),
                  child: TextButton(
                    key: const Key('match-unavailable-leave-button'),
                    onPressed: onLeave,
                    child: const Text('Leave match'),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Covers the board while an online Quit is being sent to the server.
class _LeavingMatchOverlay extends StatelessWidget {
  const _LeavingMatchOverlay();

  @override
  Widget build(BuildContext context) {
    return const Stack(
      key: Key('leaving-match-overlay'),
      fit: StackFit.expand,
      children: [
        ModalBarrier(dismissible: false, color: Colors.black54),
        LudoNoticePill(message: 'Leaving match...'),
      ],
    );
  }
}
