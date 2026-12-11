/// The visible, animated HUD die: tumbles through several faces with a
/// wobble, then lands on [LudoRollingDie.face] with a small bounce.
///
/// The board's own `LudoDiceComponent` is invisible (it only times the
/// roll before tokens move), so without this the roll pad and the pods'
/// last-roll chips just swapped to the new face with no motion. The tumble
/// and settle use the same durations as that component, so the die lands
/// just as the tokens start moving.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../game/ludo_dice_component.dart';
import '../game/ludo_skin_styles.dart';

/// Draws [face] with [LudoDicePainter] and tumbles to it each time
/// [rollSerial] changes.
class LudoRollingDie extends StatefulWidget {
  const LudoRollingDie({
    super.key,
    required this.face,
    this.rollSerial = 0,
    this.style = const LudoDiceStyle(),
    this.inset = 0,
  });

  /// The face to show (`1..6`) once any tumble has finished.
  final int face;

  /// Bumped by the screen for every new roll (also when the same value is
  /// rolled twice in a row); a change starts a tumble.
  final int rollSerial;

  final LudoDiceStyle style;

  /// Padding between the widget's bounds and the painted die.
  final double inset;

  /// How long one tumble plus settle lasts.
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
  );

  /// Offsets the flicker sequence so consecutive rolls don't look identical.
  int _seed = 0;

  @override
  void didUpdateWidget(covariant LudoRollingDie oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.rollSerial != oldWidget.rollSerial) {
      _seed = oldWidget.face;
      final animate = !(MediaQuery.maybeDisableAnimationsOf(context) ?? false);
      if (animate) {
        _controller.forward(from: 0);
      } else {
        _controller.value = 1;
      }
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
        painter: _RollingDiePainter(
          face: widget.face,
          progress: _controller.isAnimating ? _controller.value : 1,
          seed: _seed,
          style: widget.style,
          inset: widget.inset,
        ),
      ),
    );
  }
}

class _RollingDiePainter extends CustomPainter {
  const _RollingDiePainter({
    required this.face,
    required this.progress,
    required this.seed,
    required this.style,
    required this.inset,
  });

  final int face;
  final double progress;
  final int seed;
  final LudoDiceStyle style;
  final double inset;

  static final double _tumbleShare =
      ludoDiceTumbleMinDuration.inMicroseconds /
      LudoRollingDie.duration.inMicroseconds;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = (Offset.zero & size).deflate(inset);
    final center = rect.center;
    var shown = face;
    var angle = 0.0;
    var scale = 1.0;
    if (progress < _tumbleShare) {
      final t = progress / _tumbleShare;
      final totalMs = ludoDiceTumbleMinDuration.inMilliseconds;
      final step = (t * totalMs / ludoDiceFlickerInterval.inMilliseconds)
          .floor();
      // Walk the faces, skipping the final one so it only appears on landing.
      shown = ((seed + step) % 6) + 1;
      if (shown == face) shown = (shown % 6) + 1;
      // A decaying wobble with a slight lift, like a die bouncing on felt.
      angle = math.sin(t * math.pi * 5) * 0.45 * (1 - t);
      scale = 0.88 + 0.1 * math.sin(t * math.pi * 6).abs();
    } else if (progress < 1) {
      final t = (progress - _tumbleShare) / (1 - _tumbleShare);
      // Overshoot-and-correct, as LudoDiceComponent's settle bounce.
      scale = 1.0 + 0.18 * (1 - t) * (t < 0.5 ? t * 2 : (1 - t) * 2);
    }
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(angle);
    canvas.scale(scale);
    canvas.translate(-center.dx, -center.dy);
    LudoDicePainter.paintFace(canvas, rect, shown, style: style);
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _RollingDiePainter old) =>
      old.face != face ||
      old.progress != progress ||
      old.seed != seed ||
      old.style != style ||
      old.inset != inset;
}
