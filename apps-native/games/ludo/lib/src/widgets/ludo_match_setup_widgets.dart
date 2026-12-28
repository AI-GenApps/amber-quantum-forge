/// The building blocks of the full-screen Match Setup page shared by vs
/// Computer, Pass N Play and Online: rule cards, player-count tiles with a
/// mini-board glyph, the one selected-state chip, and the reward strip.
///
/// One selected-state style everywhere: a gold fill with dark text (cards and
/// tiles add a check mark), against a navy fill with a soft gold outline when
/// not selected. Nothing here animates, so reduced motion needs no special
/// case.
library;

import 'package:flutter/material.dart';
import 'package:ludo_rules/ludo_rules.dart';

import '../state/ludo_offline_xp_queue.dart'
    show ludoMatchLossXp, ludoMatchWinXp;
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_panel.dart';

const _minTapTarget = 48.0;

/// One line of Classic's rules, true to `how_to_play_screen.dart`: a six
/// brings a token out, and all four tokens home wins.
const ludoClassicRuleLine =
    'Roll a six to bring a token out. First to bring all four home wins.';

/// One line of Quick's rules, true to `how_to_play_screen.dart`: two tokens
/// start released, and one token home plus one capture wins at once.
const ludoQuickRuleLine =
    'Two tokens start out. First to get one home and capture an opponent '
    'wins.';

/// The reward line shown above Start, from the same constants the match
/// result pays with.
String ludoMatchRewardLine() =>
    'Win +$ludoMatchWinXp XP, loss +$ludoMatchLossXp XP';

/// A titled section card of the setup page.
class LudoSetupSection extends StatelessWidget {
  const LudoSetupSection({
    super.key,
    required this.title,
    required this.child,
    this.trailing,
  });

  final String title;
  final Widget child;

  /// Shown at the end of the title row, e.g. an "All bots" hint.
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return LudoPanel(
      padding: const EdgeInsets.fromLTRB(
        LudoThemeTokens.spaceMd,
        12,
        LudoThemeTokens.spaceMd,
        LudoThemeTokens.spaceMd,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Expanded(
                child: Semantics(
                  header: true,
                  child: Text(title, style: LudoTextStyles.bodyStrong),
                ),
              ),
              ?trailing,
            ],
          ),
          const SizedBox(height: 10),
          child,
        ],
      ),
    );
  }
}

/// The decoration every selectable card/tile/chip shares.
BoxDecoration _selectableDecoration({
  required bool selected,
  required double radius,
}) {
  return BoxDecoration(
    color: selected
        ? LudoThemeTokens.backgroundMidBlue
        : LudoThemeTokens.backgroundDeepBlue,
    borderRadius: BorderRadius.circular(radius),
    border: Border.all(
      color: selected
          ? LudoThemeTokens.gold
          : LudoThemeTokens.gold.withValues(alpha: 0.35),
      width: selected ? 3 : 2,
    ),
  );
}

/// A small choice chip (Easy / Medium / Hard): gold fill when selected, navy
/// otherwise, always at least 48dp tall.
class LudoSetupChip extends StatelessWidget {
  const LudoSetupChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
    this.semanticLabel,
    this.expanded = false,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  /// Fill the available width (a row of equal chips) instead of hugging the
  /// label.
  final bool expanded;

