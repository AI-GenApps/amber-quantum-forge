/// The results screen's rewards card: this match's XP counting up and the
/// level bar filling to the wallet's real level and XP once the match's
/// `xp/claim` settles.
///
/// Honesty rules this card follows (the claim outlives the board screen,
/// arrives through a [Future], and the offline queue can flush several
/// matches in one claim):
///
/// * The count-up is always this match's own `delta`; it is never replaced
///   by a before/after difference.
/// * `xp` is LIFETIME XP and `xpRequiredForNextLevel` only the current
///   level's span, so the bar works on XP *into* the level, derived with
///   `ludo_level_curve.dart`. When the server's span disagrees with that
///   curve the card shows no "x / y" text and no bar (the level badge still
///   shows) rather than invented numbers.
/// * The bar's start is the wallet snapshot taken *before* the claim began
///   ([LudoWalletProgress]); its end is read from the [LudoWalletState]
///   after the claim settled. Nothing on the bar is computed or guessed. If
///   the wallet had never synced before the claim, the start is unknown and
///   the bar is drawn at its end value without a fill animation.
/// * While the claim is pending, or when it was only queued offline, the
///   bar stays where the wallet last said it was.
/// * Coins appear only as a "Level-up bonus", from the wallet's coin
///   difference across a claim that crossed a level. The server's claim
///   response carries no coin fields, so no per-match coin figure exists.
library;

import 'package:flutter/material.dart';

import '../net/ludo_gateway.dart'
    show LudoXpClaimResult, LudoXpOutcome, LudoXpFailure;
import '../state/ludo_level_curve.dart';
import '../state/ludo_wallet_state.dart' show LudoWalletState;
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_panel.dart';

/// A snapshot of the wallet's progression and balances, taken before an
/// `xp/claim` starts.
@immutable
class LudoWalletProgress {
  const LudoWalletProgress({
    required this.known,
    required this.level,
    required this.xp,
    required this.xpRequired,
    required this.coins,
    required this.diamonds,
  });

  /// Reads [wallet] right now. [known] is `false` until the wallet has
  /// synced with the server at least once, since its defaults are not real
  /// values.
  factory LudoWalletProgress.of(LudoWalletState wallet) => LudoWalletProgress(
    known: wallet.hasSynced,
    level: wallet.level,
    xp: wallet.xp,
    xpRequired: wallet.xpRequiredForNextLevel,
    coins: wallet.coins,
    diamonds: wallet.diamonds,
  );

  final bool known;
  final int level;

  /// LIFETIME XP (the server's `xp`), not XP inside the level.
  final int xp;

  /// The current level's XP span (the server's `xpRequiredForNextLevel`).
  final int xpRequired;
  final int coins;
  final int diamonds;

  /// XP earned inside [level], or `null` when it cannot be stated honestly
  /// (see [ludoXpIntoLevel]).
  int? get xpIntoLevel =>
      ludoXpIntoLevel(level: level, xp: xp, serverXpRequired: xpRequired);

  /// Bar fill, `0.0` to `1.0`, or `null` when unknown.
  double? get fraction {
    final into = xpIntoLevel;
    if (into == null || xpRequired <= 0) return null;
    return (into / xpRequired).clamp(0.0, 1.0).toDouble();
  }
}

/// The rewards card. See the library comment for what it shows and why.
class LudoResultsRewardsCard extends StatefulWidget {
  const LudoResultsRewardsCard({
    super.key,
    required this.delta,
    required this.claim,
    required this.reducedMotion,
    this.walletState,
    this.before,
    this.creditedTo,
  });

  /// This match's XP (win/loss table).
  final int delta;

  /// The match's `xp/claim`: the server's result, or `null` when it was
  /// only queued offline or failed.
  final Future<LudoXpOutcome?> claim;

  /// Whether to skip the count-up and bar fill.
  final bool reducedMotion;

