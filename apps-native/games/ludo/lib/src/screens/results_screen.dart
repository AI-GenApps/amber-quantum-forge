/// The results screen (task 10, upgraded in build 7): shown once
/// `game_board_screen.dart` detects a terminal `LudoMatchState`
/// (`LudoMatchPhase.finished`).
///
/// It opens with a personal header ("You win!", "You finished 2nd", "Good
/// game!"; in Pass N Play, where several humans share the device, it names
/// the winner instead), then a code-drawn podium for the top three seats
/// with 4th place as a pill, a rewards card (this match's XP counting up and
/// the level bar filling to the wallet's real level), a stats row, and the
/// actions: Play again (local modes only) and Home. No monetized "watch an
/// ad" or double-coins UI.
library;

import 'package:flutter/material.dart';
import 'package:ludo_rules/ludo_rules.dart';

import '../game/ludo_board_geometry.dart' show ludoColorPalette;
import '../net/ludo_auth_controller.dart' show LudoAuthController;
import '../net/ludo_gateway.dart' show LudoGateway, LudoXpClaimResult;
import '../state/ludo_settings_scope.dart';
import '../state/ludo_sound_settings.dart';
import '../state/ludo_wallet_state.dart' show LudoWalletState;
import '../state/reduced_motion_setting.dart';
import '../telemetry/ludo_analytics_runtime.dart';
import '../theme/ludo_background_painter.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_3d_button.dart';
import '../widgets/ludo_panel.dart';
import '../widgets/ludo_results_podium.dart';
import '../widgets/ludo_results_rewards_card.dart';
import 'game_board_screen.dart';
import 'mode_setup_sheet.dart' show LudoLocalMatchConfig;

export '../widgets/ludo_results_rewards_card.dart' show LudoWalletProgress;

const _minTapTarget = 48.0;

/// The final 1-based finish rank of every seat in [state], seat 0..n-1 in
/// rank order (winners first).
///
/// Classic's [LudoMatchState.winnerOrder] only records seats up to
/// `players.length - 1` (the match ends the moment only one seat remains
/// unfinished, per `ludo_rules`' own doc), so the single seat missing from
/// it is appended last here. Quick's `winnerOrder` (task 12g) is already
/// the full ranking — the winner followed by every other seat ordered by
/// `rankRemainingPlayers` (`ludo_engine.dart`) at the moment the match
/// ended — so the loop below is a no-op for Quick; this function renders
/// both the same way without needing to branch on ruleset.
List<int> ludoFinalSeatOrder(LudoMatchState state) {
  final order = [...state.winnerOrder];
  for (var seat = 0; seat < state.players.length; seat++) {
    if (!order.contains(seat)) order.add(seat);
  }
  return order;
}

/// The results screen. Always constructed from a terminal [state]
/// (`state.phase == LudoMatchPhase.finished`) — it renders whatever finish
/// order that state carries but never checks phase itself, so a caller
/// under test can supply any terminal-shaped state directly.
class ResultsScreen extends StatefulWidget {
  const ResultsScreen({
    super.key,
    required this.state,
    required this.config,
    required this.seatIdentities,
    required this.soundSettings,
    this.reducedMotion,
    this.rematchDiceSeed,
    this.onQuit,
    this.onRematch,
    this.onHome,
    this.walletState,
    this.gateway,
    this.authController,
    this.xpDelta,
    this.xpClaim,
    this.xpBefore,
    this.localSeat,
    this.isOnline = false,
    this.matchDuration,
  });

  /// XP this match is worth to the local player (win/loss table). With
  /// [xpClaim], drives the rewards card; `null` hides it (no wallet wired).
  final int? xpDelta;

  /// The in-flight (or already settled) `xp/claim` for this match, started
  /// by `GameBoardScreen`. Resolves with the server's result, or `null`
  /// when the claim was only queued offline or failed. The wallet itself is
  /// updated by the board's claim code, not by this screen.
  final Future<LudoXpClaimResult?>? xpClaim;

