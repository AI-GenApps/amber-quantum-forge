/// The "Centre" dice position: on every roll a big 3D die is thrown from the
/// roller's side into the middle of the board, holds there, then shrinks onto
/// the centroid of the roller's home triangle until the next roll.
///
/// Purely visual: the whole overlay ignores pointers and drives no game
/// timing. All positions are measured from the live widgets at paint time and
/// mapped through the board's [LudoBoardView], so every layout, rotation and
/// screen size is covered.
library;

import 'package:flutter/material.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../game/ludo_board_geometry.dart';
import '../game/ludo_board_view.dart';
import '../game/ludo_skin_styles.dart';
import 'ludo_rolling_die.dart';

/// Where a throw can start: the roll pad and each seat's pod. A board layout
/// attaches these keys to its widgets; only one layout is mounted at a time.
class LudoDiceAnchors {
  /// The layout's `DiceZone`.
  final GlobalKey pad = GlobalKey(debugLabel: 'ludo-dice-pad');

  final Map<LudoColor, GlobalKey> _seats = {
    for (final color in LudoColor.values)
      color: GlobalKey(debugLabel: 'ludo-dice-seat-${color.name}'),
  };

  /// The pod of the seat playing [color].
  GlobalKey seat(LudoColor color) => _seats[color]!;
}

/// One roll the overlay shows.
@immutable
class LudoCentreRoll {
  const LudoCentreRoll({
    required this.face,
    required this.color,
    required this.fromPad,
    required this.throwSerial,
  });

  /// The rolled value, `1..6`.
  final int face;

  /// The roller's colour: picks the home triangle (and pod).
  final LudoColor color;

  /// Whether the roller tapped the roll pad on this device; other seats
  /// (computer, remote) throw from their pod.
  final bool fromPad;

  /// Bumped for every roll that should be thrown; a new roll that keeps the
  /// previous value (Reduce Motion) appears directly as the badge.
  final int throwSerial;
}

/// How long the die rests large in the centre after landing.
const ludoCentreDieHold = Duration(milliseconds: 700);

/// How long it takes to shrink onto the home triangle afterwards.
const ludoCentreDieSettle = Duration(milliseconds: 300);

/// The whole show: throw, hold, settle.
final Duration ludoCentreDieDuration =
    LudoRollingDie.duration + ludoCentreDieHold + ludoCentreDieSettle;

/// The die's size when it leaves the roller, as a fraction of full size.
const ludoCentreDieStartScale = 0.6;

/// The parked badge's size, as a fraction of full size.
const ludoCentreDieBadgeScale = 0.45;

/// The centroid of [color]'s home triangle for a board drawn in [boardRect].
/// It is the middle of the lane's last cell, one cell out from the board
/// centre toward that colour's side.
Offset ludoHomeTriangleCentroid(
  LudoColor color,
  LudoBoardView view,
  Rect boardRect,
) => view.cellCenter(ludoHomeStretchCellGrid(color, 5), boardRect);

/// The die's centre and side [elapsed] into the show: it travels [from] ->
/// [centre] growing to [fullSide], rests, then shrinks onto [badge].
({Offset center, double side}) ludoCentreDiePlacement(
  Duration elapsed, {
  required Offset from,
  required Offset centre,
  required Offset badge,
  required double fullSide,
}) {
  final throwEnd = LudoRollingDie.duration;
  if (elapsed < throwEnd) {
    final t = Curves.easeOutCubic.transform(
      elapsed.inMicroseconds / throwEnd.inMicroseconds,
    );
    return (
      center: Offset.lerp(from, centre, t)!,
      side:
          fullSide *
          (ludoCentreDieStartScale + (1 - ludoCentreDieStartScale) * t),
    );
  }
  final settling = elapsed - throwEnd - ludoCentreDieHold;
  if (settling <= Duration.zero) return (center: centre, side: fullSide);
  final t = Curves.easeInOut.transform(
    (settling.inMicroseconds / ludoCentreDieSettle.inMicroseconds).clamp(0, 1),
  );
  return (
    center: Offset.lerp(centre, badge, t)!,
    side: fullSide * (1 - (1 - ludoCentreDieBadgeScale) * t),
  );
}

/// Draws [roll] over the screen. Lay it over the whole board layout.
class LudoCentreDiceOverlay extends StatefulWidget {
  const LudoCentreDiceOverlay({
    super.key,
    required this.roll,
    required this.boardKey,
    required this.anchors,
    required this.view,
    required this.style,
  });