  /// The wallet the claim was applied to; the bar's end value is read from
  /// it. Without one the claim result's own values are used.
  final LudoWalletState? walletState;

  /// The wallet before the claim started. When `null` it is read from
  /// [walletState] as this card is created.
  final LudoWalletProgress? before;

  /// Set when the XP belongs to a specific seat rather than "you" (Pass N
  /// Play): names that seat under the card title.
  final String? creditedTo;

  @override
  State<LudoResultsRewardsCard> createState() => _LudoResultsRewardsCardState();
}

enum _ClaimStatus { pending, applied, queued, failed }

class _LudoResultsRewardsCardState extends State<LudoResultsRewardsCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  LudoWalletProgress? _before;
  LudoWalletProgress? _after;
  LudoXpClaimResult? _result;
  _ClaimStatus _status = _ClaimStatus.pending;
  int _bonusCoins = 0;
  int _bonusDiamonds = 0;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    );
    final wallet = widget.walletState;
    _before =
        widget.before ??
        (wallet == null ? null : LudoWalletProgress.of(wallet));
    _listen(widget.claim);
  }

  @override
  void didUpdateWidget(covariant LudoResultsRewardsCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.claim, widget.claim)) _listen(widget.claim);
  }

  void _listen(Future<LudoXpOutcome?> claim) {
    claim
        .then<LudoXpOutcome?>((result) => result)
        .catchError((Object _) => LudoXpFailure.notSaved)
        .then((result) {
          if (!mounted || !identical(claim, widget.claim)) return;
          if (result is LudoXpFailure) {
            setState(() => _status = _ClaimStatus.failed);
          } else {
            _settle(result as LudoXpClaimResult?);
          }
        });
  }

  void _settle(LudoXpClaimResult? result) {
    final wallet = widget.walletState;
    setState(() {
      _result = result;
      if (result == null) {
        _status = _ClaimStatus.queued;
        return;
      }
      _status = _ClaimStatus.applied;
      _after = wallet != null
          ? LudoWalletProgress.of(wallet)
          : LudoWalletProgress(
              known: true,
              level: result.level,
              xp: result.xp,
              xpRequired: result.xpRequiredForNextLevel,
              coins: 0,
              diamonds: 0,
            );
      final before = _before;
      if (wallet != null &&
          before != null &&
          before.known &&
          result.levelsGained > 0) {
        _bonusCoins = wallet.coins - before.coins;
        _bonusDiamonds = wallet.diamonds - before.diamonds;
        if (_bonusCoins < 0) _bonusCoins = 0;
        if (_bonusDiamonds < 0) _bonusDiamonds = 0;
      }
    });
    if (widget.reducedMotion) {
      _controller.value = 1;
    } else {
      _controller.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  /// Whether the bar can animate from a real start to a real end.
  bool get _canFill =>
      _status == _ClaimStatus.applied &&
      _before != null &&
      _before!.known &&
      _after != null &&
      _before!.fraction != null &&
      _after!.fraction != null &&
      _after!.level >= _before!.level;

  _BarState _stateOf(LudoWalletProgress p) => _BarState(
    level: p.level,
    fraction: p.fraction,
    caption: _caption(p.xpIntoLevel, p.xpRequired, p.level),
  );

  static String? _caption(int? into, int required, int level) =>
      into == null ? null : '$into / $required XP to level ${level + 1}';

  /// The bar for animation value [t]. A level, a fraction and a caption are
  /// each `null` when they are not truly known; nothing is guessed.
  ///
  /// The bar moves along one axis, `level + fraction`, so a claim that
  /// crossed several levels sweeps through each full bar in turn.
  _BarState _bar(double t) {
    final before = _before;
    final after = _after;
    if (_result?.pending == true ||
        _result?.refused == true ||
        _status != _ClaimStatus.applied ||
        after == null) {
      // Pending or queued: the wallet's last known position, if any.
      if (before == null || !before.known) return const _BarState();
      return _stateOf(before);
    }
    if (!_canFill) return _stateOf(after);
    final b = before!;
    if (t >= 1) return _stateOf(after);
    final start = b.level + b.fraction!;
    final end = after.level + after.fraction!;
    final v = start + (end - start) * Curves.easeInOut.transform(t);
    final level = v.floor().clamp(b.level, after.level);
    final fraction = (v - level).clamp(0.0, 1.0);
    // Only the two levels the server described have a verified span.
    final required = level == b.level
        ? b.xpRequired
        : (level == after.level ? after.xpRequired : null);
    return _BarState(
      level: level,
      fraction: fraction,
      caption: required == null
          ? 'Level $level'
          : _caption((fraction * required).round(), required, level),
    );
  }

  String _lineText(int shown) {
    switch (_status) {
      case _ClaimStatus.failed:
        return 'Could not confirm or save XP';
      case _ClaimStatus.pending:
        return 'Adding +${widget.delta} XP…';
      case _ClaimStatus.queued:
        return '+${widget.delta} XP saved, it will be added when you are '
            'online';
      case _ClaimStatus.applied:
        final result = _result!;
        if (result.refused) return 'Some XP could not be credited';
        if (result.pending) return 'XP updated, more XP saved for later';
        return result.levelsGained > 0
            ? '+$shown XP - Level ${_after?.level ?? result.level}!'
            : '+$shown XP';
    }
  }

  /// XP in this claim beyond this match's own, from the lifetime XP before
  /// and after (valid across level-ups too).
  int get _extraXp {
    final before = _before;
    final after = _after;
    if (_result?.pending == true ||
        _result?.refused == true ||
        _status != _ClaimStatus.applied ||
        before == null ||
        !before.known ||
        after == null) {
      return 0;
    }
    final extra = after.xp - before.xp - widget.delta;
    return extra > 0 ? extra : 0;
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final t = widget.reducedMotion ? 1.0 : _controller.value;
        final applied = _status == _ClaimStatus.applied;
        final countT = Interval(
          0.0,
          0.8,
          curve: Curves.easeOut,
        ).transform(applied ? t : 0);
        final shown = applied ? (widget.delta * countT).round() : widget.delta;
        final text = _lineText(shown);
        final finalText = _lineText(widget.delta);
        final bar = _bar(t);
        final showBar = bar.fraction != null;
        final showBadge = bar.level > 0;
        final big = applied;
        final lineStyle = big
            ? LudoTextStyles.displayMedium.copyWith(
                color: LudoThemeTokens.gold,
                fontSize: 26,
              )
            : LudoTextStyles.bodyStrong.copyWith(color: LudoThemeTokens.gold);
        final bonusOpacity = widget.reducedMotion
            ? 1.0
            : Interval(0.8, 1.0).transform(t);
        return LudoPanel(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'REWARDS',
                      style: LudoTextStyles.caption.copyWith(
                        color: LudoThemeTokens.textOnDark.withValues(
                          alpha: 0.7,
                        ),
                        letterSpacing: 1.4,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  if (widget.creditedTo != null)
                    Flexible(
                      child: Text(
                        widget.creditedTo!,
                        key: const Key('results-xp-credited-to'),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: LudoTextStyles.caption.copyWith(
                          color: LudoThemeTokens.textOnDark.withValues(
                            alpha: 0.7,
                          ),
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 6),
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Expanded(
                    child: Semantics(
                      label: finalText,
                      excludeSemantics: true,
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(
                          text,
                          key: const Key('results-xp-line'),
                          style: lineStyle,
                        ),
                      ),
                    ),
                  ),
                  if (showBadge) ...[
                    const SizedBox(width: 12),
                    _LevelBadge(level: bar.level),
                  ],
                ],
              ),
              if (showBar) ...[
                const SizedBox(height: 10),
                _XpBar(
                  fraction: bar.fraction!,
                  caption: bar.caption,
                  level: bar.level,
                ),
              ],
              if (bar.caption != null) ...[
                const SizedBox(height: 6),
                Text(
                  bar.caption!,
                  key: const Key('results-xp-numbers'),
                  style: LudoTextStyles.caption.copyWith(
                    color: LudoThemeTokens.textOnDark.withValues(alpha: 0.8),
                  ),
                ),
              ],
              if (applied && _extraXp > 0) ...[
                const SizedBox(height: 4),
                Text(
                  'Includes $_extraXp XP from earlier saved matches',
                  key: const Key('results-xp-extra'),
                  style: LudoTextStyles.caption.copyWith(
                    color: LudoThemeTokens.textOnDark.withValues(alpha: 0.8),
                  ),
                ),
              ],
              if (applied && (_bonusCoins > 0 || _bonusDiamonds > 0)) ...[
                const SizedBox(height: 10),
                Opacity(
                  opacity: bonusOpacity,
                  child: _LevelUpBonus(
                    coins: _bonusCoins,
                    diamonds: _bonusDiamonds,
                  ),
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

/// What the bar shows at one moment. Any part that is not truly known is
/// `null` (and `level` is `0`).
class _BarState {
  const _BarState({this.level = 0, this.fraction, this.caption});

  final int level;
  final double? fraction;
  final String? caption;
}

class _LevelBadge extends StatelessWidget {
  const _LevelBadge({required this.level});

  final int level;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Level $level',
      excludeSemantics: true,
      child: Container(
        key: const Key('results-level-badge'),
        width: 48,
        height: 48,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: LudoThemeTokens.textOutline, width: 2),
          gradient: const LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [LudoThemeTokens.gold, LudoThemeTokens.goldDeep],
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.all(6),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'LV',
                  style: LudoTextStyles.caption.copyWith(
                    color: LudoThemeTokens.textOutline,
                    fontSize: 9,
                    height: 1,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                Text(
                  '$level',
                  style: LudoTextStyles.displaySmall.copyWith(
                    color: LudoThemeTokens.textOutline,
                    height: 1,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _XpBar extends StatelessWidget {
  const _XpBar({
    required this.fraction,
    required this.caption,
    required this.level,
  });

  final double fraction;
  final String? caption;
  final int level;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Level $level progress',
      value: caption,
      excludeSemantics: true,
      child: Container(
        key: const Key('results-xp-bar'),
        height: 16,
        decoration: BoxDecoration(
          color: const Color(0xFF071333),
          borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
          border: Border.all(
            color: LudoThemeTokens.gold.withValues(alpha: 0.6),
            width: 1.5,
          ),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
          child: Align(
            alignment: Alignment.centerLeft,
            child: FractionallySizedBox(
              widthFactor: fraction.clamp(0.0, 1.0),
              heightFactor: 1,
              child: const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [LudoThemeTokens.gold, LudoThemeTokens.goldDeep],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _LevelUpBonus extends StatelessWidget {
  const _LevelUpBonus({required this.coins, required this.diamonds});

  final int coins;
  final int diamonds;

  @override
  Widget build(BuildContext context) {
    final parts = <String>[
      if (coins > 0) '+$coins coins',
      if (diamonds > 0) '+$diamonds diamonds',
    ];
    final amount = parts.join('  ');
    return Semantics(
      label: 'Level-up bonus: ${parts.join(', ')}',
      excludeSemantics: true,
      child: Container(
        key: const Key('results-levelup-bonus'),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: const Color(0xFF071333),
          borderRadius: BorderRadius.circular(LudoThemeTokens.radiusSm),
          border: Border.all(
            color: LudoThemeTokens.gold.withValues(alpha: 0.5),
          ),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                'Level-up bonus',
                style: LudoTextStyles.bodyStrong.copyWith(fontSize: 14),
              ),
            ),
            const SizedBox(width: 8),
            Flexible(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  amount,
                  style: LudoTextStyles.bodyStrong.copyWith(
                    fontSize: 14,
                    color: LudoThemeTokens.gold,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
