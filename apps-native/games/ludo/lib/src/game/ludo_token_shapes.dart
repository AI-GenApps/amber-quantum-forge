/// The token silhouettes added for the per-layout skins: the flat coin
/// ([LudoTokenShape.ringDisc]), the jewel disc ([LudoTokenShape.jewel]), the
/// crystal bell pawn ([LudoTokenShape.bellPawn]) and the glossy orb
/// ([LudoTokenShape.orb]). `LudoTokenPainter.paint` dispatches here; like
/// the rest of the token art, everything is drawn with `Canvas`/`Paint`
/// calls only.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'ludo_skin_styles.dart';

/// The colors a shape painter needs, already resolved by the caller from
/// the seat's shades and the [LudoTokenStyle].
class LudoTokenColors {
  const LudoTokenColors({
    required this.base,
    required this.light,
    required this.dark,
    required this.outline,
  });

  final Color base;
  final Color light;
  final Color dark;
  final Color outline;
}

/// Painters for the non-pin silhouettes. See each method's doc for the
/// geometry; all of them draw inside [rect] (the token component's box).
abstract final class LudoTokenShapes {
  /// The square a round token is drawn in: centered in [rect], [fraction]
  /// of its width.
  static Rect roundBody(Rect rect, double fraction) => Rect.fromCenter(
    center: rect.center,
    width: rect.width * fraction,
    height: rect.width * fraction,
  );

  static Color _lighten(Color color, double amount) {
    final hsl = HSLColor.fromColor(color);
    return hsl
        .withLightness((hsl.lightness + amount).clamp(0.0, 1.0))
        .toColor();
  }

  static Paint _blurred(Color color, double blur) => Paint()
    ..color = color
    ..maskFilter = MaskFilter.blur(BlurStyle.normal, blur);

  /// A flat coin: a seat-colored face inside a [LudoTokenColors.outline]
  /// ring, a lighter arc over the top, a bright center dot and a soft
  /// ground shadow. No gradient, no gloss.
  static void paintRingDisc(
    Canvas canvas,
    Rect rect,
    LudoTokenStyle style,
    LudoTokenColors colors,
  ) {
    final body = roundBody(rect, 0.86);
    final radius = body.width / 2;
    final center = body.center;

    canvas.drawOval(
      Rect.fromCenter(
        center: center.translate(0, radius * 0.75),
        width: radius * 1.9,
        height: radius * 0.76,
      ),
      _blurred(style.shadowColor, style.shadowBlur * 0.4),
    );
    canvas.drawCircle(center, radius, Paint()..color = colors.base);
    final ringWidth = body.width * style.outlineFraction;
    canvas.drawCircle(
      center,
      radius - ringWidth / 2,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = ringWidth
        ..color = colors.outline,
    );
    final arcRadius = radius * 0.55;
    canvas.drawArc(
      Rect.fromCircle(
        center: center.translate(0, -radius * 0.1),
        radius: arcRadius,
      ),
      math.pi,
      math.pi,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = radius * 0.22
        ..color = style.shine,
    );
    canvas.drawCircle(center, radius * 0.22, Paint()..color = colors.outline);
  }

