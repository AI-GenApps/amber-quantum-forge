/// One color's yard: the 6x6 corner region holding that color's waiting
/// tokens, drawn as a seat-colored quadrant with an inner panel and four
/// token pockets. Split out of `ludo_board_component.dart` (which re-exports
/// it) so the yard styles ([LudoYardStyle]) can grow without bloating the
/// board file.
library;

import 'dart:math' as math;

import 'package:flame/components.dart';
import 'package:flutter/material.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import 'ludo_board_geometry.dart';
import 'ludo_board_skin.dart';

/// The fraction of a yard's side a single yard-slot circle spans in
/// diameter (task 12d2: ~1.1 board cells, up from the previous ~0.68-cell
/// diameter) — exposed so a geometry test can assert on the exact radius
/// without duplicating the constant. A skin can override it per yard with
/// [LudoYardStyle.slotDiameterFraction].
const ludoYardSlotDiameterFraction = 1.1;

/// The pixel radius of one yard-slot circle, given the board's per-cell
/// pixel size (a yard's side is always 6 cells).
double ludoYardSlotCircleRadius(double cellSize) =>
    cellSize * ludoYardSlotDiameterFraction / 2;

/// [color] with its alpha multiplied by [factor].
Color _scaleAlpha(Color color, double factor) =>
    color.withValues(alpha: color.a * factor);

/// [from] pulled toward [seatColor] by [mix], keeping [from]'s alpha (so a
/// translucent outline stays translucent but takes on the seat's hue).
Color _mixKeepingAlpha(Color from, Color seatColor, double mix) {
  if (mix == 0) return from;
  return Color.lerp(from, seatColor.withValues(alpha: from.a), mix)!;
}

/// The inner-panel fill of a yard for a seat whose (possibly dimmed) base
/// color is [seatBase]: [LudoYardStyle.panelColor] pulled toward the seat by
/// [LudoYardStyle.panelSeatMix], so a dark panel still reads as that seat's
/// color rather than a fixed near-black.
Color ludoYardPanelColor(LudoYardStyle style, Color seatBase) =>
    style.panelSeatMix == 0
    ? style.panelColor
    : Color.lerp(style.panelColor, seatBase, style.panelSeatMix)!;

/// The ring / dash color of a non-[LudoYardPocket.solid] pocket for a seat
/// whose base color is [seatBase].
Color ludoYardPocketRingColor(LudoYardStyle style, Color seatBase) =>
    style.slotRimSeatMix == 0
    ? style.slotRim
    : _mixKeepingAlpha(style.slotRim, seatBase, style.slotRimSeatMix);

/// The fill of a non-[LudoYardPocket.solid] pocket (`null` for none) for a
/// seat whose base color is [seatBase].
Color? ludoYardPocketFillColor(LudoYardStyle style, Color seatBase) {
  final slotColor = style.slotColor;
  if (slotColor == null) return null;
  return style.slotSeatMix == 0
      ? slotColor
      : _mixKeepingAlpha(slotColor, seatBase, style.slotSeatMix);
}

/// One color's yard region (a 6x6 corner holding that color's tokens
/// before they enter play), drawn as a single component per task 04's
/// acceptance criteria ("4 yards").
///
/// Task 12d2: a flush, solid-saturated 6x6 fill (square corners, no
/// rounding, no drop shadow/glow around the yard itself) with a white
/// ~4x4-cell inner square (one cell of inset per side) holding four
/// enlarged token-slot circles, matching the reference's crisp corner
/// quadrants rather than the previous rounded/blurred panel. Other skins
/// restyle the fill, panel and pockets through `LudoYardStyle`; a [dimmed]
/// yard (an empty seat) is washed out and its pockets drawn faint.
class LudoYardComponent extends PositionComponent {
  LudoYardComponent({
    required this.color,
    this.skin = LudoBoardSkin.classic,
    this.dimmed = false,
  }) : super(anchor: Anchor.topLeft);

  final LudoColor color;

  /// The skin the yard is drawn with.
  final LudoBoardSkin skin;

  /// Whether this is an empty seat's yard: drawn desaturated, with faint
  /// token pockets.
  bool dimmed;

  @override
  void render(Canvas canvas) {
    final rect = Rect.fromLTWH(0, 0, size.x, size.y);
    final style = skin.yard;
    final seat = skin.seat(color);
    final wash = dimmed ? style.dimmedMix : 0.0;
    Color dim(Color value) =>
        dimmed ? Color.lerp(value, style.dimmedColor, wash)! : value;
    final base = dim(seat.base);

    _paintFill(canvas, rect, style, seat, dim, base);

    // Inner yard panel: a ~4x4-cell square (one cell inset on every side of
    // the 6x6 yard) holding the waiting-token pockets.
    final inset = style.panelInsetFraction == null
        ? size.x / 6
        : size.x * style.panelInsetFraction!;
    final innerRRect = RRect.fromRectAndRadius(
      rect.deflate(inset),
      Radius.circular(size.x * style.panelRadiusFraction),
    );
    canvas.drawRRect(
      innerRRect,
      Paint()..color = ludoYardPanelColor(style, base),
    );
    final panelBorder = style.panelBorder;
    if (panelBorder != null) {
      canvas.drawRRect(
        innerRRect,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = size.x * style.panelBorderFraction
          ..color = _mixKeepingAlpha(
            panelBorder,
            dim(seat.lightShade()),
            style.panelBorderSeatMix,
          ),
      );
    }

    _paintPockets(canvas, style, seat, dim, base);
  }

