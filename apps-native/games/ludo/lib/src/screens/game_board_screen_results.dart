part of 'game_board_screen.dart';

/// Match completion for `_GameBoardScreenState`: results navigation and the
/// XP claim.

// ignore_for_file: invalid_use_of_protected_member

extension _MatchResultsLogic on _GameBoardScreenState {
  /// Pushes [ResultsScreen], replacing this screen, once [_state] reaches
  /// [LudoMatchPhase.finished] — recording `ludo_match_finished` first.
  /// Returns whether it navigated, so callers can skip any further
  /// turn-advance handling (bot runner / interstitial) once the match is
  /// over. A no-op (returns `false`) otherwise.
  bool _maybeNavigateToResults() {
    if (_state.phase != LudoMatchPhase.finished) return false;
    // Guards against double-recording/double-navigating: an online match
    // can observe more than one `finished` state-source emission (e.g. a
    // reconnect `refresh()` re-delivering the same final state after this
    // screen already handled the first one).
    if (_matchFinishedRecorded) return true;
    _matchFinishedRecorded = true;
    _telemetry.matchFinished(
      variant: widget.onlineMatch != null
          ? widget.onlineVariant!
          : (widget.config.isComputerMatch
                ? LudoMatchVariant.vsComputer
                : LudoMatchVariant.passAndPlay),
      ruleset: widget.config.ruleset.id,
      winnerSeat: _state.winnerOrder.isNotEmpty
          ? _state.winnerOrder.first
          : _state.currentPlayerIndex,
      duration: DateTime.now().difference(_matchStartedAt),
    );
    // Task 26e: fired for every mode (vs Computer, Pass N Play, online),
    // per task 26a's "XP everywhere" decision. Never awaited: XP
    // submission must never delay the results navigation below, and a
    // failed/offline claim is silently queued by `_submitMatchXp` itself
    // rather than surfaced as an error here.
    final xpEnabled =
        !_isTable &&
        widget.walletState != null &&
        widget.gateway != null &&
        widget.authController != null;
    // The wallet as it stands before the claim starts, so the results level
    // bar fills from a real starting point even though the claim (which
    // updates the wallet) outlives this screen. Must be read before
    // [_submitMatchXp] begins.
    final xpBefore = xpEnabled
        ? LudoWalletProgress.of(widget.walletState!)
        : null;
    final resultsKey = GlobalKey();
    final xpClaim = xpEnabled ? _submitMatchXp(resultsKey) : null;
    if (!mounted) return true;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => ResultsScreen(
          key: resultsKey,
          tableScore: _isTable
              ? widget.tableScore ??
                    const Text(
                      'Just for fun, no XP',
                      textAlign: TextAlign.center,
                    )
              : null,
          onRematch: widget.tableRematch,
          state: _state,
          config: widget.config,
          seatIdentities: widget.seatIdentities,
          soundSettings: widget.soundSettings,
          reducedMotion: _reducedMotion,
          onQuit: widget.onQuit,
          walletState: widget.walletState,
          gateway: widget.gateway,
          authController: widget.authController,
          xpDelta: xpEnabled ? _matchXpDelta() : null,
          xpClaim: xpClaim,
          xpBefore: xpBefore,
          localSeat: _resultsLocalSeat,
          isOnline: widget.onlineMatch != null,
          // Only a match this screen saw from its first move has a real
          // duration; a resumed or online board starts from a given state.
          matchDuration: widget.initialState == null
              ? DateTime.now().difference(_matchStartedAt)
              : null,
        ),
      ),
    );
    return true;
  }

  /// The one local player's seat for the results header: the server's seat
  /// online, seat 0 against the Computer, and `null` in Pass N Play where
  /// several humans share the device.
  int? get _resultsLocalSeat {
    final online = widget.onlineMatch;
    if (online != null) return online.localSeat;
    return widget.config.isComputerMatch ? 0 : null;
  }

  /// The XP this finished match is worth to the local seat (win/loss, per
  /// `.agents/games/ludo-vortex/economy.md`'s 100/40 table). Seat 0 is the
  /// local human's seat in every local mode; an online match's local seat
  /// is whichever seat the server assigned this device's subject.
  int _matchXpDelta() {
    final localSeat = widget.onlineMatch?.localSeat ?? 0;
    final localSeatWon =
        _state.winnerOrder.isNotEmpty && _state.winnerOrder.first == localSeat;
    return localSeatWon ? ludoMatchWinXp : ludoMatchLossXp;
  }

  /// Task 26e: submits this finished match's XP delta (win/loss, per
  /// `.agents/games/ludo-vortex/economy.md`'s 100/40 table) through the
  /// offline queue — which persists it locally first, then attempts the
  /// `xp/claim` call, so a call that can't reach the server (no network)
  /// leaves the delta safely queued for the next successful gateway call
  /// rather than losing it. Applies the claim result onto [widget.
  /// walletState] and shows the level-up celebration on a level crossing.
  /// A no-op (resolves `null`) whenever any of the three required
  /// dependencies is `null` (see each field's doc comment).
  ///
  /// Resolves with the server's claim result, or `null` if nothing was
  /// claimed (queued offline, or the claim failed). Never throws: it is
  /// started unawaited from [_maybeNavigateToResults].
  ///
  /// This screen is replaced by [ResultsScreen] right after the claim
  /// starts, and is disposed once that route transition ends — usually
  /// *before* the network call returns. So everything that only needs
  /// [widget.walletState] (applying the result, re-syncing the wallet) runs
  /// regardless of [mounted]; only the level-up celebration, which needs a
  /// live [BuildContext], is guarded by it. [ResultsScreen] shows the same
  /// claim's outcome as its XP line.
  Future<LudoXpOutcome?> _submitMatchXp(GlobalKey resultsKey) async {
    final walletState = widget.walletState;
    final gateway = widget.gateway;
    final authController = widget.authController;
    if (walletState == null || gateway == null || authController == null) {
      return null;
    }
    try {
      final generation = authController.playerChanges.value;
      final uid =
          authController.state?.uid ??
          authController.firebaseAuth.currentUser?.uid;
      final xpDelta = _matchXpDelta();
      final elapsedMs = DateTime.now()
          .difference(_matchStartedAt)
          .inMilliseconds;
      // Snapshot the cached wallet balance before the claim: the `xp/claim`
      // route (`wallet-routes.ts`) only ever reports `levelsGained`, never
      // the coin/diamond amounts a level-up granted — adding those fields
      // there is explicitly out of scope for this task. Diffing
      // [walletState]'s balance before vs. after a fresh [LudoWalletState.
      // refresh] below reports the celebration's true, server-credited
      // reward without fabricating or hand-rolling the reward formula
      // client-side.
      final coinsBeforeClaim = walletState.coins;
      final diamondsBeforeClaim = walletState.diamonds;
      final offlineXpQueue = await _offlineXpQueueFuture;
      if (generation != authController.playerChanges.value) {
        return LudoXpFailure.notSaved;
      }
      await offlineXpQueue.enqueue(
        uid: uid,
        xpDelta: xpDelta,
        elapsedMs: math.max(0, elapsedMs),
        matchesCompleted: 1,
      );
      if (uid == null) {
        try {
          await authController.ensureGameToken();
        } on LudoAuthFailure {
          return null;
        }
      }
      final owner = uid ?? authController.state?.uid;
      if (owner == null || generation != authController.playerChanges.value) {
        return LudoXpFailure.notSaved;
      }
      final result = await walletState.flushXp(offlineXpQueue, owner);
      if (result == null) return null;
      // Deliberately not guarded by `mounted`: [walletState] belongs to the
      // lobby, which outlives this screen, and is what the lobby's XP bar
      // and coin chip read.
      walletState.applyXpClaimResult(result);
      // A level-up's coin/diamond bonus (and any server-side grant for this
      // match) is credited alongside the XP claim, so re-sync the wallet;
      // a failed refresh (offline) leaves the balance unchanged.
      await walletState.refresh();
      final target = resultsKey.currentContext ?? (mounted ? context : null);
      if (result.levelsGained > 0 &&
          target != null &&
          target.mounted &&
          generation == authController.playerChanges.value) {
        final coinsGranted = math.max(0, walletState.coins - coinsBeforeClaim);
        final diamondsGranted = math.max(
          0,
          walletState.diamonds - diamondsBeforeClaim,
        );
        // Not awaited: the claim's result must reach [ResultsScreen]'s XP
        // line without waiting for the player to dismiss the dialog.
        unawaited(
          showLudoLevelUpCelebration(
            target,
            newLevel: result.level,
            reward: LudoLevelUpReward(
              coins: coinsGranted,
              diamonds: diamondsGranted,
            ),
            reducedMotion: _reducedMotion,
          ),
        );
      }
      return result;
    } on Object catch (error) {
      debugPrint('Ludo XP submission failed: ${error.runtimeType}');
      return LudoXpFailure.notSaved;
    }
  }
}
