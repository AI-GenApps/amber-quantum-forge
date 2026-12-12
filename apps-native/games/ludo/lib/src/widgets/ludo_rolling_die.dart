/// The visible HUD die: a 3D cube thrown onto its slot on every roll. It
/// lifts toward the player, bounces, rolls over on all three axes and
/// lands flat on [LudoRollingDie.face].
///
/// The board's own `LudoDiceComponent` is invisible (it only times the
/// roll before tokens move); this throw lasts exactly as long, so the die
/// lands just as the tokens start moving.
library;

import 'dart:math' as math;
import 'dart:typed_data';

import 'package:flutter/material.dart';

import '../game/ludo_dice_component.dart';
import '../game/ludo_skin_styles.dart';

/// Draws [face] as a 3D die and throws it each time [rollSerial] changes.
class LudoRollingDie extends StatefulWidget {
  const LudoRollingDie({
    super.key,
    required this.face,
    this.rollSerial = 0,
    this.style = const LudoDiceStyle(),
    this.inset = 0,
    this.throwScale = 1,
    this.castsShadow = true,
    this.throwOnMount = false,
  });

  /// The face to show (`1..6`) once any throw has finished.
  final int face;

  /// Bumped by the screen for every new roll (also when the same value is
  /// rolled twice in a row); a change starts a throw.
  final int rollSerial;

  final LudoDiceStyle style;

  /// Padding between the widget's bounds and the resting die.
  final double inset;

  /// How far the die hops and drifts (`1` for the roll pad, smaller for the
  /// pods' small chips).
  final double throwScale;

  /// Whether a soft shadow is drawn under the die.
  final bool castsShadow;

  /// Whether a die that has only just appeared is thrown too, rather than
  /// lying still until [rollSerial] next changes.
  final bool throwOnMount;

  /// How long one throw lasts (the same as the board die's roll).
  static final Duration duration =
      ludoDiceTumbleMinDuration + ludoDiceSettleDuration;

  @override
  State<LudoRollingDie> createState() => _LudoRollingDieState();
}

class _LudoRollingDieState extends State<LudoRollingDie>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: LudoRollingDie.duration,
  )..value = 1;

  LudoDieThrow _throw = LudoDieThrow.resting(1);
  bool _mounting = true;

  @override
  void initState() {
    super.initState();
    _throw = LudoDieThrow.resting(widget.face);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_mounting && widget.throwOnMount && _animate) _startThrow();
    _mounting = false;
  }

  bool get _animate => !(MediaQuery.maybeDisableAnimationsOf(context) ?? false);

  void _startThrow() {
    _throw = LudoDieThrow.random(
      widget.face,
      math.Random(widget.rollSerial * 7919 + widget.face),
    );
    _controller.forward(from: 0);
  }

  @override
  void didUpdateWidget(covariant LudoRollingDie oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.rollSerial != oldWidget.rollSerial && _animate) {
      _startThrow();
    } else if (widget.face != oldWidget.face ||
        widget.rollSerial != oldWidget.rollSerial) {
      _throw = LudoDieThrow.resting(widget.face);
      _controller.value = 1;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) => CustomPaint(
        painter: _LudoDiePainter(
          face: widget.face,
          pose: _throw.poseAt(_controller.value),
          progress: _controller.value,
          style: widget.style,
          inset: widget.inset,
          throwScale: widget.throwScale,
          castsShadow: widget.castsShadow,
        ),
      ),
    );
  }
}

/// The die's orientation (radians about x, y, z) and position at one
/// moment of a throw: [lift] `0..1` toward the player, [drift] sideways in
/// die edges.
@immutable
class LudoDiePose {
  const LudoDiePose(this.rx, this.ry, this.rz, {this.lift = 0, this.drift = 0});

  final double rx;
  final double ry;
  final double rz;
  final double lift;
  final double drift;

  Matrix4 get rotation => Matrix4.rotationX(rx)
    ..rotateY(ry)
    ..rotateZ(rz);
}

/// One throw: where the die starts spinning from and the face it lands on.
@immutable
class LudoDieThrow {
  const LudoDieThrow._(this.face, this.from, this.wobble, this.direction);

  /// Lying still on [face].
  factory LudoDieThrow.resting(int face) =>
      LudoDieThrow._(face, ludoDieRestAngles(face), 0, 0);

  /// A throw landing on [face]: two or three extra turns about x, one or
  /// two about y, a z wobble and a sideways drift, all from [random].
  factory LudoDieThrow.random(int face, math.Random random) {
    final rest = ludoDieRestAngles(face);
    final sx = random.nextBool() ? 1 : -1;
    final sy = random.nextBool() ? 1 : -1;
    const turn = 2 * math.pi;
    return LudoDieThrow._(
      face,
      (
        rest.$1 + sx * turn * (2 + random.nextInt(2)),
        rest.$2 + sy * turn * (1 + random.nextInt(2)),
      ),
      sx * (0.45 + random.nextDouble() * 0.5),
      (random.nextBool() ? 1 : -1) * (0.35 + random.nextDouble() * 0.2),
    );
  }

  final int face;
  final (double, double) from;
  final double wobble;
  final double direction;

  static double _easeOut(double t) => 1 - math.pow(1 - t, 3).toDouble();

