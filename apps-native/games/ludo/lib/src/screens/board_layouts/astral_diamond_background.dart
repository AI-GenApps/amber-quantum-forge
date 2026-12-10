/// The Astral Diamond backdrop (deep-space navy, a soft glow and orbit rings
/// around the diamond, a deterministic star field) and the glowing conduits
/// that tether the seat pods to their diamond apexes.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

/// Paints the cosmic backdrop. [center] and [radius] describe the diamond's
/// circumscribed circle (its apexes touch it).
class AstralBackgroundPainter extends CustomPainter {
  const AstralBackgroundPainter({required this.center, required this.radius});

  final Offset center;
  final double radius;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(rect, Paint()..color = const Color(0xFF050E2A));
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFF0A1B52), Color(0xFF050E2A), Color(0xFF040A20)],
          stops: [0, 0.55, 1],
        ).createShader(rect),
    );
    canvas.drawCircle(
      center,
      radius * 1.45,
      Paint()
        ..shader = RadialGradient(
          colors: const [Color(0x663B5BDB), Color(0x00050E2A)],
        ).createShader(Rect.fromCircle(center: center, radius: radius * 1.45)),
    );

    // Star field: seeded, so it never shimmers between rebuilds.
    final random = math.Random(42);
    final star = Paint();
    final count = (size.width * size.height / 3600).round();
    for (var i = 0; i < count; i++) {
      final at = Offset(
        random.nextDouble() * size.width,
        random.nextDouble() * size.height,
      );
      final gold = random.nextDouble() < 0.18;
      star.color = (gold ? const Color(0xFFFDE68A) : const Color(0xFFBFD4FF))
          .withValues(alpha: 0.18 + random.nextDouble() * 0.45);
      canvas.drawCircle(at, 0.4 + random.nextDouble() * 0.9, star);
    }

    // Orbit rings.
    canvas.drawCircle(
      center,
      radius * 1.02,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = const Color(0x40FBBF24),
    );
    final dashed = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1
      ..color = const Color(0x2E7DD3FC);
    final ring = Path()
      ..addOval(Rect.fromCircle(center: center, radius: radius * 1.14));
    for (final metric in ring.computeMetrics()) {
      for (var d = 0.0; d < metric.length; d += 12) {
        canvas.drawPath(metric.extractPath(d, d + 5), dashed);
      }
    }
  }

  @override
  bool shouldRepaint(covariant AstralBackgroundPainter old) =>
      old.center != center || old.radius != radius;
}

/// One tether: a glowing line from [from] to [to] ending in a bright node.
class AstralConduit {
  const AstralConduit({
    required this.from,
    required this.to,
    required this.color,
    this.dimmed = false,
  });

  final Offset from;
  final Offset to;
  final Color color;
  final bool dimmed;
}

/// Paints [conduits] (pod-to-apex tethers).
class AstralConduitPainter extends CustomPainter {
  const AstralConduitPainter(this.conduits);

  final List<AstralConduit> conduits;

  @override
  void paint(Canvas canvas, Size size) {
    for (final c in conduits) {
      final alpha = c.dimmed ? 0.25 : 1.0;
      final glow = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 5
        ..strokeCap = StrokeCap.round
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4)
        ..color = c.color.withValues(alpha: 0.35 * alpha);
      final line = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6
        ..strokeCap = StrokeCap.round
        ..color = c.color.withValues(alpha: 0.9 * alpha);
      canvas
        ..drawLine(c.from, c.to, glow)
        ..drawLine(c.from, c.to, line)
        ..drawCircle(
          c.to,
          3.4,
          Paint()..color = c.color.withValues(alpha: alpha),
        )
        ..drawCircle(
          c.to,
          1.3,
          Paint()..color = Colors.white.withValues(alpha: alpha),
        );
    }
  }

  @override
  bool shouldRepaint(covariant AstralConduitPainter old) =>
      old.conduits != conduits;
}
