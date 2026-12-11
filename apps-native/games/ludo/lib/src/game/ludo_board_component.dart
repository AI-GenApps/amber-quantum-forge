/// The code-drawn Ludo board: 52 shared-track cells, 24 home-stretch cells
/// (6 per color), and 4 yards, laid out from `ludo_board_geometry.dart`'s
/// grid math. Every safe cell (a start square or "star" square, per
/// `ludo_rules`' [ludoIsSafeCell]) renders a distinct star marker so
/// safety is visible at a glance, per task 04's Context/Decisions.
///
/// Everything here is drawn with `Canvas`/`Paint` calls (rectangles, star
/// paths, rounded yard regions) — no bitmap asset is loaded.
library;

import 'dart:math' as math;

import 'package:flame/components.dart';
import 'package:flutter/material.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor, ludoTrackLength;

import 'ludo_board_geometry.dart';
import 'ludo_board_skin.dart';
import 'ludo_yard_component.dart';

export 'ludo_yard_component.dart';

const _homeStretchCellsPerColor = 6;

/// A star-marker component: rendered as its own child so a component test
/// can assert its existence at every safe-cell index (per this task's
/// acceptance criteria — "not merely a fill-color change").
///
/// Task 12d2: outlined only — a stroked star on the plain cell background,
/// not a filled gold disc, matching the reference's thin star outline
/// rather than a solid marker.
class LudoSafeCellStarComponent extends PositionComponent {
  LudoSafeCellStarComponent({
    this.skin = LudoBoardSkin.classic,
    this.onStartSquare = false,
  }) : super(anchor: Anchor.center);

  /// The skin the star is drawn with.
  LudoBoardSkin skin;

  /// Whether the star sits on a seat's colored start square (a skin can
  /// give those stars their own color, see
  /// [LudoTrackStyle.startStarColor]).
  final bool onStartSquare;

  /// Builds the 5-point star path centered in [rect], shared by [render]
  /// and tests that need to assert on the outline's geometry directly.
  static Path starPath(Rect rect) {
    final center = rect.center;
    final outerRadius = rect.shortestSide * 0.34;
    final innerRadius = outerRadius * 0.45;
    final path = Path();
    for (var i = 0; i < 10; i++) {
      final radius = i.isEven ? outerRadius : innerRadius;
      final angle = -math.pi / 2 + i * math.pi / 5;
      final point = Offset(
        center.dx + radius * math.cos(angle),
        center.dy + radius * math.sin(angle),
      );
      if (i == 0) {
        path.moveTo(point.dx, point.dy);
      } else {
        path.lineTo(point.dx, point.dy);
      }
    }
    path.close();
    return path;
  }

  @override
  void render(Canvas canvas) {
    final rect = Rect.fromLTWH(0, 0, size.x, size.y);
    final path = starPath(rect);
    final startStar = onStartSquare ? skin.track.startStarColor : null;
    final fill = startStar ?? skin.track.starFill;
    if (fill != null) canvas.drawPath(path, Paint()..color = fill);
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = rect.shortestSide * skin.track.starStrokeFraction
        ..color = startStar ?? skin.track.starColor,
    );
  }
}

/// One shared-track square, index `0..51`. Safe cells get a child
/// [LudoSafeCellStarComponent] so their marker is testable/inspectable as
/// its own component, not merely a fill-color difference. A cell that is
/// some color's start square ([startColor] non-`null`) additionally fills
/// with that color (task 12d2/checkpoint-13: Ludo King-style colored start
/// squares) instead of the plain gold safe-cell tint, while keeping its
/// star marker — a start square is still a safe square.
class LudoTrackCellComponent extends PositionComponent {
  LudoTrackCellComponent({
    required this.cellIndex,
    required this.isSafe,
    this.startColor,
    LudoBoardSkin skin = LudoBoardSkin.classic,
  }) : _skin = skin,
       super(anchor: Anchor.center) {
    if (isSafe) {
      star = LudoSafeCellStarComponent(
        skin: skin,
        onStartSquare: startColor != null,
      );
      add(star!);
    }
  }

