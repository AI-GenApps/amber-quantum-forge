/// The "Board layout" picker shared by the Settings screen (a full panel
/// with one described tile per layout) and the in-game pause dialog (a
/// compact row of chips), plus the schematic thumbnail each option shows.
library;

import 'package:flutter/material.dart';

import '../state/ludo_board_layout_setting.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_panel.dart';

const _minTapTarget = 48.0;

/// The full-size picker panel used on the Settings screen: a heading plus
/// one [LudoBoardLayout] tile per option (preview, name, description and a
/// selected check).
///
/// Keys: each tile is `Key('board-layout-option-${layout.name}')`.
class LudoBoardLayoutPanel extends StatelessWidget {
  const LudoBoardLayoutPanel({
    super.key,
    required this.setting,
    required this.onChanged,
  });

  /// The shared setting whose value is shown (and highlighted).
  final LudoBoardLayoutSetting setting;

  /// Invoked after [setting] was updated with the tapped layout; the caller
  /// persists and records telemetry. Not invoked for the already-selected
  /// layout.
  final ValueChanged<LudoBoardLayout> onChanged;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<LudoBoardLayout>(
      valueListenable: setting,
      builder: (context, selected, _) {
        return LudoPanel(
          padding: const EdgeInsets.symmetric(
            horizontal: LudoThemeTokens.spaceSm,
            vertical: LudoThemeTokens.spaceSm,
          ),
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
                child: Text('Board layout', style: LudoTextStyles.bodyStrong),
              ),
              for (final layout in LudoBoardLayout.values)
                _LayoutTile(
                  layout: layout,
                  selected: layout == selected,
                  onTap: () => _select(layout),
                ),
            ],
          ),
        );
      },
    );
  }

  void _select(LudoBoardLayout layout) {
    if (setting.value == layout) return;
    setting.value = layout;
    onChanged(layout);
  }
}

class _LayoutTile extends StatelessWidget {
  const _LayoutTile({
    required this.layout,
    required this.selected,
    required this.onTap,
  });

  final LudoBoardLayout layout;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Semantics(
        button: true,
        selected: selected,
        label: '${layout.displayName}. ${layout.description}',
        excludeSemantics: true,
        onTap: onTap,
        child: Material(
          color: selected
              ? LudoThemeTokens.gold.withValues(alpha: 0.14)
              : Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusSm),
            side: BorderSide(
              color: selected
                  ? LudoThemeTokens.gold
                  : LudoThemeTokens.gold.withValues(alpha: 0.25),
              width: selected ? 2 : 1,
            ),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: Key('board-layout-option-${layout.name}'),
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: _minTapTarget),
              child: Padding(
                padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
                child: Row(
                  children: [
                    LudoBoardLayoutPreview(layout: layout, width: 48),
                    const SizedBox(width: LudoThemeTokens.spaceMd),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            layout.displayName,
                            style: LudoTextStyles.bodyStrong,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            layout.description,
                            style: LudoTextStyles.caption,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: LudoThemeTokens.spaceSm),
                    Icon(
                      selected
                          ? Icons.check_circle
                          : Icons.radio_button_unchecked,
                      color: selected
                          ? LudoThemeTokens.gold
                          : LudoThemeTokens.gold.withValues(alpha: 0.35),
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

/// The compact picker used inside the pause dialog: a heading and one chip
/// per layout (mini preview + name) laid out in a row.
///
/// Keys: each chip is `Key('board-layout-compact-${layout.name}')`.
class LudoBoardLayoutCompactPicker extends StatelessWidget {
  const LudoBoardLayoutCompactPicker({
    super.key,
    required this.setting,
    required this.onChanged,
  });

  final LudoBoardLayoutSetting setting;

  /// See [LudoBoardLayoutPanel.onChanged].
  final ValueChanged<LudoBoardLayout> onChanged;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<LudoBoardLayout>(
      valueListenable: setting,
      builder: (context, selected, _) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Board layout',
              style: LudoTextStyles.bodyStrong,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: LudoThemeTokens.spaceSm),
            Row(
              children: [
                for (final layout in LudoBoardLayout.values)
                  Expanded(
                    child: _CompactChip(
                      layout: layout,
                      selected: layout == selected,
                      onTap: () {
                        if (setting.value == layout) return;
                        setting.value = layout;
                        onChanged(layout);
                      },
                    ),
                  ),
              ],
            ),
          ],
        );
      },
    );
  }
}