  /// The wallet's progression and balances as they were before the claim
  /// started, so the level bar can fill from a real starting point. When
  /// `null` the rewards card reads [walletState] as it is first built.
  final LudoWalletProgress? xpBefore;

  /// The terminal match state to render the finish order from.
  final LudoMatchState state;

  /// The match configuration a Play again reuses unchanged.
  final LudoLocalMatchConfig config;

  /// Display identity per seat, in seat order; same shape as
  /// `GameBoardScreen.seatIdentities`.
  final List<LudoSeatIdentity> seatIdentities;

  final LudoSoundSettings soundSettings;
  final ReducedMotionSetting? reducedMotion;

  /// The one local player's seat: 0 against the Computer, the server's seat
  /// in an online match. `null` when several humans share the device (Pass N
  /// Play): the header then names the winner and nobody is marked "You".
  final int? localSeat;

  /// Whether this was an online match. Play again would only start a local
  /// match with the same seats (not an online rematch), so it is not
  /// offered; Home becomes the primary action.
  final bool isOnline;

  /// How long the match took, when this device saw it from the first move.
  /// `null` (resumed or online matches) hides the time.
  final Duration? matchDuration;

  /// Test seam: the dice seed a Play again's new `GameBoardScreen` is built
  /// with. Production leaves this `null` (a fresh time-based seed).
  final int? rematchDiceSeed;

  /// Forwarded to a Play again's new `GameBoardScreen.onQuit`.
  final VoidCallback? onQuit;

  /// Test seam / override for the Play again action. Defaults to pushing a
  /// fresh `GameBoardScreen` with the same [config], replacing this screen.
  final VoidCallback? onRematch;

  /// Test seam / override for the Home action. Defaults to popping back to
  /// the first route on the navigator stack (the home lobby).
  final VoidCallback? onHome;

  /// Task 26e fix: forwarded to a Play again's new `GameBoardScreen`
  /// alongside [gateway]/[authController] so `_submitMatchXp` (and the
  /// level-up celebration) keeps running across a rematch instead of losing
  /// its wiring — mirrors `home_lobby_screen.dart`'s `startLudoLocalMatch`,
  /// which supplies the same three for the original match. The rewards card
  /// also reads the level bar's end value from it.
  final LudoWalletState? walletState;

  /// Task 26e fix: the gateway a Play again's `xp/claim` call goes through.
  final LudoGateway? gateway;

  /// Task 26e fix: mints the game token a Play again's `xp/claim` call
  /// needs.
  final LudoAuthController? authController;

  @override
  State<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends State<ResultsScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _entrance;
  bool _entranceStarted = false;
  bool _reduceMotion = false;

  @override
  void initState() {
    super.initState();
    _entrance = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final setting =
        widget.reducedMotion ?? LudoSettingsScope.read(context)?.reducedMotion;
    _reduceMotion =
        (setting?.value ?? false) || MediaQuery.disableAnimationsOf(context);
    if (_entranceStarted) return;
    _entranceStarted = true;
    if (_reduceMotion) {
      _entrance.value = 1;
    } else {
      _entrance.forward();
    }
  }

  @override
  void dispose() {
    _entrance.dispose();
    super.dispose();
  }