  /// The latest roll, or `null` before any. A roll already present when the
  /// overlay is mounted shows as the badge.
  final LudoCentreRoll? roll;

  /// Keys the square board widget.
  final GlobalKey boardKey;

  final LudoDiceAnchors anchors;

  /// How the board is turned on screen.
  final LudoBoardView view;

  final LudoDiceStyle style;

  @override
  State<LudoCentreDiceOverlay> createState() => _LudoCentreDiceOverlayState();
}

class _LudoCentreDiceOverlayState extends State<LudoCentreDiceOverlay>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: ludoCentreDieDuration,
    value: 1,
  );
  final GlobalKey _overlayKey = GlobalKey(debugLabel: 'ludo-centre-dice');

  @override
  void didUpdateWidget(covariant LudoCentreDiceOverlay oldWidget) {
    super.didUpdateWidget(oldWidget);
    final roll = widget.roll;
    if (identical(roll, oldWidget.roll)) return;
    final thrown =
        roll != null &&
        roll.throwSerial != (oldWidget.roll?.throwSerial ?? 0) &&
        !(MediaQuery.maybeDisableAnimationsOf(context) ?? false);
    if (thrown) {
      _controller.forward(from: 0);
    } else {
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
    final roll = widget.roll;
    return IgnorePointer(
      child: ExcludeSemantics(
        child: Flow(
          key: _overlayKey,
          clipBehavior: Clip.none,
          delegate: _CentreDieDelegate(
            animation: _controller,
            overlayKey: _overlayKey,
            boardKey: widget.boardKey,
            originKey: roll == null
                ? null
                : roll.fromPad
                ? widget.anchors.pad
                : widget.anchors.seat(roll.color),
            color: roll?.color,
            view: widget.view,
          ),
          children: [
            if (roll != null)
              LudoRollingDie(
                key: const Key('centre-die'),
                face: roll.face,
                rollSerial: roll.throwSerial,
                throwOnMount: _controller.isAnimating,
                style: widget.style,
              ),
          ],
        ),
      ),
    );
  }
}

/// The die is laid out once at this side and scaled when painted.
const _baseSide = 100.0;

class _CentreDieDelegate extends FlowDelegate {
  _CentreDieDelegate({
    required this.animation,
    required this.overlayKey,
    required this.boardKey,
    required this.originKey,
    required this.color,
    required this.view,
  }) : super(repaint: animation);

  final Animation<double> animation;
  final GlobalKey overlayKey;
  final GlobalKey boardKey;
  final GlobalKey? originKey;
  final LudoColor? color;
  final LudoBoardView view;

  static RenderBox? _boxOf(GlobalKey? key) {
    final box = key?.currentContext?.findRenderObject();
    return box is RenderBox && box.attached && box.hasSize ? box : null;
  }

  @override
  BoxConstraints getConstraintsForChild(int i, BoxConstraints constraints) =>
      BoxConstraints.tight(const Size.square(_baseSide));

  @override
  void paintChildren(FlowPaintingContext context) {
    final color = this.color;
    final overlay = _boxOf(overlayKey);
    final board = _boxOf(boardKey);
    if (context.childCount == 0 ||
        color == null ||
        overlay == null ||
        board == null) {
      return;
    }
    Offset local(RenderBox box, Offset point) =>
        overlay.globalToLocal(box.localToGlobal(point));

    // The board fills the shorter side of its box, from the top left.
    final boardRect = Offset.zero & Size.square(board.size.shortestSide);
    final centre = local(board, boardRect.center);
    final origin = _boxOf(originKey);
    final placement = ludoCentreDiePlacement(
      ludoCentreDieDuration * animation.value,
      from: origin == null
          ? centre
          : local(origin, origin.size.center(Offset.zero)),
      centre: centre,
      badge: local(board, ludoHomeTriangleCentroid(color, view, boardRect)),
      // The 3x3 home square.
      fullSide: view.cellSize(boardRect) * 3,
    );
    final scale = placement.side / _baseSide;
    context.paintChild(
      0,
      transform: Matrix4.translationValues(
        placement.center.dx - placement.side / 2,
        placement.center.dy - placement.side / 2,
        0,
      )..multiply(Matrix4.diagonal3Values(scale, scale, 1)),
    );
  }

  @override
  bool shouldRepaint(covariant _CentreDieDelegate oldDelegate) => true;
}
