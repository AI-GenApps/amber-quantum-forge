/// How the board is oriented on screen: [quarterTurns] clockwise quarter
/// turns, optionally tilted a further 45 degrees into a diamond.
///
/// The view is pure math; it never draws anything. Board art (cells, yards,
/// frame, center) is drawn in the board's own unrotated coordinates and the
/// whole component is turned by [LudoBoardView.angle] / [LudoBoardView.scale]
/// (see [applyBoardViewTransform]), while tokens, dice and highlights stay
/// upright and are merely *positioned* with [cellCenter].
library;

import 'dart:math' as math;
import 'dart:ui';

import 'package:flame/components.dart';
import 'package:flutter/foundation.dart' show immutable;
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import 'ludo_board_geometry.dart';

/// A corner of the phone screen, after any board rotation.
enum LudoScreenCorner { topLeft, topRight, bottomLeft, bottomRight }

/// A board orientation. The default (`LudoBoardView()`) is the classic
/// unrotated board: red top-left, green top-right, yellow bottom-right,
/// blue bottom-left.
@immutable
class LudoBoardView {
  const LudoBoardView({this.quarterTurns = 0, this.diamond = false})
    : assert(quarterTurns >= 0 && quarterTurns <= 3);

  /// Clockwise quarter turns, `0..3`.
  final int quarterTurns;

  /// Whether the board is additionally turned 45 degrees clockwise and
  /// shrunk so the rotated square still fits the canvas.
  final bool diamond;

  /// The uniform scale a diamond board is drawn at (`1 / sqrt(2)`).
  static const double diamondScale = 0.7071067811865476;

  /// Whether this view leaves the board exactly as drawn (no turn).
  bool get isIdentity => quarterTurns == 0 && !diamond;

  /// The clockwise rotation in radians (what `Canvas.rotate` / a Flame
  /// component's `angle` expects).
  double get angle => quarterTurns * math.pi / 2 + (diamond ? math.pi / 4 : 0);

  /// The uniform scale the board is drawn at: `1` or [diamondScale].
  double get scale => diamond ? diamondScale : 1;

  /// The quarter turns that put [color]'s yard at the bottom-left of the
  /// screen (or, for [diamond], at the bottom apex).
  ///
  /// At zero turns the yards sit red top-left, green top-right, yellow
  /// bottom-right, blue bottom-left; each clockwise turn moves a yard one
  /// corner along top-left -> top-right -> bottom-right -> bottom-left. A
  /// diamond adds 45 degrees clockwise, which carries the bottom-right
  /// corner to the bottom apex, so the diamond table is one corner further
  /// along.
  static int quarterTurnsFor(LudoColor color, {bool diamond = false}) {
    if (diamond) {
      return switch (color) {
        LudoColor.yellow => 0,
        LudoColor.green => 1,
        LudoColor.red => 2,
        LudoColor.blue => 3,
      };
    }
    return switch (color) {
      LudoColor.blue => 0,
      LudoColor.yellow => 1,
      LudoColor.green => 2,
      LudoColor.red => 3,
    };
  }

  /// The view that puts [color]'s yard at the bottom-left (or, with
  /// [diamond], the bottom apex).
  static LudoBoardView forLocalColor(LudoColor color, {bool diamond = false}) =>
      LudoBoardView(
        quarterTurns: quarterTurnsFor(color, diamond: diamond),
        diamond: diamond,
      );

  /// The screen corner [color]'s yard lands in under this view.
  ///
  /// Un-turned, red is top-left, green top-right, yellow bottom-right and
  /// blue bottom-left; each clockwise quarter turn moves a yard one corner
  /// along top-left -> top-right -> bottom-right -> bottom-left. A diamond
  /// board has yards at its four apexes instead of corners: top, right,
  /// bottom and left stand in for top-right, bottom-right, bottom-left and
  /// top-left, so the local player (bottom apex) is bottom-left exactly as
  /// on a square board.
  LudoScreenCorner screenCornerOf(LudoColor color) {
    const clockwise = [
      LudoScreenCorner.topLeft,
      LudoScreenCorner.topRight,
      LudoScreenCorner.bottomRight,
      LudoScreenCorner.bottomLeft,
    ];
    final base = switch (color) {
      LudoColor.red => 0,
      LudoColor.green => 1,
      LudoColor.yellow => 2,
      LudoColor.blue => 3,
    };
    return clockwise[(base + quarterTurns + (diamond ? 1 : 0)) % 4];
  }

  /// The side of one grid cell, in canvas pixels, for a board that fills
  /// [canvasRect]'s width. Smaller than `width / 15` for a diamond.
  double cellSize(Rect canvasRect) => canvasRect.width / ludoGridSize * scale;

  /// Maps a point given in the unrotated board's coordinates (the
  /// `ludoCellCenterAt` space) to the canvas coordinates this view puts it
  /// at. The board is a `canvasRect.width` square anchored at
  /// `canvasRect`'s top-left and is turned about its own center.
  Offset mapPoint(Offset point, Rect canvasRect) {
    if (isIdentity) return point;
    final half = canvasRect.width / 2;
    final center = Offset(canvasRect.left + half, canvasRect.top + half);
    var dx = point.dx - center.dx;
    var dy = point.dy - center.dy;
    // Exact (no trig) clockwise quarter turns: (x, y) -> (-y, x).
    for (var i = 0; i < quarterTurns; i++) {
      final nextX = -dy;
      dy = dx;
      dx = nextX;
    }
    if (diamond) {
      // Rotate 45 degrees clockwise and scale by 1/sqrt(2) in one step.
      final nextX = (dx - dy) / 2;
      dy = (dx + dy) / 2;
      dx = nextX;
    }
    return Offset(center.dx + dx, center.dy + dy);
  }

  /// The canvas-space center of grid [cell] (`(row, col)`, `0..14`) when the
  /// board fills [canvasRect]. At zero turns this is exactly
  /// `ludoCellCenterAt(cell, canvasRect)`.
  ///
  /// [yardSlotSpread] tucks a yard token slot in toward its yard's center
  /// (see [ludoCellCenterWithSlotSpread]); `1` keeps the cell center.
  Offset cellCenter(
    (int, int) cell,
    Rect canvasRect, {
    double yardSlotSpread = 1,
  }) => mapPoint(
    ludoCellCenterWithSlotSpread(cell, canvasRect, yardSlotSpread),
    canvasRect,
  );

  @override
  bool operator ==(Object other) =>
      other is LudoBoardView &&
      other.quarterTurns == quarterTurns &&
      other.diamond == diamond;

  @override
  int get hashCode => Object.hash(quarterTurns, diamond);

  @override
  String toString() =>
      'LudoBoardView(quarterTurns: $quarterTurns, diamond: $diamond)';
}

/// Turns [component] (whose [PositionComponent.size] is the square board
/// size) about its own center to match [view]: anchors it at its center,
/// places that center at `size / 2` and applies the view's angle and scale.
/// Call again after any size change.
void applyBoardViewTransform(PositionComponent component, LudoBoardView view) {
  component
    ..anchor = Anchor.center
    ..position = Vector2(component.size.x / 2, component.size.y / 2)
    ..angle = view.angle
    ..scale = Vector2.all(view.scale);
}