  /// The skin the cell is drawn with. Assigning one also restyles the star.
  LudoBoardSkin get skin => _skin;
  set skin(LudoBoardSkin value) {
    _skin = value;
    star?.skin = value;
  }

  LudoBoardSkin _skin;

  final int cellIndex;
  final bool isSafe;

  /// The color this cell is the start square of, or `null` if it's a plain
  /// track cell or a non-start star/safe cell.
  final LudoColor? startColor;

  /// The star marker child for a safe cell, `null` for a plain track cell.
  LudoSafeCellStarComponent? star;

  /// Sizes and centers the star marker to this cell's current [size].
  /// `LudoBoardComponent` calls it whenever it (re)sizes the cell, so the
  /// star is drawn at its final size from the cell's first frame.
  void fitStar() {
    star
      ?..size = size * 0.9
      ..position = size / 2;
  }

  @override
  void render(Canvas canvas) {
    final rect = Rect.fromLTWH(0, 0, size.x, size.y);
    final startColor = this.startColor;
    final track = skin.track;
    final (row, col) = ludoTrackCellGrid[cellIndex];
    final plain = track.altFill != null && (row + col).isOdd
        ? track.altFill!
        : track.fill;
    final fill = Paint()
      ..color = startColor != null
          ? skin.baseOf(startColor).withValues(alpha: track.startAlpha)
          : (isSafe ? track.safeFill : plain);
    final border = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = track.borderWidth
      ..color = track.border;
    if (track.cellRadiusFraction > 0) {
      final rounded = RRect.fromRectAndRadius(
        rect,
        Radius.circular(rect.shortestSide * track.cellRadiusFraction),
      );
      canvas
        ..drawRRect(rounded, fill)
        ..drawRRect(rounded, border);
      return;
    }
    canvas
      ..drawRect(rect, fill)
      ..drawRect(rect, border);
  }
}

/// One private home-stretch square for [color], index `0..5` (edge to
/// center).
class LudoHomeStretchCellComponent extends PositionComponent {
  LudoHomeStretchCellComponent({
    required this.color,
    required this.stretchIndex,
    this.skin = LudoBoardSkin.classic,
  }) : super(anchor: Anchor.center);

  final LudoColor color;
  final int stretchIndex;

  /// The skin the lane cell is drawn with.
  LudoBoardSkin skin;

  @override
  void render(Canvas canvas) {
    final rect = Rect.fromLTWH(0, 0, size.x, size.y);
    final base = skin.baseOf(color);
    final lane = skin.lane;
    if (!lane.paintFinalCell && stretchIndex == _homeStretchCellsPerColor - 1) {
      return;
    }
    final fill = Paint()..color = base.withValues(alpha: lane.alpha);
    final border = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = lane.borderWidth
      ..color = lane.borderColor;
    if (lane.cellRadiusFraction > 0) {
      final rounded = RRect.fromRectAndRadius(
        rect,
        Radius.circular(rect.shortestSide * lane.cellRadiusFraction),
      );
      canvas
        ..drawRRect(rounded, fill)
        ..drawRRect(rounded, border);
    } else {
      canvas
        ..drawRect(rect, fill)
        ..drawRect(rect, border);
    }
    // Only the lane's entry cell (nearest the shared track) carries the
    // directional arrow, pointing toward the center along the lane.
    if (stretchIndex == 0) _paintEntryArrow(canvas, rect);
  }