class _CompactChip extends StatelessWidget {
  const _CompactChip({
    required this.layout,
    required this.selected,
    required this.onTap,
  });

  final LudoBoardLayout layout;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 2),
      child: Semantics(
        button: true,
        selected: selected,
        label: 'Board layout ${layout.displayName}',
        excludeSemantics: true,
        onTap: onTap,
        child: Material(
          color: selected
              ? LudoThemeTokens.gold.withValues(alpha: 0.14)
              : Colors.transparent,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusSm),
            side: BorderSide(
              color: selected
                  ? LudoThemeTokens.gold
                  : LudoThemeTokens.gold.withValues(alpha: 0.25),
              width: selected ? 2 : 1,
            ),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            key: Key('board-layout-compact-${layout.name}'),
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: _minTapTarget),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 2,
                  vertical: LudoThemeTokens.spaceSm,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    LudoBoardLayoutPreview(layout: layout, width: 34),
                    const SizedBox(height: 4),
                    Text(
                      layout.displayName,
                      style: LudoTextStyles.caption.copyWith(
                        fontSize: 10,
                        fontWeight: selected
                            ? FontWeight.w800
                            : FontWeight.w600,
                      ),
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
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

/// A small schematic thumbnail (a phone-shaped 2:3 card) suggesting what
/// [layout] looks like: pods + dock, jewel seats + console, gold slab +
/// curved dock, or a 45-degree diamond.
class LudoBoardLayoutPreview extends StatelessWidget {
  const LudoBoardLayoutPreview({
    super.key,
    required this.layout,
    this.width = 48,
  });

  final LudoBoardLayout layout;

  /// The preview's width; its height is `width * 1.5`.
  final double width;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: SizedBox(
        width: width,
        height: width * 1.5,
        child: CustomPaint(painter: LudoBoardLayoutPreviewPainter(layout)),
      ),
    );
  }
}

/// Paints the schematic for a [LudoBoardLayout] into a 2:3 card.
class LudoBoardLayoutPreviewPainter extends CustomPainter {
  const LudoBoardLayoutPreviewPainter(this.layout);

  final LudoBoardLayout layout;

