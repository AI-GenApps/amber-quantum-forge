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

const _homeStretchCellsPerColor = 6;

/// A star-marker component: rendered as its own child so a component test
/// can assert its existence at every safe-cell index (per this task's
/// acceptance criteria — "not merely a fill-color change").
///
/// Task 12d2: outlined only — a stroked star on the plain cell background,
/// not a filled gold disc, matching the reference's thin star outline
/// rather than a solid marker.
class LudoSafeCellStarComponent extends PositionComponent {
  LudoSafeCellStarComponent({this.skin = LudoBoardSkin.classic})
    : super(anchor: Anchor.center);

  /// The skin the star is drawn with.
  LudoBoardSkin skin;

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
    final fill = skin.track.starFill;
    if (fill != null) canvas.drawPath(path, Paint()..color = fill);
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = rect.shortestSide * skin.track.starStrokeFraction
        ..color = skin.track.starColor,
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
    this.skin = LudoBoardSkin.classic,
  }) : super(anchor: Anchor.center) {
    if (isSafe) {
      star = LudoSafeCellStarComponent(skin: skin);
      add(star!);
    }
  }

  /// The skin the cell is drawn with.
  final LudoBoardSkin skin;

  final int cellIndex;
  final bool isSafe;

  /// The color this cell is the start square of, or `null` if it's a plain
  /// track cell or a non-start star/safe cell.
  final LudoColor? startColor;

  /// The star marker child for a safe cell, `null` for a plain track cell.
  LudoSafeCellStarComponent? star;

  @override
  Future<void> onLoad() async {
    await super.onLoad();
    // `size`/`position` are cascaded onto this component by the caller
    // right after construction (see `LudoBoardComponent._layout`), so by
    // the time this component loads, `size` reflects its final cell size.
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
    canvas.drawRect(
      rect,
      Paint()
        ..color = startColor != null
            ? skin.baseOf(startColor).withValues(alpha: track.startAlpha)
            : (isSafe ? track.safeFill : plain),
    );
    canvas.drawRect(
      rect,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = track.borderWidth
        ..color = track.border,
    );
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
  final LudoBoardSkin skin;

  @override
  void render(Canvas canvas) {
    final rect = Rect.fromLTWH(0, 0, size.x, size.y);
    final base = skin.baseOf(color);
    final lane = skin.lane;
    canvas.drawRect(rect, Paint()..color = base.withValues(alpha: lane.alpha));
    canvas.drawRect(
      rect,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = lane.borderWidth
        ..color = lane.borderColor,
    );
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

/// The fraction of a yard's side a single yard-slot circle spans in
/// diameter (task 12d2: ~1.1 board cells, up from the previous ~0.68-cell
/// diameter) — exposed so a geometry test can assert on the exact radius
/// without duplicating the constant.
const ludoYardSlotDiameterFraction = 1.1;

/// The pixel radius of one yard-slot circle, given the board's per-cell
/// pixel size (a yard's side is always 6 cells).
double ludoYardSlotCircleRadius(double cellSize) =>
    cellSize * ludoYardSlotDiameterFraction / 2;

/// One color's yard region (a 6x6 corner holding that color's tokens
/// before they enter play), drawn as a single component per task 04's
/// acceptance criteria ("4 yards").
///
/// Task 12d2: a flush, solid-saturated 6x6 fill (square corners, no
/// rounding, no drop shadow/glow around the yard itself) with a white
/// ~4x4-cell inner square (one cell of inset per side) holding four
/// enlarged token-slot circles, matching the reference's crisp corner
/// quadrants rather than the previous rounded/blurred panel. Other skins
/// restyle the fill, panel and slots through `LudoYardStyle`; a [dimmed]
/// yard (an empty seat) is washed out and its slots drawn empty.
class LudoYardComponent extends PositionComponent {
  LudoYardComponent({
    required this.color,
    this.skin = LudoBoardSkin.classic,
    this.dimmed = false,
  }) : super(anchor: Anchor.topLeft);

  final LudoColor color;

  /// The skin the yard is drawn with.
  final LudoBoardSkin skin;

  /// Whether this is an empty seat's yard: drawn desaturated, with hollow
  /// token slots.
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
    if (cornerRadius > 0) {
      final rounded = RRect.fromRectAndRadius(
        rect,
        Radius.circular(cornerRadius),
      );
      canvas.drawRRect(rounded, yardPaint);
      final border = style.border;
      if (border != null) {
        canvas.drawRRect(
          rounded.deflate(size.x * style.borderFraction / 2),
          Paint()
            ..style = PaintingStyle.stroke
            ..strokeWidth = size.x * style.borderFraction
            ..color = dimmed ? border.withValues(alpha: 0.4) : border,
        );
      }
    } else {
      canvas.drawRect(rect, yardPaint);
    }

    // Inner yard panel: a ~4x4-cell square (one cell inset on every side of
    // the 6x6 yard) holding the waiting-token slots.
    final inset = size.x / 6;
    final innerRect = rect.deflate(inset);
    final innerRRect = RRect.fromRectAndRadius(
      innerRect,
      Radius.circular(size.x * style.panelRadiusFraction),
    );
    final panel = style.panelSeatMix == 0
        ? style.panelColor
        : Color.lerp(style.panelColor, base, style.panelSeatMix)!;
    canvas.drawRRect(innerRRect, Paint()..color = panel);
    final panelBorder = style.panelBorder;
    if (panelBorder != null) {
      canvas.drawRRect(
        innerRRect,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = size.x * 0.008
          ..color = panelBorder,
      );
    }

    final cellSize = size.x / 6;
    final slotRadius = ludoYardSlotCircleRadius(cellSize);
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
    for (var slot = 0; slot < 4; slot++) {
      final (row, col) = ludoYardSlotGrid(color, slot);
      final corner = ludoYardCorner[color]!;
      final localCenter = Offset(
        (col - corner.$2 + 0.5) * cellSize,
        (row - corner.$1 + 0.5) * cellSize,
      );
      canvas.drawCircle(localCenter, slotRadius, Paint()..color = slotFill);
      canvas.drawCircle(
        localCenter,
        slotRadius,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = slotRadius * style.slotRimFraction
          ..color = slotRim,
      );
    }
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
  final LudoBoardSkin skin;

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

  void _layout() {
    removeAll(children.toList());
    trackCells.clear();
    homeStretchCells.clear();
    yards.clear();
    frame = null;

    final cellSize = size.x / ludoGridSize;
    final boardRect = Rect.fromLTWH(0, 0, size.x, size.y);
    Vector2 vectorOf(Offset offset) => Vector2(offset.dx, offset.dy);

    for (var i = 0; i < ludoTrackLength; i++) {
      final grid = ludoTrackCellGrid[i];
      trackCells.add(
        LudoTrackCellComponent(
            cellIndex: i,
            isSafe: ludoIsSafeCell(i),
            startColor: ludoStartColorOfCell(i),
            skin: _skin,
          )
          ..size = Vector2.all(cellSize)
          ..position = vectorOf(ludoCellCenterAt(grid, boardRect)),
      );
    }

    for (final color in LudoColor.values) {
      for (var i = 0; i < _homeStretchCellsPerColor; i++) {
        final grid = ludoHomeStretchCellGrid(color, i);
        homeStretchCells.add(
          LudoHomeStretchCellComponent(
              color: color,
              stretchIndex: i,
              skin: _skin,
            )
            ..size = Vector2.all(cellSize)
            ..position = vectorOf(ludoCellCenterAt(grid, boardRect)),
        );
      }
      final corner = ludoYardCorner[color]!;
      yards.add(
        LudoYardComponent(
            color: color,
            skin: _skin,
            dimmed: _dimmedColors.contains(color),
          )
          ..size = Vector2.all(cellSize * 6)
          ..position = Vector2(corner.$2 * cellSize, corner.$1 * cellSize),
      );
    }

    frame = LudoBoardFrameComponent(skin: _skin)..size = size.clone();

    addAll([...trackCells, ...homeStretchCells, ...yards, frame!]);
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
