/// The single place a Ludo token's art is drawn, shared by
/// `LudoTokenComponent.render` and the manifest / avatar / store slots so
/// they all draw identical art.
///
/// No bitmap asset is used or referenced anywhere in this file — every
/// pixel is drawn with `Canvas`/`Paint` calls, per task 04's Context/
/// Decisions.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'ludo_skin_styles.dart';
import 'ludo_token_shapes.dart';

/// Draws one Ludo token's art into [rect] on [canvas]. By default
/// ([LudoTokenShape.pin]) a glossy 3D pin/map-marker silhouette — a rounded
/// teardrop shape with a circular head — rather than a flat disc, per task
/// 12c's Context/Decisions; a [LudoTokenStyle] can swap in a round disc, a
/// faceted gem, or one of the `ludo_token_shapes.dart` silhouettes (flat
/// coin, jewel disc, crystal bell pawn, glossy orb).
///
/// Concrete requirements for the default pin (checked by golden test, not
/// opinion — see task 04 and 12c's acceptance criteria): (1) a non-circular
/// teardrop silhouette (see [LudoTokenPainter.pinPath]), (2) a radial
/// gradient from a lighter highlight at the top-left of the head to the base
/// color, (3) a drop shadow offset down-right, and (4) a small glossy
/// ellipse highlight near the top of the head. A flat single-color circle
/// with none of these fails the golden.
abstract final class LudoTokenPainter {
  /// Paints a token of [baseColor] into [rect]. [light] / [dark] override
  /// the derived gradient shades (a skin's hand-picked seat shades).
  static void paint(
    Canvas canvas,
    Rect rect,
    Color baseColor, {
    LudoTokenStyle style = const LudoTokenStyle(),
    Color? light,
    Color? dark,
  }) {
    final lightColor = light ?? _lighten(baseColor, style.lighten);
    final darkColor = dark ?? _darken(baseColor, style.darken);
    final outline =
        style.outlineColor ?? _darken(baseColor, style.outlineDarken);
    switch (style.shape) {
      case LudoTokenShape.pin:
        _paintPin(
          canvas,
          rect,
          baseColor,
          style,
          lightColor,
          darkColor,
          outline,
        );
      case LudoTokenShape.disc:
        _paintDisc(
          canvas,
          rect,
          baseColor,
          style,
          lightColor,
          darkColor,
          outline,
        );
      case LudoTokenShape.gem:
        _paintGem(
          canvas,
          rect,
          baseColor,
          style,
          lightColor,
          darkColor,
          outline,
        );
      case LudoTokenShape.ringDisc ||
          LudoTokenShape.jewel ||
          LudoTokenShape.bellPawn ||
          LudoTokenShape.orb:
        final colors = LudoTokenColors(
          base: baseColor,
          light: lightColor,
          dark: darkColor,
          outline: outline,
        );
        switch (style.shape) {
          case LudoTokenShape.ringDisc:
            LudoTokenShapes.paintRingDisc(canvas, rect, style, colors);
          case LudoTokenShape.jewel:
            LudoTokenShapes.paintJewel(canvas, rect, style, colors);
          case LudoTokenShape.bellPawn:
            LudoTokenShapes.paintBellPawn(canvas, rect, style, colors);
          default:
            LudoTokenShapes.paintOrb(canvas, rect, style, colors);
        }
    }
  }

  static void _paintPin(
    Canvas canvas,
    Rect rect,
    Color baseColor,
    LudoTokenStyle style,
    Color lightColor,
    Color darkColor,
    Color outline,
  ) {
    final pin = pinPath(rect);
    final headCenter = headCenterOf(rect);
    final headRadius = headRadiusOf(rect);

    // A colored base ring at the pin's tip — its anchor point on the cell
    // — matching the target look's "ring under the pin" (task 12d2).
    // Drawn before the pin body so the pin visually stands on top of it.
    if (style.baseRing) {
      final tip = Offset(rect.center.dx, rect.bottom);
      final baseRingRect = Rect.fromCenter(
        center: tip,
        width: rect.width * 0.9,
        height: rect.width * 0.36,
      );
      canvas.drawOval(
        baseRingRect,
        Paint()..color = baseColor.withValues(alpha: 0.3),
      );
      canvas.drawOval(
        baseRingRect,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = rect.width * 0.06
          ..color = baseColor,
      );
    }

    canvas.drawPath(
      pin.shift(Offset(rect.width * 0.09, rect.height * 0.1)),
      Paint()
        ..color = style.shadowColor
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, style.shadowBlur),
    );