  void _paintEntryArrow(Canvas canvas, Rect rect) {
    final direction = ludoHomeStretchEntryDirection(color);
    final center = rect.center;
    final forward = Offset(direction.dx, direction.dy);
    // A perpendicular unit vector, for the arrowhead's two back corners.
    final perpendicular = Offset(-forward.dy, forward.dx);
    final reach = rect.shortestSide * 0.32;
    final spread = rect.shortestSide * 0.24;
    final tip = center + forward * reach;
    final backCenter = center - forward * (reach * 0.4);
    final path = Path()
      ..moveTo(tip.dx, tip.dy)
      ..lineTo(
        backCenter.dx + perpendicular.dx * spread,
        backCenter.dy + perpendicular.dy * spread,
      )
      ..lineTo(
        backCenter.dx - perpendicular.dx * spread,
        backCenter.dy - perpendicular.dy * spread,
      )
      ..close();
    final lane = skin.lane;
    canvas.drawPath(path, Paint()..color = lane.arrowFillColor);
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = rect.shortestSide * 0.04
        ..color = lane.arrowOutlineColor,
    );
  }
}

/// A thin, subtle edge drawn around the whole board, on top of every
/// cell/yard child (added last in `LudoBoardComponent._layout`), so the
/// board reads as a crisp, square, flat object against the background
/// painter.
///
/// Task 12d2: the previous thick gold/orange double-stroke bevel with a
/// glow read as an over-styled frame the user feedback called out by name
/// (`.agents/resources/2026-09-24/ludo-visual-qa/user-feedback-board-1902.png`)
/// — replaced with a single hairline stroke and no blur/glow, matching the
/// reference board's flush, unframed edge. Other skins restyle it through
/// `LudoFrameStyle` (thicker, rounded, optionally bevelled).
class LudoBoardFrameComponent extends PositionComponent {
  LudoBoardFrameComponent({this.skin = LudoBoardSkin.classic})
    : super(anchor: Anchor.topLeft);

  /// The skin the frame is drawn with.
  LudoBoardSkin skin;

  @override
  void render(Canvas canvas) {
    final outerRect = Rect.fromLTWH(0, 0, size.x, size.y);
    final frame = skin.frame;
    final strokeWidth = size.x * frame.widthFraction;
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..color = frame.color;
    if (frame.radiusFraction <= 0) {
      canvas.drawRect(outerRect, paint);
      return;
    }
    final radius = Radius.circular(size.x * frame.radiusFraction);
    canvas.drawRRect(
      RRect.fromRectAndRadius(outerRect.deflate(strokeWidth / 2), radius),
      paint,
    );
    final highlight = frame.highlight;
    if (highlight != null) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(outerRect.deflate(strokeWidth * 1.4), radius),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = strokeWidth * 0.3
          ..shader = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [highlight, frame.lowlight ?? highlight.withAlpha(0)],
          ).createShader(outerRect),
      );
    }
  }
}

/// The full Ludo board: track, home stretches, yards, laid out to fill a
/// square area of `boardSize`. Composes the cell components above as
/// children so their count/positions are independently testable (per task
/// 04's acceptance criteria), and paints a subtle center finish decoration
/// and overall backdrop itself.
///
/// The board is drawn in its own unrotated coordinates; [view] turns the
/// whole component (cells, yards, frame, center) about its center, and
/// [skin] / [dimmedColors] restyle it in place.
class LudoBoardComponent extends PositionComponent {
  LudoBoardComponent({
    required Vector2 boardSize,
    LudoBoardSkin skin = LudoBoardSkin.classic,
    LudoBoardView view = const LudoBoardView(),
    Set<LudoColor> dimmedColors = const {},
  }) : _skin = skin,
       _view = view,
       _dimmedColors = Set.unmodifiable(dimmedColors),
       super(size: boardSize, anchor: Anchor.topLeft) {
    _layout();
    applyBoardViewTransform(this, _view);
  }

  LudoBoardSkin _skin;
  LudoBoardView _view;
  Set<LudoColor> _dimmedColors;

  final List<LudoTrackCellComponent> trackCells = [];
  final List<LudoHomeStretchCellComponent> homeStretchCells = [];
  final List<LudoYardComponent> yards = [];
  LudoBoardFrameComponent? frame;

  /// The skin the board is drawn with. Setting it re-skins immediately.
  LudoBoardSkin get skin => _skin;
  set skin(LudoBoardSkin value) {
    if (identical(value, _skin)) return;
    _skin = value;
    _layout();
  }