  /// A jewel disc: dark outline, seat-colored domed face, a light bezel
  /// ring, an optional pawn glyph and a glossy highlight.
  static void paintJewel(
    Canvas canvas,
    Rect rect,
    LudoTokenStyle style,
    LudoTokenColors colors,
  ) {
    final body = roundBody(rect, 0.92);
    final radius = body.width / 2;
    final center = body.center;

    canvas.drawCircle(
      center.translate(body.width * 0.05, body.width * 0.09),
      radius,
      _blurred(style.shadowColor, style.shadowBlur),
    );
    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..shader = RadialGradient(
          center: const Alignment(-0.3, -0.4),
          radius: 1.0,
          colors: [colors.light, colors.base, colors.dark],
          stops: const [0.0, 0.62, 1.0],
        ).createShader(body),
    );
    final outlineWidth = body.width * style.outlineFraction;
    canvas.drawCircle(
      center,
      radius - outlineWidth / 2,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = outlineWidth
        ..color = colors.outline,
    );
    final rim = style.rimColor;
    if (rim != null) {
      canvas.drawCircle(
        center,
        radius * 0.7,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = body.width * 0.05
          ..color = rim,
      );
    }
    final glyph = style.glyphColor;
    if (glyph != null) {
      final path = Path();
      for (var i = 0; i < 5; i++) {
        final angle = -math.pi / 2 + i * 2 * math.pi / 5;
        final point = center.translate(
          radius * 0.3 * math.cos(angle),
          radius * 0.3 * math.sin(angle),
        );
        if (i == 0) {
          path.moveTo(point.dx, point.dy);
        } else {
          path.lineTo(point.dx, point.dy);
        }
      }
      path.close();
      canvas.drawPath(path, Paint()..color = glyph);
    }
    canvas.drawOval(
      Rect.fromCenter(
        center: center.translate(-radius * 0.36, -radius * 0.55),
        width: radius * 0.62,
        height: radius * 0.3,
      ),
      Paint()..color = style.shine,
    );
  }

  /// The scale unit a [paintBellPawn] drawing uses: the pawn is designed on
  /// a 23-unit-wide grid.
  static double bellUnit(Rect rect) => rect.width / 23;

  /// Where a bell pawn's pedestal sits (its ground contact center) inside
  /// [rect]; the legal-move glow is drawn around this point.
  static Offset bellBaseCenter(Rect rect) =>
      Offset(rect.center.dx, rect.center.dy + 6.5 * bellUnit(rect));

  /// A crystal bell pawn: faceted cone, gold pedestal, ground shadow and a
  /// small gem on top. Designed on a 23-unit grid, origin two units below
  /// the center of [rect].
  static void paintBellPawn(
    Canvas canvas,
    Rect rect,
    LudoTokenStyle style,
    LudoTokenColors colors,
  ) {
    final u = bellUnit(rect);
    final origin = rect.center.translate(0, 2 * u);
    Offset at(double x, double y) => origin.translate(x * u, y * u);

    // Ground shadow, then the pedestal.
    canvas.drawOval(
      Rect.fromCenter(center: at(0, 7), width: 23 * u, height: 11 * u),
      _blurred(style.shadowColor, style.shadowBlur * 0.5),
    );
    final pedestal = style.pedestalColor ?? colors.light;
    final pedestalRect = Rect.fromCenter(
      center: at(0, 4.5),
      width: 20 * u,
      height: 9.6 * u,
    );
    canvas.drawOval(
      pedestalRect,
      Paint()
        ..shader = LinearGradient(
          colors: [
            _lighten(pedestal, 0.2),
            pedestal,
            _lighten(pedestal, -0.22),
          ],
        ).createShader(pedestalRect),
    );
    canvas.drawOval(
      pedestalRect,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.9 * u
        ..color = _lighten(pedestal, 0.3),
    );

    // The faceted cone.
    final body = Path()
      ..moveTo(at(-7.5, 3.5).dx, at(-7.5, 3.5).dy)
      ..lineTo(at(-4.5, -10.5).dx, at(-4.5, -10.5).dy)
      ..lineTo(at(0, -15.5).dx, at(0, -15.5).dy)
      ..lineTo(at(4.5, -10.5).dx, at(4.5, -10.5).dy)
      ..lineTo(at(7.5, 3.5).dx, at(7.5, 3.5).dy)
      ..cubicTo(
        at(4, 6.2).dx,
        at(4, 6.2).dy,
        at(-4, 6.2).dx,
        at(-4, 6.2).dy,
        at(-7.5, 3.5).dx,
        at(-7.5, 3.5).dy,
      )
      ..close();
    final bounds = body.getBounds();
    canvas.drawPath(
      body,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [colors.light, colors.base, colors.dark],
          stops: const [0.0, 0.45, 1.0],
        ).createShader(bounds),
    );
    canvas.drawPath(
      Path()..addPolygon([
        at(-3.5, -9.5),
        at(0, -14),
        at(0, 3),
        at(-5.2, 2.2),
      ], true),
      Paint()..color = const Color(0x47FFFFFF),
    );
    canvas.drawPath(
      body,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeJoin = StrokeJoin.round
        ..strokeWidth = (style.outlineFraction * 20).clamp(0.8, 2.0) * u
        ..color = colors.outline,
    );

    final gem = style.glyphColor;
    if (gem != null) {
      final gemPath = Path()
        ..addPolygon([
          at(0, -16.5),
          at(3.2, -12.5),
          at(0, -8.8),
          at(-3.2, -12.5),
        ], true);
      canvas.drawPath(gemPath, Paint()..color = gem);
      canvas.drawPath(
        gemPath,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.7 * u
          ..color = const Color(0xFFFFFFFF),
      );
    }
  }

  /// A glossy sphere: a shaded ball with a specular highlight, a soft
  /// ground shadow and (when [LudoTokenStyle.orbitRing]) a thin tilted ring
  /// that passes behind and in front of it.
  static void paintOrb(
    Canvas canvas,
    Rect rect,
    LudoTokenStyle style,
    LudoTokenColors colors,
  ) {
    final body = roundBody(rect, 0.82);
    final radius = body.width / 2;
    final center = body.center;

    canvas.drawOval(
      Rect.fromCenter(
        center: center.translate(radius * 0.1, radius * 0.95),
        width: radius * 1.7,
        height: radius * 0.6,
      ),
      _blurred(style.shadowColor, style.shadowBlur),
    );

    void ring({required bool front}) {
      if (!style.orbitRing) return;
      canvas
        ..save()
        ..translate(center.dx, center.dy)
        ..rotate(-0.38);
      canvas.drawArc(
        Rect.fromCenter(
          center: Offset.zero,
          width: radius * 3.0,
          height: radius * 1.0,
        ),
        front ? 0 : math.pi,
        math.pi,
        false,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = radius * 0.16
          ..strokeCap = StrokeCap.round
          ..color = style.rimColor ?? colors.light,
      );
      canvas.restore();
    }

    ring(front: false);
    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..shader = RadialGradient(
          center: const Alignment(-0.35, -0.45),
          radius: 1.05,
          colors: [colors.light, colors.base, colors.dark],
          stops: const [0.0, 0.5, 1.0],
        ).createShader(body),
    );
    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = body.width * style.outlineFraction
        ..color = colors.outline,
    );
    ring(front: true);
    canvas
      ..drawOval(
        Rect.fromCenter(
          center: center.translate(-radius * 0.38, -radius * 0.45),
          width: radius * 0.62,
          height: radius * 0.36,
        ),
        Paint()..color = style.shine,
      )
      ..drawCircle(
        center.translate(-radius * 0.12, -radius * 0.18),
        radius * 0.07,
        Paint()..color = style.shine,
      );
  }
}