  static const _seats = [
    LudoThemeTokens.seatRed,
    LudoThemeTokens.seatGreen,
    LudoThemeTokens.seatYellow,
    LudoThemeTokens.seatBlue,
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final card = RRect.fromRectAndRadius(
      Offset.zero & size,
      Radius.circular(w * 0.14),
    );
    canvas.drawRRect(
      card,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFF1B2F6B), Color(0xFF0A1636)],
        ).createShader(Offset.zero & size),
    );
    canvas.save();
    canvas.clipRRect(card);
    switch (layout) {
      case LudoBoardLayout.cornerPods:
        _paintCornerPods(canvas, size);
      case LudoBoardLayout.orbitArena:
        _paintOrbitArena(canvas, size);
      case LudoBoardLayout.vortexTabletop:
        _paintVortexTabletop(canvas, size);
      case LudoBoardLayout.astralDiamond:
        _paintAstralDiamond(canvas, size);
    }
    canvas.restore();
    canvas.drawRRect(
      card,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = LudoThemeTokens.gold.withValues(alpha: 0.55),
    );
    // Silence unused warnings for h in layouts that do not need it.
    assert(h > 0);
  }

  /// A square board of four coloured quadrants centred at [center].
  void _board(Canvas canvas, Offset center, double side) {
    final left = center.dx - side / 2;
    final top = center.dy - side / 2;
    final half = side / 2;
    for (var i = 0; i < 4; i++) {
      final dx = i == 1 || i == 2 ? half : 0.0;
      final dy = i >= 2 ? half : 0.0;
      canvas.drawRect(
        Rect.fromLTWH(left + dx, top + dy, half, half),
        Paint()..color = _seats[i].withValues(alpha: 0.85),
      );
    }
    canvas.drawRect(
      Rect.fromCenter(center: center, width: side * 0.34, height: side * 0.34),
      Paint()..color = const Color(0xFFFFF8E7),
    );
  }

  void _paintCornerPods(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final podR = w * 0.12;
    final board = w * 0.7;
    final center = Offset(w / 2, h * 0.45);
    for (var i = 0; i < 4; i++) {
      final x = i == 1 || i == 2 ? w - podR - w * 0.06 : podR + w * 0.06;
      final y = i >= 2 ? h * 0.82 - podR * 1.6 : podR + h * 0.04;
      canvas.drawCircle(Offset(x, y), podR, Paint()..color = _seats[i]);
    }
    _board(canvas, center, board);
    // One dock under the board.
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.14, h * 0.86, w * 0.72, h * 0.09),
        Radius.circular(w * 0.05),
      ),
      Paint()..color = LudoThemeTokens.gold.withValues(alpha: 0.85),
    );
  }

  void _paintOrbitArena(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..shader = RadialGradient(
          colors: [
            const Color(0xFF3B2A7A).withValues(alpha: 0.7),
            Colors.transparent,
          ],
        ).createShader(Offset.zero & size),
    );
    final center = Offset(w / 2, h * 0.44);
    _board(canvas, center, w * 0.62);
    final r = w * 0.1;
    const jewels = [
      Color(0xFFFF4D6D),
      Color(0xFF2EE6A6),
      Color(0xFFFFD166),
      Color(0xFF4DA8FF),
    ];
    for (var i = 0; i < 4; i++) {
      final x = i == 1 || i == 2 ? w - r * 1.4 : r * 1.4;
      final y = i >= 2 ? h * 0.7 : h * 0.18;
      canvas.drawCircle(Offset(x, y), r, Paint()..color = jewels[i]);
      canvas.drawCircle(
        Offset(x, y),
        r,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = Colors.white.withValues(alpha: 0.7),
      );
    }
    // Bottom dice console with a die.
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.1, h * 0.84, w * 0.8, h * 0.12),
        Radius.circular(w * 0.08),
      ),
      Paint()..color = const Color(0xFF2A1F5E),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: Offset(w / 2, h * 0.9),
          width: w * 0.14,
          height: w * 0.14,
        ),
        Radius.circular(w * 0.03),
      ),
      Paint()..color = const Color(0xFFFFF8E7),
    );
  }

  void _paintVortexTabletop(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final slab = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.07, h * 0.08, w * 0.86, w * 0.86),
      Radius.circular(w * 0.1),
    );
    canvas.drawRRect(slab, Paint()..color = const Color(0xFF3A2E10));
    canvas.drawRRect(
      slab,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = w * 0.05
        ..color = LudoThemeTokens.gold,
    );
    _board(canvas, slab.center, w * 0.62);
    // Curved thumb dock.
    final dock = Path()
      ..moveTo(w * 0.05, h * 0.98)
      ..quadraticBezierTo(w * 0.5, h * 0.66, w * 0.95, h * 0.98)
      ..close();
    canvas.drawPath(dock, Paint()..color = const Color(0xFF241C4D));
    canvas.drawPath(
      dock,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2
        ..color = LudoThemeTokens.gold,
    );
    canvas.drawCircle(
      Offset(w / 2, h * 0.9),
      w * 0.07,
      Paint()..color = LudoThemeTokens.gold,
    );
  }

  void _paintAstralDiamond(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final center = Offset(w / 2, h * 0.48);
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(0.7853981633974483);
    _board(canvas, Offset.zero, w * 0.62);
    canvas.restore();
    // The local player's marker at the bottom apex.
    final apex = Offset(w / 2, center.dy + w * 0.62 / 2 * 1.4142);
    canvas.drawCircle(apex, w * 0.07, Paint()..color = LudoThemeTokens.gold);
    // Faint stars.
    final star = Paint()..color = Colors.white.withValues(alpha: 0.6);
    for (final p in [
      Offset(w * 0.15, h * 0.1),
      Offset(w * 0.85, h * 0.14),
      Offset(w * 0.1, h * 0.88),
      Offset(w * 0.9, h * 0.84),
    ]) {
      canvas.drawCircle(p, 0.8, star);
    }
  }

  @override
  bool shouldRepaint(LudoBoardLayoutPreviewPainter oldDelegate) =>
      oldDelegate.layout != layout;
}
