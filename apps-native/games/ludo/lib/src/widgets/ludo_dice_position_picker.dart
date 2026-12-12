/// The "Dice position" picker shared by the Settings screen (a panel with
/// one described tile per choice) and the in-game pause dialog (a compact
/// row of chips).
library;

import 'package:flutter/material.dart';

import '../state/ludo_dice_position_setting.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_panel.dart';

const _minTapTarget = 48.0;

IconData _iconOf(LudoDicePosition position) => switch (position) {
  LudoDicePosition.centre => Icons.filter_center_focus,
  LudoDicePosition.byPlayer => Icons.person_pin_circle_outlined,
};

void _select(
  LudoDicePositionSetting setting,
  LudoDicePosition position,
  ValueChanged<LudoDicePosition> onChanged,
) {
  if (setting.value == position) return;
  setting.value = position;
  onChanged(position);
}

/// The full-size panel used on the Settings screen.
///
/// Keys: each tile is `Key('dice-position-option-${position.name}')`.
class LudoDicePositionPanel extends StatelessWidget {
  const LudoDicePositionPanel({
    super.key,
    required this.setting,
    required this.onChanged,
  });

  /// The shared setting whose value is shown (and highlighted).
  final LudoDicePositionSetting setting;

  /// Invoked after [setting] was updated; the caller persists and records
  /// telemetry. Not invoked for the already-selected choice.
  final ValueChanged<LudoDicePosition> onChanged;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<LudoDicePosition>(
      valueListenable: setting,
      builder: (context, selected, _) {
        return LudoPanel(
          padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  LudoThemeTokens.spaceSm,
                  LudoThemeTokens.spaceXs,
                  LudoThemeTokens.spaceSm,
                  LudoThemeTokens.spaceSm,
                ),
                child: Text('Dice position', style: LudoTextStyles.bodyStrong),
              ),
              for (final position in LudoDicePosition.values)
                _Option(
                  tapKey: Key('dice-position-option-${position.name}'),
                  position: position,
                  selected: position == selected,
                  semanticLabel:
                      '${position.displayName}. ${position.description}',
                  onTap: () => _select(setting, position, onChanged),
                  child: Row(
                    children: [
                      Icon(_iconOf(position), color: LudoThemeTokens.gold),
                      const SizedBox(width: LudoThemeTokens.spaceMd),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              position.displayName,
                              style: LudoTextStyles.bodyStrong,
                            ),
                            const SizedBox(height: 2),
                            Text(
                              position.description,
                              style: LudoTextStyles.caption,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: LudoThemeTokens.spaceSm),
                      Icon(
                        position == selected
                            ? Icons.check_circle
                            : Icons.radio_button_unchecked,
                        color: LudoThemeTokens.gold.withValues(
                          alpha: position == selected ? 1 : 0.35,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

/// The compact picker inside the pause dialog: one row, so the dialog's
/// other actions stay in view.
///
/// Keys: each chip is `Key('dice-position-compact-${position.name}')`.
class LudoDicePositionCompactPicker extends StatelessWidget {
  const LudoDicePositionCompactPicker({
    super.key,
    required this.setting,
    required this.onChanged,
  });

  final LudoDicePositionSetting setting;

  /// See [LudoDicePositionPanel.onChanged].
  final ValueChanged<LudoDicePosition> onChanged;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<LudoDicePosition>(
      valueListenable: setting,
      builder: (context, selected, _) {
        return Row(
          children: [
            Expanded(
              child: Text('Dice position', style: LudoTextStyles.bodyStrong),
            ),
            for (final position in LudoDicePosition.values)
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(left: 4),
                  child: _Option(
                    tapKey: Key('dice-position-compact-${position.name}'),
                    position: position,
                    selected: position == selected,
                    semanticLabel: 'Dice position ${position.displayName}',
                    onTap: () => _select(setting, position, onChanged),
                    margin: EdgeInsets.zero,
                    padding: const EdgeInsets.symmetric(horizontal: 2),
                    child: Center(
                      heightFactor: 1,
                      child: Text(
                        position.displayName,
                        textAlign: TextAlign.center,
                        style: LudoTextStyles.caption.copyWith(
                          fontWeight: position == selected
                              ? FontWeight.w800
                              : FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

/// One selectable, gold-outlined choice with a 48dp tap target.
class _Option extends StatelessWidget {
  const _Option({
    required this.tapKey,
    required this.position,
    required this.selected,
    required this.semanticLabel,
    required this.onTap,
    required this.child,
    this.margin = const EdgeInsets.symmetric(vertical: 3),
    this.padding = const EdgeInsets.all(LudoThemeTokens.spaceSm),
  });

  final Key tapKey;
  final LudoDicePosition position;
  final bool selected;
  final String semanticLabel;
  final VoidCallback onTap;
  final Widget child;
  final EdgeInsets margin;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: margin,
      child: Semantics(
        button: true,
        selected: selected,
        label: semanticLabel,
        excludeSemantics: true,
        onTap: onTap,
        child: Material(
          color: selected
              ? LudoThemeTokens.gold.withValues(alpha: 0.14)
              : Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusSm),
            side: BorderSide(
              color: LudoThemeTokens.gold.withValues(
                alpha: selected ? 1 : 0.25,
              ),
              width: selected ? 2 : 1,
            ),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: tapKey,
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: _minTapTarget),
              child: Padding(padding: padding, child: child),
            ),
          ),
        ),
      ),
    );
  }
}