  /// The orientation the board is drawn at. Setting it re-orients
  /// immediately.
  LudoBoardView get view => _view;
  set view(LudoBoardView value) {
    _view = value;
    applyBoardViewTransform(this, _view);
  }

  /// The colors whose yards are drawn dimmed (empty seats).
  Set<LudoColor> get dimmedColors => _dimmedColors;
  set dimmedColors(Set<LudoColor> value) {
    _dimmedColors = Set.unmodifiable(value);
    for (final yard in yards) {
      yard.dimmed = _dimmedColors.contains(yard.color);
    }
  }

  /// Recomputes every child cell's position/size for the current [size].
  /// Call after changing [size] (e.g. on a game resize).
  void relayout(Vector2 boardSize) {
    size = boardSize;
    _layout();
    applyBoardViewTransform(this, _view);
  }

  /// Creates the cell/yard/frame children once, then (on every later call)
  /// re-sizes, re-positions and re-skins those same children in place.
  ///
  /// Rebuilding them instead flickered: Flame drops removed children at
  /// once but mounts added ones a frame or two later, so a re-skin or
  /// resize showed the bare board background in between.
  void _layout() {
    if (frame == null) _createChildren();

    final cellSize = size.x / ludoGridSize;
    final boardRect = Rect.fromLTWH(0, 0, size.x, size.y);
    Vector2 vectorOf(Offset offset) => Vector2(offset.dx, offset.dy);

    for (final cell in trackCells) {
      cell
        ..skin = _skin
        ..size = Vector2.all(cellSize)
        ..position = vectorOf(
          ludoCellCenterAt(ludoTrackCellGrid[cell.cellIndex], boardRect),
        )
        ..fitStar();
    }
    for (final cell in homeStretchCells) {
      final grid = ludoHomeStretchCellGrid(cell.color, cell.stretchIndex);
      cell
        ..skin = _skin
        ..size = Vector2.all(cellSize)
        ..position = vectorOf(ludoCellCenterAt(grid, boardRect));
    }
    for (final yard in yards) {
      final corner = ludoYardCorner[yard.color]!;
      yard
        ..skin = _skin
        ..dimmed = _dimmedColors.contains(yard.color)
        ..size = Vector2.all(cellSize * 6)
        ..position = Vector2(corner.$2 * cellSize, corner.$1 * cellSize);
    }
    frame!
      ..skin = _skin
      ..size = size.clone();
  }

  void _createChildren() {
    for (var i = 0; i < ludoTrackLength; i++) {
      trackCells.add(
        LudoTrackCellComponent(
          cellIndex: i,
          isSafe: ludoIsSafeCell(i),
          startColor: ludoStartColorOfCell(i),
          skin: _skin,
        ),
      );
    }
    for (final color in LudoColor.values) {
      for (var i = 0; i < _homeStretchCellsPerColor; i++) {
        homeStretchCells.add(
          LudoHomeStretchCellComponent(
            color: color,
            stretchIndex: i,
            skin: _skin,
          ),
        );
      }
      yards.add(
        LudoYardComponent(
          color: color,
          skin: _skin,
          dimmed: _dimmedColors.contains(color),
        ),
      );
    }
    frame = LudoBoardFrameComponent(skin: _skin);
    addAll([...trackCells, ...homeStretchCells, ...yards, frame!]);
  }

