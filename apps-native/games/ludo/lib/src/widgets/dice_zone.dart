/// The dice zone: a tap-to-roll control, disabled whenever it isn't the
/// local player's turn or roll phase. This widget never calls
/// `ludo_rules` itself — [onRoll] is supplied by the caller
/// (`GameBoardScreen`), which owns the match state and decides when a
/// roll is legal.
///
/// Task 09 placed this in a shared bottom zone below the board; task 12d
/// moved it into the active seat's corner card (using [DiceZone.compact]);
/// the board layouts now render it once, as the big gold roll pad
/// ([DiceZone.padSize]) in the layout's dock. The die art is the same glossy
/// 3D die [LudoDicePainter] draws on the board's animated die (task 05), so
/// the die never floats on the board itself.
library;

import 'package:flutter/material.dart';

import '../automation/ludo_automation.dart';
import '../game/ludo_dice_component.dart' show LudoDicePainter;
import '../theme/ludo_theme_tokens.dart';

/// A tap-to-roll button showing the last-rolled value (if any) and an
/// explicit enabled/disabled visual + semantic state.
class DiceZone extends StatelessWidget {
  const DiceZone({
    super.key,
    required this.enabled,
    required this.onRoll,
    this.lastRoll,
    this.compact = false,
    this.padSize,
  });

  /// Whether tapping should roll the dice: `true` only when it is the
  /// local player's turn and the match is awaiting a roll.
  final bool enabled;

  /// Invoked on tap when [enabled] is `true`. Never invoked otherwise —
  /// the button has no tap handler at all while disabled, mirroring the
  /// home lobby's "no silent no-op tap" convention.
  final VoidCallback onRoll;

  /// The most recently rolled face, for display; `null` before any roll.
  final int? lastRoll;

  /// When `true`, renders as a small square icon-only control sized to
  /// fit a small dice slot, still meeting the 48dp
  /// minimum tap target, instead of the original full-width labeled row.
  final bool compact;

  /// When non-null, renders the big round gold roll pad of the board
  /// layouts' dock, [padSize] dp across, instead of the compact/row form.
  final double? padSize;

  @override
  Widget build(BuildContext context) {
    final padSize = this.padSize;
    if (padSize != null) return _buildPad(padSize);
    final label = lastRoll == null ? 'Tap to roll' : 'Rolled $lastRoll';
    final dieSize = compact ? 32.0 : 44.0;
    final die = _GlossyDie(face: lastRoll ?? 1, size: dieSize);

    return Semantics(
      // Automation marker (non-release builds only; see
      // `ludo_automation.dart`): its own node, so a corner card's merged
      // label never swallows the identifier.
      container: ludoAutomationEnabled,
      identifier: ludoAutomationIdentifier(ludoRollDiceId),
      button: enabled,
      enabled: enabled,
      label: enabled ? 'Roll dice' : 'Roll dice, not your turn',
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minWidth: 48, minHeight: 48),
        child: Opacity(
          opacity: enabled ? 1.0 : 0.4,
          child: Material(
            type: MaterialType.transparency,
            child: InkWell(
              // Disabled dice zones get no tap handler at all (not merely
              // dimmed) so no roll can ever be triggered out of turn.
              onTap: enabled ? onRoll : null,
              borderRadius: BorderRadius.circular(compact ? 12 : 16),
              child: compact
                  ? Padding(
                      padding: const EdgeInsets.all(4),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          die,
                          if (lastRoll != null)
                            Text(
                              '$lastRoll',
                              style: Theme.of(context).textTheme.labelSmall
                                  ?.copyWith(
                                    color: LudoThemeTokens.textOnDark,
                                    fontWeight: FontWeight.w800,
                                  ),
                            ),
                        ],
                      ),
                    )
                  : Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 8,
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          die,
                          const SizedBox(width: 12),
                          Text(
                            label,
                            style: Theme.of(context).textTheme.titleMedium
                                ?.copyWith(color: LudoThemeTokens.textOnDark),
                          ),
                        ],
                      ),
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The dock roll pad: a gold disc with a halo and the die (the last roll,
/// or a blank face before any roll) centered on it.
extension on DiceZone {
  Widget _buildPad(double size) {
    final die = _GlossyDie(
      face: lastRoll ?? 1,
      size: size * 0.52,
      framed: false,
    );
    return Semantics(
      container: ludoAutomationEnabled,
      identifier: ludoAutomationIdentifier(ludoRollDiceId),
      button: enabled,
      enabled: enabled,
      label: enabled ? 'Roll dice' : 'Roll dice, not your turn',
      excludeSemantics: true,
      child: Opacity(
        opacity: enabled ? 1.0 : 0.55,
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            key: const Key('dice-roll-pad'),
            // No tap handler at all while disabled, as in the other forms.
            onTap: enabled ? onRoll : null,
            customBorder: const CircleBorder(),
            child: Container(
              width: size,
              height: size,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: const RadialGradient(
                  center: Alignment(0, -0.2),
                  colors: [
                    Color(0xFFFFE27A),
                    LudoThemeTokens.gold,
                    Color(0xFFC77800),
                  ],
                  stops: [0, 0.6, 1],
                ),
                boxShadow: [
                  BoxShadow(
                    color: LudoThemeTokens.gold.withValues(alpha: 0.2),
                    spreadRadius: size * 0.06,
                  ),
                  BoxShadow(
                    color: LudoThemeTokens.gold.withValues(alpha: 0.08),
                    spreadRadius: size * 0.12,
                  ),
                  const BoxShadow(
                    color: Color(0x99000000),
                    blurRadius: 18,
                    offset: Offset(0, 8),
                  ),
                ],
              ),
              child: die,
            ),
          ),
        ),
      ),
    );
  }
}

/// The same glossy 3D die art the board's animated die (task 05) paints,
/// shown statically at [face] inside a gold-framed box — the HUD's single
/// visible die, never floating on the board itself.
class _GlossyDie extends StatelessWidget {
  const _GlossyDie({
    required this.face,
    required this.size,
    this.framed = true,
  });

  final int face;
  final double size;

  /// Whether to draw the gold bezel around the die.
  final bool framed;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(size * 0.22),
        border: framed
            ? Border.all(color: LudoThemeTokens.gold, width: size * 0.09)
            : null,
      ),
      child: CustomPaint(painter: _DieFacePainter(face)),
    );
  }
}

class _DieFacePainter extends CustomPainter {
  const _DieFacePainter(this.face);

  final int face;

  @override
  void paint(Canvas canvas, Size size) {
    LudoDicePainter.paintFace(canvas, Offset.zero & size, face);
  }

  @override
  bool shouldRepaint(covariant _DieFacePainter oldDelegate) =>
      oldDelegate.face != face;
}