    final fillPaint = Paint()
      ..shader = RadialGradient(
        center: const Alignment(-0.35, -0.55),
        radius: 1.1,
        colors: [lightColor, baseColor, darkColor],
        stops: const [0.0, 0.55, 1.0],
      ).createShader(rect);
    canvas.drawPath(pin, fillPaint);

    canvas.drawPath(
      pin,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = rect.shortestSide * style.outlineFraction
        ..color = outline,
    );
    final rim = style.rimColor;
    if (rim != null) {
      canvas.drawPath(
        pin,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = rect.shortestSide * 0.025
          ..color = rim,
      );
    }

    // A small dark "eye" hole near the head's center sells the map-marker
    // read (a pin with a hollow center) rather than a plain droplet.
    if (style.eyeHole) {
      canvas.drawCircle(
        headCenter,
        headRadius * 0.34,
        Paint()..color = _darken(baseColor, 0.4).withValues(alpha: 0.55),
      );
      canvas.drawCircle(
        headCenter,
        headRadius * 0.34,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = headRadius * 0.08
          ..color = _lighten(baseColor, 0.35),
      );
    }

    final highlightRect = Rect.fromCenter(
      center: headCenter.translate(-headRadius * 0.32, -headRadius * 0.5),
      width: headRadius * 0.9,
      height: headRadius * 0.5,
    );
    canvas.drawOval(highlightRect, Paint()..color = style.shine);
  }

  /// The square a non-pin token is drawn in: centered in [rect], as wide as
  /// the token's width.
  static Rect _bodyRect(Rect rect) => Rect.fromCenter(
    center: rect.center,
    width: rect.width * 0.92,
    height: rect.width * 0.92,
  );

  static void _paintDisc(
    Canvas canvas,
    Rect rect,
    Color baseColor,
    LudoTokenStyle style,
    Color lightColor,
    Color darkColor,
    Color outline,
  ) {
    final body = _bodyRect(rect);
    final radius = body.width / 2;

    canvas.drawOval(
      body.shift(Offset(body.width * 0.07, body.height * 0.1)),
      Paint()
        ..color = style.shadowColor
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, style.shadowBlur),
    );
    canvas.drawCircle(
      body.center,
      radius,
      Paint()
        ..shader = RadialGradient(
          center: const Alignment(-0.35, -0.45),
          radius: 1.0,
          colors: [lightColor, baseColor, darkColor],
          stops: const [0.0, 0.6, 1.0],
        ).createShader(body),
    );
    canvas.drawCircle(
      body.center,
      radius,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = body.width * style.outlineFraction
        ..color = outline,
    );
    final rim = style.rimColor;
    if (rim != null) {
      canvas.drawCircle(
        body.center,
        radius * 0.82,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = body.width * 0.05
          ..color = rim,
      );
    }
    // A small raised pip at the center so a disc reads as a game piece.
    canvas.drawCircle(
      body.center,
      radius * 0.3,
      Paint()..color = darkColor.withValues(alpha: 0.45),
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: body.center.translate(-radius * 0.34, -radius * 0.46),
        width: radius * 0.7,
        height: radius * 0.38,
      ),
      Paint()..color = style.shine,
    );
  }

  /// The faceted gem outline inscribed in [body]: a flat table across the
  /// top, a widest girdle just below it, tapering to a bottom point.
  static List<Offset> gemPoints(Rect body) {
    Offset at(double x, double y) => Offset(
      body.center.dx + x * body.width / 2,
      body.center.dy + y * body.height / 2,
    );
    return [
      at(-0.52, -0.9), // table left
      at(0.52, -0.9), // table right
      at(1.0, -0.25), // girdle right
      at(0.0, 0.95), // culet
      at(-1.0, -0.25), // girdle left
    ];
  }

  static void _paintGem(
    Canvas canvas,
    Rect rect,
    Color baseColor,
    LudoTokenStyle style,
    Color lightColor,
    Color darkColor,
    Color outline,
  ) {
    final body = _bodyRect(rect);
    final points = gemPoints(body);
    final outlinePath = Path()..addPolygon(points, true);

    canvas.drawPath(
      outlinePath.shift(Offset(body.width * 0.06, body.height * 0.1)),
      Paint()
        ..color = style.shadowColor
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, style.shadowBlur),
    );
    canvas.drawPath(
      outlinePath,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [lightColor, baseColor, darkColor],
          stops: const [0.0, 0.5, 1.0],
        ).createShader(body),
    );

    // Facets: the girdle line, the table's down-slopes to the culet, and a
    // light/dark split so the stone catches light from the top-left.
    final girdleLeft = points[4];
    final girdleRight = points[2];
    final culet = points[3];
    final tableLeft = points[0];
    final tableRight = points[1];
    final midTop = Offset(body.center.dx, tableLeft.dy);
    canvas.drawPath(
      Path()..addPolygon([tableLeft, midTop, culet, girdleLeft], true),
      Paint()..color = lightColor.withValues(alpha: 0.35),
    );
    canvas.drawPath(
      Path()..addPolygon([midTop, tableRight, girdleRight, culet], true),
      Paint()..color = darkColor.withValues(alpha: 0.35),
    );
    final facetLine = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = body.width * 0.025
      ..color = style.shine.withValues(alpha: 0.55);
    canvas
      ..drawLine(girdleLeft, girdleRight, facetLine)
      ..drawLine(tableLeft, culet, facetLine)
      ..drawLine(tableRight, culet, facetLine)
      ..drawLine(midTop, culet, facetLine);

    canvas.drawPath(
      outlinePath,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeJoin = StrokeJoin.round
        ..strokeWidth = body.width * style.outlineFraction
        ..color = outline,
    );
    final rim = style.rimColor;
    if (rim != null) {
      canvas.drawPath(
        outlinePath,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeJoin = StrokeJoin.round
          ..strokeWidth = body.width * 0.025
          ..color = rim,
      );
    }
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(
          body.center.dx - body.width * 0.22,
          body.top + body.height * 0.2,
        ),
        width: body.width * 0.3,
        height: body.height * 0.14,
      ),
      Paint()..color = style.shine,
    );
  }

  /// The circular head's center within [rect] — the rounded top of the
  /// teardrop silhouette [pinPath] traces.
  static Offset headCenterOf(Rect rect) =>
      Offset(rect.center.dx, rect.top + rect.height * 0.38);

  /// The circular head's radius within [rect].
  static double headRadiusOf(Rect rect) => rect.width * 0.36;

  /// Traces a rounded teardrop / map-marker silhouette inscribed in
  /// [rect]: a circular head (see [headCenterOf]/[headRadiusOf]) tapering
  /// to a point at the bottom-center, per this task's "pin/map-marker"
  /// requirement. Exposed (rather than inlined in [paint]) so tests can
  /// assert the token's silhouette is not a plain circle — e.g. the path's
  /// bounds are taller than wide, and it contains the bottom-center tip
  /// point a circle inscribed in [rect] would not.
  static Path pinPath(Rect rect) {
    final headCenter = headCenterOf(rect);
    final headRadius = headRadiusOf(rect);
    final tip = Offset(rect.center.dx, rect.bottom);

    // The rounded head: a ~300 degree arc of the circle, starting and
    // ending 30 degrees either side of straight-down (90 degrees in this
    // arcTo's screen-space angle convention), leaving a 60 degree gap at
    // the bottom for the two tangent curves down to the tip.
    const startAngle = 2 * math.pi / 3; // 120 degrees.
    const sweepAngle = 5 * math.pi / 3; // 300 degrees, clockwise.
    final leftGapPoint =
        headCenter +
        Offset(
          headRadius * math.cos(startAngle),
          headRadius * math.sin(startAngle),
        );
    final rightGapPoint =
        headCenter +
        Offset(
          headRadius * math.cos(startAngle + sweepAngle),
          headRadius * math.sin(startAngle + sweepAngle),
        );

    final path = Path()..moveTo(leftGapPoint.dx, leftGapPoint.dy);
    path.arcTo(
      Rect.fromCircle(center: headCenter, radius: headRadius),
      startAngle,
      sweepAngle,
      false,
    );
    // Tangent curves from the arc's end points down to the tip, each
    // gently curved (quadratic) so the taper reads as smooth rather than
    // a hard triangular point.
    path
      ..lineTo(rightGapPoint.dx, rightGapPoint.dy)
      ..quadraticBezierTo(
        headCenter.dx + headRadius * 0.45,
        tip.dy - rect.height * 0.08,
        tip.dx,
        tip.dy,
      )
      ..quadraticBezierTo(
        headCenter.dx - headRadius * 0.45,
        tip.dy - rect.height * 0.08,
        leftGapPoint.dx,
        leftGapPoint.dy,
      )
      ..close();
    return path;
  }

  static Color _lighten(Color color, double amount) {
    final hsl = HSLColor.fromColor(color);
    return hsl
        .withLightness((hsl.lightness + amount).clamp(0.0, 1.0))
        .toColor();
  }

  static Color _darken(Color color, double amount) {
    final hsl = HSLColor.fromColor(color);
    return hsl
        .withLightness((hsl.lightness - amount).clamp(0.0, 1.0))
        .toColor();
  }
}