  /// Replaces [label] for screen readers, e.g. "Green bot: Hard".
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      button: true,
      selected: selected,
      label: semanticLabel ?? label,
      onTap: onTap,
      excludeSemantics: true,
      child: Material(
        color: selected
            ? LudoThemeTokens.gold
            : LudoThemeTokens.backgroundDeepBlue,
        shape: StadiumBorder(
          side: BorderSide(
            color: selected
                ? LudoThemeTokens.goldDeep
                : LudoThemeTokens.gold.withValues(alpha: 0.4),
            width: 2,
          ),
        ),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minWidth: _minTapTarget,
              minHeight: _minTapTarget,
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Center(
                widthFactor: expanded ? null : 1,
                child: Text(
                  label,
                  textAlign: TextAlign.center,
                  style: LudoTextStyles.caption.copyWith(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: selected
                        ? LudoThemeTokens.textOutline
                        : LudoThemeTokens.textOnDark,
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

/// The Classic / Quick pair: one card each with a one-line rule.
class LudoRulesetCards extends StatelessWidget {
  const LudoRulesetCards({
    super.key,
    required this.selected,
    required this.onChanged,
    this.keyPrefix = 'setup',
  });

  final LudoRuleset selected;
  final ValueChanged<LudoRuleset> onChanged;
  final String keyPrefix;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: _RulesetCard(
              key: Key('$keyPrefix-ruleset-classic'),
              title: 'Classic',
              rule: ludoClassicRuleLine,
              selected: selected.id == LudoRuleset.classic.id,
              onTap: () => onChanged(LudoRuleset.classic),
            ),
          ),
          const SizedBox(width: LudoThemeTokens.spaceSm),
          Expanded(
            child: _RulesetCard(
              key: Key('$keyPrefix-ruleset-quick'),
              title: 'Quick',
              rule: ludoQuickRuleLine,
              selected: selected.id == LudoRuleset.quick.id,
              onTap: () => onChanged(LudoRuleset.quick),
            ),
          ),
        ],
      ),
    );
  }
}