  /// A rounded frame ([LudoFrameStyle.radiusFraction]) clips every cell and
  /// yard to the rounded board, so a square yard corner never pokes out
  /// past a rounded board corner.
  @override
  void renderChild(Canvas canvas, Component child) {
    final radius = size.x * _skin.frame.radiusFraction;
    if (radius <= 0) {
      super.renderChild(canvas, child);
      return;
    }
    canvas
      ..save()
      ..clipRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(0, 0, size.x, size.y),
          Radius.circular(radius),
        ),
      );
    super.renderChild(canvas, child);
    canvas.restore();
  }

  @override
  void render(Canvas canvas) {
    final rect = Rect.fromLTWH(0, 0, size.x, size.y);
    final paint = Paint()..color = _skin.boardBackground;
    final radius = size.x * _skin.frame.radiusFraction;
    if (radius > 0) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(rect, Radius.circular(radius)),
        paint,
      );
    } else {
      canvas.drawRect(rect, paint);
    }
    _paintCenter(canvas);
  }

  void _paintCenter(Canvas canvas) {
    final cellSize = size.x / ludoGridSize;
    final centerRect = Rect.fromLTWH(
      cellSize * 6,
      cellSize * 6,
      cellSize * 3,
      cellSize * 3,
    );
    final style = _skin.center;
    for (final color in LudoColor.values) {
      final path = ludoCenterTrianglePath(color, centerRect);
      canvas.drawPath(path, Paint()..color = _skin.baseOf(color));
      final stroke = style.triangleStroke;
      if (stroke != null) {
        canvas.drawPath(
          path,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = size.x * style.triangleStrokeFraction
            ..strokeJoin = StrokeJoin.round
            ..color = stroke,
        );
      }
    }
    final inner = style.hubInner;
    final outer = style.hubOuter;
    if (inner != null && outer != null) {
      final hubRadius = cellSize * style.hubRadiusFraction;
      final hub = Rect.fromCircle(center: centerRect.center, radius: hubRadius);
      canvas.drawCircle(
        centerRect.center,
        hubRadius,
        Paint()
          ..shader = RadialGradient(colors: [inner, outer]).createShader(hub),
      );
      final ring = style.hubRing;
      if (ring != null) {
        canvas.drawCircle(
          centerRect.center,
          hubRadius,
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = cellSize * 0.1
            ..color = ring,
        );
      }
    }
  }
}

/// The side of the center 3x3 finish square [color]'s triangle occupies —
/// the same side that color's home-stretch lane enters the center from
/// (see `ludo_board_geometry.dart`'s `_homeStretchByColor`): red's lane
/// runs along row 7 from the left, so red's triangle is the left wedge;
/// green's runs down column 7 from the top, so green's is the top wedge;
/// yellow enters from the right, blue from the bottom.
const _centerTriangleSideByColor = {
  LudoColor.red: _CenterTriangleSide.left,
  LudoColor.green: _CenterTriangleSide.top,
  LudoColor.yellow: _CenterTriangleSide.right,
  LudoColor.blue: _CenterTriangleSide.bottom,
};

enum _CenterTriangleSide { left, top, right, bottom }

/// Builds [color]'s finish triangle within [centerRect] (the board's
/// center 3x3 square): a wedge spanning the full width of one side of the
/// square and tapering to the exact center point, per task 12d2's
/// acceptance criteria ("four solid triangles meeting at the exact center
/// point, each spanning its quadrant"). Exposed (not private to
/// [LudoBoardComponent._paintCenter]) so a geometry/placement test can
/// assert directly on each color's wedge without rendering a frame.
Path ludoCenterTrianglePath(LudoColor color, Rect centerRect) {
  final center = centerRect.center;
  final path = Path()..moveTo(center.dx, center.dy);
  switch (_centerTriangleSideByColor[color]!) {
    case _CenterTriangleSide.left:
      path
        ..lineTo(centerRect.left, centerRect.top)
        ..lineTo(centerRect.left, centerRect.bottom);
    case _CenterTriangleSide.top:
      path
        ..lineTo(centerRect.left, centerRect.top)
        ..lineTo(centerRect.right, centerRect.top);
    case _CenterTriangleSide.right:
      path
        ..lineTo(centerRect.right, centerRect.top)
        ..lineTo(centerRect.right, centerRect.bottom);
    case _CenterTriangleSide.bottom:
      path
        ..lineTo(centerRect.left, centerRect.bottom)
        ..lineTo(centerRect.right, centerRect.bottom);
  }
  path.close();
  return path;
}