  void _defaultRematch(BuildContext context) {
    final layoutScope = LudoSettingsScope.read(context);
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => GameBoardScreen(
          config: widget.config,
          seatIdentities: widget.seatIdentities,
          soundSettings: widget.soundSettings,
          reducedMotion: widget.reducedMotion ?? layoutScope?.reducedMotion,
          boardLayout: layoutScope?.boardLayout,
          settingsStore: layoutScope?.store,
          diceSeed: widget.rematchDiceSeed,
          onQuit: widget.onQuit,
          walletState: widget.walletState,
          gateway: widget.gateway,
          authController: widget.authController,
        ),
      ),
    );
  }

  void _defaultHome(BuildContext context) {
    Navigator.of(context).popUntil((route) => route.isFirst);
  }

  /// The local seat, when it is a real seat of this match.
  int? get _localSeat {
    final seat = widget.localSeat;
    if (seat == null || seat < 0 || seat >= widget.state.players.length) {
      return null;
    }
    return seat;
  }

  List<LudoResultsEntry> _entries(List<int> order) {
    final state = widget.state;
    return [
      for (var index = 0; index < order.length; index++)
        LudoResultsEntry(
          seat: order[index],
          rank: index + 1,
          name: widget.seatIdentities[order[index]].name,
          avatarId: widget.seatIdentities[order[index]].avatarId,
          seatColor: ludoColorPalette[widget.config.seats[order[index]].color]!,
          tokensHome: state.players[order[index]].finishedCount(state.ruleset),
          tokensTotal: state.ruleset.tokensPerPlayer,
          isLocal: order[index] == _localSeat,
        ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final order = ludoFinalSeatOrder(widget.state);
    final entries = _entries(order);
    final local = _localSeat;
    final localEntry = local == null
        ? null
        : entries.firstWhere((entry) => entry.seat == local);
    final winner = entries.first;
    final xpDelta = widget.xpDelta;
    final xpClaim = widget.xpClaim;
    final showRewards = xpDelta != null && xpClaim != null;
    final showPlayAgain = !widget.isOnline;
    return Scaffold(
      body: LudoBackground(
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 520),
              child: Column(
                children: [
                  Expanded(
                    child: LayoutBuilder(
                      builder: (context, constraints) {
                        return SingleChildScrollView(
                          key: const Key('results-scroll'),
                          padding: const EdgeInsets.symmetric(
                            horizontal: LudoThemeTokens.spaceMd,
                          ),
                          child: ConstrainedBox(
                            constraints: BoxConstraints(
                              minHeight: constraints.maxHeight,
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                const SizedBox(height: LudoThemeTokens.spaceSm),
                                _Header(
                                  animation: _entrance,
                                  headline: _headline(
                                    localEntry: localEntry,
                                    winner: winner,
                                    playerCount: entries.length,
                                  ),
                                  subtitle:
                                      localEntry != null && localEntry.rank > 1
                                      ? '${winner.name} won this match'
                                      : null,
                                  quickReason:
                                      widget.config.ruleset.winCondition ==
                                      LudoWinCondition.oneHomeAndOneCapture,
                                ),
                                const SizedBox(height: LudoThemeTokens.spaceSm),
                                Column(
                                  key: const Key('results-rank-list'),
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    LudoResultsPodium(
                                      entries: entries,
                                      animation: _entrance,
                                    ),
                                    for (final entry in entries.skip(3)) ...[
                                      const SizedBox(
                                        height: LudoThemeTokens.spaceSm,
                                      ),
                                      LudoResultsRankPill(
                                        key: ValueKey(
                                          'results-rank-${entry.seat}',
                                        ),
                                        entry: entry,
                                      ),
                                    ],
                                  ],
                                ),
                                const SizedBox(height: LudoThemeTokens.spaceSm),
                                if (showRewards) ...[
                                  LudoResultsRewardsCard(
                                    delta: xpDelta,
                                    claim: xpClaim,
                                    reducedMotion: _reduceMotion,
                                    walletState: widget.walletState,
                                    before: widget.xpBefore,
                                    creditedTo: local == null
                                        ? _creditedTo()
                                        : null,
                                  ),
                                  const SizedBox(
                                    height: LudoThemeTokens.spaceSm,
                                  ),
                                ],
                                _StatsRow(
                                  stats: _stats(
                                    localEntry: localEntry,
                                    winner: winner,
                                  ),
                                ),
                                const SizedBox(height: LudoThemeTokens.spaceSm),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(
                      LudoThemeTokens.spaceMd,
                      LudoThemeTokens.spaceSm,
                      LudoThemeTokens.spaceMd,
                      LudoThemeTokens.spaceMd,
                    ),
                    child: showPlayAgain
                        ? Row(
                            children: [
                              Expanded(
                                flex: 2,
                                child: _HomeOutlinedButton(
                                  onPressed:
                                      widget.onHome ??
                                      () => _defaultHome(context),
                                ),
                              ),
                              const SizedBox(width: LudoThemeTokens.spaceMd),
                              Expanded(
                                flex: 3,
                                child: ConstrainedBox(
                                  constraints: const BoxConstraints(
                                    minHeight: _minTapTarget,
                                  ),
                                  child: Ludo3dButton(
                                    key: const Key('results-rematch-button'),
                                    semanticLabel: 'Play again',
                                    onPressed: () {
                                      LudoAnalyticsRuntime.instance
                                          .firstSessionStep(
                                            LudoFirstSessionSteps.rematchTapped,
                                          );
                                      (widget.onRematch ??
                                          () => _defaultRematch(context))();
                                    },
                                    child: const FittedBox(
                                      fit: BoxFit.scaleDown,
                                      child: Text(
                                        'Play again',
                                        style: TextStyle(fontSize: 18),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          )
                        : ConstrainedBox(
                            constraints: const BoxConstraints(
                              minWidth: double.infinity,
                              minHeight: _minTapTarget,
                            ),
                            child: Ludo3dButton(
                              key: const Key('results-home-button'),
                              semanticLabel: 'Home',
                              onPressed:
                                  widget.onHome ?? () => _defaultHome(context),
                              child: const Text(
                                'Home',
                                style: TextStyle(fontSize: 18),
                              ),
                            ),
                          ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  String _headline({
    required LudoResultsEntry? localEntry,
    required LudoResultsEntry winner,
    required int playerCount,
  }) {
    if (localEntry == null) return '${winner.name} wins!';
    if (localEntry.rank == 1) return 'You win!';
    if (localEntry.rank == playerCount) return 'Good game!';
    return 'You finished ${ludoOrdinal(localEntry.rank)}';
  }

  /// Whose seat the XP is credited to in Pass N Play: the first seat, which
  /// is the signed-in player's.
  String _creditedTo() {
    final color = widget.config.seats.first.color.name;
    return 'Credited to the ${color[0].toUpperCase()}${color.substring(1)} '
        'seat';
  }

  List<_Stat> _stats({
    required LudoResultsEntry? localEntry,
    required LudoResultsEntry winner,
  }) {
    final duration = widget.matchDuration;
    final home = localEntry ?? winner;
    return [
      _Stat(
        key: 'mode',
        label: 'Mode',
        value: widget.config.ruleset.id == 'quick' ? 'Quick' : 'Classic',
      ),
      if (duration != null)
        _Stat(
          key: 'time',
          label: 'Match time',
          value: _formatDuration(duration),
        ),
      _Stat(
        key: 'home',
        label: localEntry != null ? 'Your tokens home' : 'Winner home',
        value: '${home.tokensHome}/${home.tokensTotal}',
      ),
    ];
  }

  static String _formatDuration(Duration duration) {
    final totalSeconds = duration.inSeconds;
    final hours = totalSeconds ~/ 3600;
    final minutes = (totalSeconds % 3600) ~/ 60;
    final seconds = totalSeconds % 60;
    final ss = seconds.toString().padLeft(2, '0');
    if (hours > 0) {
      return '$hours:${minutes.toString().padLeft(2, '0')}:$ss';
    }
    return '$minutes:$ss';
  }
}

class _Header extends StatelessWidget {
  const _Header({
    required this.animation,
    required this.headline,
    required this.subtitle,
    required this.quickReason,
  });

  final Animation<double> animation;
  final String headline;
  final String? subtitle;
  final bool quickReason;

  @override
  Widget build(BuildContext context) {
    final pop = CurvedAnimation(
      parent: animation,
      curve: const Interval(0.0, 0.4, curve: Curves.easeOutBack),
    );
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ScaleTransition(
          scale: Tween<double>(begin: 0.85, end: 1).animate(pop),
          child: FadeTransition(
            opacity: CurvedAnimation(
              parent: animation,
              curve: const Interval(0.0, 0.3),
            ),
            child: Semantics(
              header: true,
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  headline,
                  key: const Key('results-headline'),
                  textAlign: TextAlign.center,
                  style: LudoTextStyles.displayLarge.copyWith(
                    color: LudoThemeTokens.gold,
                    shadows: const [
                      Shadow(
                        color: LudoThemeTokens.textOutline,
                        offset: Offset(0, 3),
                      ),
                      Shadow(
                        color: LudoThemeTokens.textOutline,
                        offset: Offset(2, 2),
                      ),
                      Shadow(
                        color: LudoThemeTokens.textOutline,
                        offset: Offset(-2, 2),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
        if (subtitle != null) ...[
          const SizedBox(height: LudoThemeTokens.spaceXs),
          Text(
            subtitle!,
            key: const Key('results-subtitle'),
            textAlign: TextAlign.center,
            style: LudoTextStyles.bodyStrong.copyWith(
              color: LudoThemeTokens.textOnDark.withValues(alpha: 0.85),
            ),
          ),
        ],
        if (quickReason) ...[
          const SizedBox(height: LudoThemeTokens.spaceXs),
          Text(
            'Home token + capture',
            key: const Key('results-quick-win-reason'),
            style: LudoTextStyles.bodyStrong.copyWith(
              color: LudoThemeTokens.textOnDark.withValues(alpha: 0.8),
            ),
          ),
        ],
      ],
    );
  }
}

class _Stat {
  const _Stat({required this.key, required this.label, required this.value});

  final String key;
  final String label;
  final String value;
}

class _StatsRow extends StatelessWidget {
  const _StatsRow({required this.stats});

  final List<_Stat> stats;

  @override
  Widget build(BuildContext context) {
    return Row(
      key: const Key('results-stats-row'),
      children: [
        for (var i = 0; i < stats.length; i++) ...[
          if (i > 0) const SizedBox(width: LudoThemeTokens.spaceSm),
          Expanded(
            child: Semantics(
              label: '${stats[i].label}: ${stats[i].value}',
              excludeSemantics: true,
              child: LudoPanel(
                key: ValueKey('results-stat-${stats[i].key}'),
                padding: const EdgeInsets.symmetric(
                  horizontal: LudoThemeTokens.spaceSm,
                  vertical: 10,
                ),
                borderWidth: 2,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        stats[i].value,
                        style: LudoTextStyles.displaySmall.copyWith(
                          color: LudoThemeTokens.gold,
                        ),
                      ),
                    ),
                    const SizedBox(height: 2),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        stats[i].label,
                        maxLines: 1,
                        style: LudoTextStyles.caption.copyWith(
                          color: LudoThemeTokens.textOnDark.withValues(
                            alpha: 0.8,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class _HomeOutlinedButton extends StatelessWidget {
  const _HomeOutlinedButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: _minTapTarget),
      child: Semantics(
        button: true,
        label: 'Home',
        excludeSemantics: true,
        child: OutlinedButton(
          key: const Key('results-home-button'),
          style: OutlinedButton.styleFrom(
            foregroundColor: LudoThemeTokens.textOnDark,
            minimumSize: const Size(0, 56),
            side: const BorderSide(color: LudoThemeTokens.gold, width: 2),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
            ),
          ),
          onPressed: onPressed,
          child: const Text('Home', style: TextStyle(fontSize: 16)),
        ),
      ),
    );
  }
}
