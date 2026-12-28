/// The lobby's primary action: a gold "Play now" card that starts the last
/// local setup in one tap (with a "Change" chip beside it that opens that
/// mode's setup page), or "Continue match" when there is a match to get back
/// into.
library;

import 'package:flutter/material.dart';

import '../state/ludo_last_setup_store.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_3d_button.dart';

const _minTapTarget = 48.0;

/// What "Play now" will start, in words: "vs Computer - Quick - 2 players -
/// Hard bot". Names the mode, the ruleset, the player count and, vs Computer,
/// the bots' level ("Mixed bots" when they differ), so the caption is
/// everything the setup page would have shown.
String ludoPlayNowCaption(LudoSetupMode mode, LudoModeSetup setup) {
  final ruleset = switch (setup.ruleset.id) {
    'quick' => 'Quick',
    _ => 'Classic',
  };
  final parts = [
    mode == LudoSetupMode.computer ? 'vs Computer' : 'Pass N Play',
    ruleset,
    '${setup.playerCount} players',
  ];
  if (mode == LudoSetupMode.computer) {
    final levels = {
      for (var seat = 1; seat < setup.playerCount; seat++)
        setup.botDifficultyAt(seat),
    };
    final bots = setup.playerCount == 2 ? 'bot' : 'bots';
    parts.add(
      levels.length == 1
          ? '${levels.first[0].toUpperCase()}${levels.first.substring(1)} $bots'
          : 'Mixed bots',
    );
  }
  return parts.join(' - ');
}

/// The hero card. [caption] is `null` until what it will start is known (the
/// remembered setup is still loading), and the card then shows only its title.
class LudoPlayNowHero extends StatelessWidget {
  const LudoPlayNowHero({
    super.key,
    required this.title,
    required this.caption,
    required this.onPressed,
    this.onChange,
    this.busy = false,
    this.icon = Icons.play_arrow_rounded,
    this.buttonKey = const Key('lobby-play-now-button'),
    this.changeKey = const Key('lobby-play-now-change'),
    this.semanticLabel,
  });

  /// "Play now" or "Continue match".
  final String title;

  /// What will start, or `null` while it is not known yet.
  final String? caption;

  /// Taps the card; `null` disables it.
  final VoidCallback? onPressed;

  /// Opens the setup page for the mode the card would start. `null` hides the
  /// chip (a match to continue has nothing to change).
  final VoidCallback? onChange;

  /// A start is in flight: the card shows a spinner and ignores taps.
  final bool busy;

  final IconData icon;
  final Key buttonKey;
  final Key changeKey;

  /// Replaces "[title]: [caption]" for screen readers.
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final caption = this.caption;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 72),
              child: Ludo3dButton(
                key: buttonKey,
                semanticLabel:
                    semanticLabel ??
                    (caption == null ? title : '$title: $caption'),
                onPressed: busy ? null : onPressed,
                padding: const EdgeInsets.symmetric(
                  horizontal: LudoThemeTokens.spaceMd,
                  vertical: 10,
                ),
                child: Row(
                  children: [
                    busy
                        ? const SizedBox(
                            width: 32,
                            height: 32,
                            child: CircularProgressIndicator(
                              strokeWidth: 3,
                              color: LudoThemeTokens.textOutline,
                            ),
                          )
                        : Icon(
                            icon,
                            size: 40,
                            color: LudoThemeTokens.textOutline,
                          ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            title,
                            style: LudoTextStyles.displaySmall.copyWith(
                              fontSize: 24,
                              color: LudoThemeTokens.textOutline,
                            ),
                          ),
                          if (caption != null)
                            Text(
                              caption,
                              style: LudoTextStyles.caption.copyWith(
                                fontWeight: FontWeight.w800,
                                color: LudoThemeTokens.textOutline,
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (onChange != null) ...[
            const SizedBox(width: LudoThemeTokens.spaceSm),
            _ChangeChip(key: changeKey, onTap: onChange!),
          ],
        ],
      ),
    );
  }
}

class _ChangeChip extends StatelessWidget {
  const _ChangeChip({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      button: true,
      label: 'Change match setup',
      onTap: onTap,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(
          minWidth: _minTapTarget,
          minHeight: _minTapTarget,
        ),
        child: Material(
          color: LudoThemeTokens.backgroundDeepBlue.withValues(alpha: 0.92),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
            side: BorderSide(
              color: LudoThemeTokens.gold.withValues(alpha: 0.7),
              width: 2,
            ),
          ),
          child: InkWell(
            customBorder: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
            ),
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.tune, size: 22, color: LudoThemeTokens.gold),
                  const SizedBox(height: 2),
                  Text(
                    'Change',
                    style: LudoTextStyles.caption.copyWith(
                      fontWeight: FontWeight.w800,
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
}