  /// Three decaying hops over the throw, `0..1` high.
  static double _hop(double t) {
    const hops = [(0.0, 0.46, 1.0), (0.46, 0.76, 0.32), (0.76, 0.92, 0.1)];
    for (final (start, end, height) in hops) {
      if (t >= start && t < end) {
        final u = (t - start) / (end - start);
        return height * 4 * u * (1 - u);
      }
    }
    return 0;
  }

  /// The pose at [t] (`0..1` through the throw); exactly at rest on
  /// [face] at `1`.
  LudoDiePose poseAt(double t) {
    final rest = ludoDieRestAngles(face);
    if (t >= 1) return LudoDiePose(rest.$1, rest.$2, 0);
    final spin = _easeOut(math.min(1, t / 0.92));
    return LudoDiePose(
      from.$1 + (rest.$1 - from.$1) * spin,
      from.$2 + (rest.$2 - from.$2) * spin,
      wobble * (1 - t),
      lift: _hop(t),
      drift: direction * (1 - _easeOut(t)),
    );
  }
}

/// Each face's own turn away from the front (face 1 faces the player
/// unturned). Opposite faces add up to 7, as on a real die.
Matrix4 _faceTurn(int face) => switch (face) {
  1 => Matrix4.identity(),
  6 => Matrix4.rotationY(math.pi),
  3 => Matrix4.rotationY(math.pi / 2),
  4 => Matrix4.rotationY(-math.pi / 2),
  2 => Matrix4.rotationX(math.pi / 2),
  _ => Matrix4.rotationX(-math.pi / 2),
};

/// The (x, y) rotation that turns [face] to the player.
(double, double) ludoDieRestAngles(int face) => switch (face) {
  1 => (0, 0),
  6 => (0, math.pi),
  3 => (0, -math.pi / 2),
  4 => (0, math.pi / 2),
  2 => (-math.pi / 2, 0),
  _ => (math.pi / 2, 0),
};

/// How much each face points at the player in [pose], `-1..1` (above 0 is
/// visible).
Map<int, double> ludoDieFacing(LudoDiePose pose) {
  final rotation = pose.rotation;
  return {
    for (var face = 1; face <= 6; face++)
      // The face's outward normal starts as -z (toward the player); its
      // z after rotating is -(column 2's z), so facing = that entry.
      face: (rotation.multiplied(_faceTurn(face))).entry(2, 2),
  };
}

/// The face pointing most directly at the player in [pose].
int ludoDieFrontFace(LudoDiePose pose) {
  final facing = ludoDieFacing(pose);
  return facing.entries.reduce((a, b) => a.value >= b.value ? a : b).key;
}

/// Perspective strength, per die edge.
const double _perspective = 0.35;

class _LudoDiePainter extends CustomPainter {
  _LudoDiePainter({
    required this.face,
    required this.pose,
    required this.progress,
    required this.style,
    required this.inset,
    required this.throwScale,
    required this.castsShadow,
  });

  final int face;
  final LudoDiePose pose;
  final double progress;
  final LudoDiceStyle style;
  final double inset;
  final double throwScale;
  final bool castsShadow;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = (Offset.zero & size).deflate(inset);
    if (rect.isEmpty) return;
    // Edge length chosen so the front face at rest fills [rect] exactly.
    final edge = rect.shortestSide * (1 - 0.5 * _perspective);
    final center = rect.center;
    final lift = pose.lift * throwScale;
    final drift = pose.drift * throwScale;

    if (castsShadow) {
      final shadowCenter = center + Offset(drift * edge, edge * 0.5);
      canvas.drawOval(
        Rect.fromCenter(
          center: shadowCenter,
          width: edge * (1.05 + 0.35 * lift),
          height: edge * 0.32,
        ),
        Paint()
          ..color = style.shadow.withValues(
            alpha: (style.shadow.a * (1 - 0.5 * lift)).clamp(0.0, 1.0),
          )
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, edge * 0.08),
      );
    }

    final perspective = Matrix4.identity()..setEntry(3, 2, _perspective);
    final place =
        Matrix4.translationValues(center.dx, center.dy, 0) *
        Matrix4.diagonal3Values(edge, edge, edge) *
        perspective *
        Matrix4.translationValues(drift, -0.3 * lift, -0.45 * lift) *
        pose.rotation;
    final facing = ludoDieFacing(pose);
    final body = Paint()..color = style.bodyBottom;
    const unit = Rect.fromLTWH(0, 0, 1, 1);
    for (var f = 1; f <= 6; f++) {
      final towardPlayer = facing[f]!;
      if (towardPlayer <= 0.001) continue;
      final m =
          (place as Matrix4) *
          _faceTurn(f) *
          Matrix4.translationValues(-0.5, -0.5, -0.5);
      canvas.save();
      canvas.transform(Float64List.fromList((m as Matrix4).storage));
      // Square underlay so no gap shows at the rounded corners between
      // two visible faces.
      canvas.drawRect(unit.deflate(0.02), body);
      LudoDicePainter.paintFace(
        canvas,
        unit,
        f,
        style: style,
        dropShadow: false,
      );
      // Side faces turned away from the player are darker.
      final shade = (1 - towardPlayer) * 0.38;
      if (shade > 0.01) {
        canvas.drawRRect(
          RRect.fromRectAndRadius(unit, const Radius.circular(0.18)),
          Paint()..color = Colors.black.withValues(alpha: shade),
        );
      }
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(covariant _LudoDiePainter old) =>
      old.progress != progress ||
      old.face != face ||
      old.style != style ||
      old.inset != inset ||
      old.throwScale != throwScale ||
      old.castsShadow != castsShadow;
}