class _RulesetCard extends StatelessWidget {
  const _RulesetCard({
    super.key,
    required this.title,
    required this.rule,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final String rule;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      button: true,
      selected: selected,
      label: '$title rules. $rule',
      onTap: onTap,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minTapTarget),
        child: Material(
          color: Colors.transparent,
          child: Ink(
            decoration: _selectableDecoration(
              selected: selected,
              radius: LudoThemeTokens.radiusMd,
            ),
            child: InkWell(
              borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            title,
                            style: LudoTextStyles.displaySmall,
                          ),
                        ),
                        if (selected)
                          const Icon(
                            Icons.check_circle,
                            size: 22,
                            color: LudoThemeTokens.gold,
                          ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(rule, style: LudoTextStyles.caption),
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

/// What a player-count tile says under its number.
typedef LudoPlayerCountCaption = String Function(int playerCount);

/// The 2 / 4 player tiles, each with a mini board showing which corners are
/// in play and a caption.
class LudoPlayerCountTiles extends StatelessWidget {
  const LudoPlayerCountTiles({
    super.key,
    required this.selected,
    required this.onChanged,
    required this.caption,
    this.keyPrefix = 'setup',
  });

  final int selected;
  final ValueChanged<int> onChanged;
  final LudoPlayerCountCaption caption;
  final String keyPrefix;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final count in const [2, 4]) ...[
            if (count != 2) const SizedBox(width: LudoThemeTokens.spaceSm),
            Expanded(
              child: _PlayerCountTile(
                key: Key('$keyPrefix-players-$count'),
                count: count,
                caption: caption(count),
                selected: selected == count,
                onTap: () => onChanged(count),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _PlayerCountTile extends StatelessWidget {
  const _PlayerCountTile({
    super.key,
    required this.count,
    required this.caption,
    required this.selected,
    required this.onTap,
  });

  final int count;
  final String caption;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      button: true,
      selected: selected,
      label: '$count players. $caption',
      onTap: onTap,
      excludeSemantics: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minTapTarget),
        child: Material(
          color: Colors.transparent,
          child: Ink(
            decoration: _selectableDecoration(
              selected: selected,
              radius: LudoThemeTokens.radiusMd,
            ),
            child: InkWell(
              borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 10,
                ),
                child: Row(
                  children: [
                    LudoMiniBoardGlyph(playerCount: count, size: 40),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Row(
                            children: [
                              Text(
                                '$count',
                                style: LudoTextStyles.displaySmall,
                              ),
                              if (selected) ...[
                                const SizedBox(width: 6),
                                const Icon(
                                  Icons.check_circle,
                                  size: 18,
                                  color: LudoThemeTokens.gold,
                                ),
                              ],
                            ],
                          ),
                          Text(caption, style: LudoTextStyles.caption),
                        ],
                      ),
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

/// The colour of [color]'s home corner in the glyph.
Color ludoSeatColorValue(LudoColor color) => switch (color) {
  LudoColor.red => LudoThemeTokens.seatRed,
  LudoColor.green => LudoThemeTokens.seatGreen,
  LudoColor.yellow => LudoThemeTokens.seatYellow,
  LudoColor.blue => LudoThemeTokens.seatBlue,
};

/// A tiny board: four home corners around a cross, with only the corners
/// that seat a player coloured in (a 2-player table uses two opposite
/// corners, exactly as the match deals them).
class LudoMiniBoardGlyph extends StatelessWidget {
  const LudoMiniBoardGlyph({
    super.key,
    required this.playerCount,
    this.size = 40,
  });

  final int playerCount;
  final double size;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: SizedBox(
        width: size,
        height: size,
        child: CustomPaint(painter: _MiniBoardPainter(playerCount)),
      ),
    );
  }
}

class _MiniBoardPainter extends CustomPainter {
  const _MiniBoardPainter(this.playerCount);

  final int playerCount;

  @override
  void paint(Canvas canvas, Size size) {
    final board = RRect.fromRectAndRadius(
      Offset.zero & size,
      Radius.circular(size.width * 0.16),
    );
    canvas.drawRRect(
      board,
      Paint()..color = LudoThemeTokens.textOnDark.withValues(alpha: 0.9),
    );
    final seated = ludoSeatColors(playerCount).toSet();
    // Board corners: red bottom-left, green top-left, yellow top-right, blue
    // bottom-right, the standard Ludo arrangement.
    final half = size.width / 2;
    final inset = size.width * 0.06;
    final corners = <LudoColor, Rect>{
      LudoColor.green: Rect.fromLTWH(inset, inset, half - inset, half - inset),
      LudoColor.yellow: Rect.fromLTWH(half, inset, half - inset, half - inset),
      LudoColor.red: Rect.fromLTWH(inset, half, half - inset, half - inset),
      LudoColor.blue: Rect.fromLTWH(half, half, half - inset, half - inset),
    };
    for (final entry in corners.entries) {
      final isSeated = seated.contains(entry.key);
      canvas.drawRRect(
        RRect.fromRectAndRadius(entry.value, Radius.circular(size.width * 0.1)),
        Paint()
          ..color = isSeated
              ? ludoSeatColorValue(entry.key)
              : LudoThemeTokens.backgroundMidBlue.withValues(alpha: 0.28),
      );
    }
    canvas.drawRRect(
      board,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..color = LudoThemeTokens.goldDeep,
    );
  }

  @override
  bool shouldRepaint(covariant _MiniBoardPainter oldDelegate) =>
      oldDelegate.playerCount != playerCount;
}

/// "Win +100 XP, loss +40 XP": what a match pays, from the same constants the
/// result screen claims with. Only shown where the client really submits XP.
class LudoRewardStrip extends StatelessWidget {
  const LudoRewardStrip({super.key});

  @override
  Widget build(BuildContext context) {
    final line = ludoMatchRewardLine();
    return Semantics(
      container: true,
      label: 'Rewards: $line',
      excludeSemantics: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: LudoThemeTokens.gold.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
          border: Border.all(
            color: LudoThemeTokens.gold.withValues(alpha: 0.6),
            width: 2,
          ),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            children: [
              const Icon(
                Icons.emoji_events,
                size: 20,
                color: LudoThemeTokens.gold,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  line,
                  style: LudoTextStyles.bodyStrong.copyWith(fontSize: 14),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