  void _paintFill(
    Canvas canvas,
    Rect rect,
    LudoYardStyle style,
    LudoSeatStyle seat,
    Color Function(Color) dim,
    Color base,
  ) {
    // Flush, solid-saturated quadrant fill (classic: square corners).
    final yardPaint = Paint();
    if (style.gradient) {
      yardPaint.shader = LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [dim(seat.lightShade()), dim(seat.darkShade())],
      ).createShader(rect);
    } else {
      yardPaint.color = base;
    }
    final cornerRadius = size.x * style.cornerRadiusFraction;
    if (cornerRadius <= 0) {
      canvas.drawRect(rect, yardPaint);
      return;
    }
    final rounded = RRect.fromRectAndRadius(
      rect,
      Radius.circular(cornerRadius),
    );
    canvas.drawRRect(rounded, yardPaint);
    final border = style.border;
    if (border != null) {
      final stroke = _mixKeepingAlpha(
        border,
        dim(seat.lightShade()),
        style.borderSeatMix,
      );
      canvas.drawRRect(
        rounded.deflate(size.x * style.borderFraction / 2),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = size.x * style.borderFraction
          ..color = dimmed ? stroke.withValues(alpha: 0.4) : stroke,
      );
    }
  }

  /// The pocket centers in this yard's local coordinates.
  List<Offset> pocketCenters() {
    final cellSize = size.x / 6;
    final corner = ludoYardCorner[color]!;
    final spread = skin.yard.slotSpread;
    final middle = Offset(size.x / 2, size.y / 2);
    return [
      for (var slot = 0; slot < 4; slot++)
        () {
          final (row, col) = ludoYardSlotGrid(color, slot);
          final local = Offset(
            (col - corner.$2 + 0.5) * cellSize,
            (row - corner.$1 + 0.5) * cellSize,
          );
          return spread == 1 ? local : middle + (local - middle) * spread;
        }(),
    ];
  }

  void _paintPockets(
    Canvas canvas,
    LudoYardStyle style,
    LudoSeatStyle seat,
    Color Function(Color) dim,
    Color base,
  ) {
    if (style.pocket == LudoYardPocket.none) return;
    final cellSize = size.x / 6;
    final slotRadius =
        style.slotDiameterFraction == ludoYardSlotDiameterFraction
        ? ludoYardSlotCircleRadius(cellSize)
        : cellSize * style.slotDiameterFraction / 2;
    final centers = pocketCenters();

    if (style.pocket == LudoYardPocket.solid) {
      final slotColor = style.slotColor;
      var slotFill = slotColor == null
          ? base
          : Color.lerp(slotColor, base, style.slotSeatMix)!;
      var slotRim = style.slotRimSeatMix == 0
          ? style.slotRim
          : Color.lerp(
              style.slotRim,
              dim(seat.lightShade()),
              style.slotRimSeatMix,
            )!;
      if (dimmed) {
        slotFill = slotFill.withValues(alpha: 0.35);
        slotRim = slotRim.withValues(alpha: 0.5);
      }
      for (final center in centers) {
        canvas.drawCircle(center, slotRadius, Paint()..color = slotFill);
        canvas.drawCircle(
          center,
          slotRadius,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = slotRadius * style.slotRimFraction
            ..color = slotRim,
        );
      }
      return;
    }

    var fill = ludoYardPocketFillColor(style, base);
    var ring = ludoYardPocketRingColor(style, base);
    if (dimmed) {
      fill = fill == null ? null : _scaleAlpha(fill, 0.5);
      ring = _scaleAlpha(ring, 0.5);
    }
    final strokeWidth = slotRadius * style.slotRimFraction;
    for (final center in centers) {
      if (fill != null) {
        canvas.drawCircle(center, slotRadius, Paint()..color = fill);
      }
      final ringPaint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..color = ring;
      // Stroke inside the pocket's nominal radius so the outer edge stays
      // where the (filled) pockets put theirs.
      final ringRadius = slotRadius - strokeWidth / 2;
      switch (style.pocket) {
        case LudoYardPocket.ring || LudoYardPocket.soft:
          canvas.drawCircle(center, ringRadius, ringPaint);
        case LudoYardPocket.dashedRing:
          _drawDashedCircle(
            canvas,
            center,
            ringRadius,
            ringPaint,
            style.dashCount,
          );
        case LudoYardPocket.solid || LudoYardPocket.none:
          break;
      }
    }
  }

  static void _drawDashedCircle(
    Canvas canvas,
    Offset center,
    double radius,
    Paint paint,
    int dashes,
  ) {
    if (dashes <= 0) {
      canvas.drawCircle(center, radius, paint);
      return;
    }
    final rect = Rect.fromCircle(center: center, radius: radius);
    final step = 2 * math.pi / dashes;
    for (var i = 0; i < dashes; i++) {
      canvas.drawArc(rect, i * step, step * 0.58, false, paint);
    }
  }
}
