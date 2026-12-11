/// Pure-math tests for [LudoBoardView]: the cell mapping every rotated /
/// diamond board layout, token position and overlay hit target relies on.
library;

import 'dart:math' as math;
import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_geometry.dart';
import 'package:ludo/src/game/ludo_board_view.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor, ludoSeatColors;

const _canvas = Rect.fromLTWH(0, 0, 300, 300);
const _offsetCanvas = Rect.fromLTWH(13, 29, 320, 320);

Iterable<(int, int)> get _allCells sync* {
  for (var row = 0; row < ludoGridSize; row++) {
    for (var col = 0; col < ludoGridSize; col++) {
      yield (row, col);
    }
  }
}

/// The center of [color]'s four yard slots as [view] places them.
Offset _yardCenter(LudoColor color, LudoBoardView view, Rect canvas) {
  var sum = Offset.zero;
  for (var slot = 0; slot < 4; slot++) {
    sum += view.cellCenter(ludoYardSlotGrid(color, slot), canvas);
  }
  return sum / 4;
}

void main() {
  group('LudoBoardView', () {
    test('quarterTurns 0 equals ludoCellCenterAt exactly for every cell', () {
      for (final canvas in [_canvas, _offsetCanvas]) {
        const view = LudoBoardView();
        expect(view.isIdentity, isTrue);
        for (final cell in _allCells) {
          expect(view.cellCenter(cell, canvas), ludoCellCenterAt(cell, canvas));
        }
        expect(view.cellSize(canvas), canvas.width / ludoGridSize);
        expect(view.angle, 0);
        expect(view.scale, 1);
      }
    });

    test('defaults and equality', () {
      expect(const LudoBoardView(), const LudoBoardView(quarterTurns: 0));
      expect(
        const LudoBoardView(quarterTurns: 2, diamond: true),
        const LudoBoardView(quarterTurns: 2, diamond: true),
      );
      expect(
        const LudoBoardView(quarterTurns: 1),
        isNot(const LudoBoardView(quarterTurns: 2)),
      );
      expect(
        const LudoBoardView(quarterTurns: 1),
        isNot(const LudoBoardView(quarterTurns: 1, diamond: true)),
      );
    });

    test('turns are clockwise: the top-left corner cell moves to top-right '
        'after one quarter turn', () {
      const view = LudoBoardView(quarterTurns: 1);
      final mapped = view.cellCenter((0, 0), _canvas);
      final expected = ludoCellCenterAt((0, 14), _canvas);
      expect(mapped.dx, closeTo(expected.dx, 1e-9));
      expect(mapped.dy, closeTo(expected.dy, 1e-9));
    });

    test('every quarter turn maps all 225 cells to distinct centers that '
        'land exactly on the grid', () {
      for (var turns = 0; turns < 4; turns++) {
        final view = LudoBoardView(quarterTurns: turns);
        final seen = <Offset>{};
        final grid = {
          for (final cell in _allCells) ludoCellCenterAt(cell, _canvas),
        };
        for (final cell in _allCells) {
          final center = view.cellCenter(cell, _canvas);
          expect(_canvas.contains(center), isTrue);
          expect(seen.add(center), isTrue, reason: 'turns $turns duplicate');
          expect(
            grid.any((g) => (g - center).distance < 1e-9),
            isTrue,
            reason: 'turns $turns: $cell is off the cell grid',
          );
        }
        expect(seen.length, 225);
      }
    });

    test('four quarter turns compose back to the identity', () {
      const once = LudoBoardView(quarterTurns: 1);
      for (final cell in _allCells) {
        var point = ludoCellCenterAt(cell, _canvas);
        for (var i = 0; i < 4; i++) {
          point = once.mapPoint(point, _canvas);
        }
        expect(point.dx, closeTo(ludoCellCenterAt(cell, _canvas).dx, 1e-9));
        expect(point.dy, closeTo(ludoCellCenterAt(cell, _canvas).dy, 1e-9));
      }
    });

    group('forLocalColor', () {
      test('quarterTurnsFor table', () {
        expect(LudoBoardView.quarterTurnsFor(LudoColor.blue), 0);
        expect(LudoBoardView.quarterTurnsFor(LudoColor.yellow), 1);
        expect(LudoBoardView.quarterTurnsFor(LudoColor.green), 2);
        expect(LudoBoardView.quarterTurnsFor(LudoColor.red), 3);
        expect(
          LudoBoardView.quarterTurnsFor(LudoColor.yellow, diamond: true),
          0,
        );
        expect(
          LudoBoardView.quarterTurnsFor(LudoColor.green, diamond: true),
          1,
        );
        expect(LudoBoardView.quarterTurnsFor(LudoColor.red, diamond: true), 2);
        expect(LudoBoardView.quarterTurnsFor(LudoColor.blue, diamond: true), 3);
      });

      test('puts each color\'s yard at the bottom-left of the screen', () {
        // At zero turns blue already sits bottom-left: that is the target.
        final target = _yardCenter(
          LudoColor.blue,
          const LudoBoardView(),
          _canvas,
        );
        expect(target.dx, lessThan(_canvas.center.dx));
        expect(target.dy, greaterThan(_canvas.center.dy));

        for (final color in LudoColor.values) {
          final view = LudoBoardView.forLocalColor(color);
          expect(view.diamond, isFalse);
          final center = _yardCenter(color, view, _canvas);
          expect(center.dx, closeTo(target.dx, 1e-9), reason: '$color x');
          expect(center.dy, closeTo(target.dy, 1e-9), reason: '$color y');
          // And no other color's yard shares that corner.
          for (final other in LudoColor.values.where((c) => c != color)) {
            final otherCenter = _yardCenter(other, view, _canvas);
            expect((otherCenter - center).distance, greaterThan(50));
          }
        }
      });

      test('with diamond puts the local yard at the bottom apex', () {
        for (final color in LudoColor.values) {
          final view = LudoBoardView.forLocalColor(color, diamond: true);
          expect(view.diamond, isTrue);
          final center = _yardCenter(color, view, _canvas);
          expect(center.dx, closeTo(_canvas.center.dx, 1e-9), reason: '$color');
          expect(center.dy, greaterThan(_canvas.center.dy));
          for (final other in LudoColor.values.where((c) => c != color)) {
            final otherCenter = _yardCenter(other, view, _canvas);
            expect(otherCenter.dy, lessThan(center.dy), reason: '$other');
          }
        }
      });
    });

    group('diamond', () {
      test('keeps all 225 cell centers inside the canvas for every turn', () {
        for (final canvas in [_canvas, _offsetCanvas]) {
          for (var turns = 0; turns < 4; turns++) {
            final view = LudoBoardView(quarterTurns: turns, diamond: true);
            for (final cell in _allCells) {
              final center = view.cellCenter(cell, canvas);
              expect(
                canvas.contains(center),
                isTrue,
                reason: '$cell at turns $turns -> $center',
              );
            }
          }
        }
      });

      test('shrinks the cell by 1/sqrt(2) and fits the rotated square', () {
        const view = LudoBoardView(diamond: true);
        expect(view.scale, closeTo(1 / math.sqrt2, 1e-12));
        expect(
          view.cellSize(_canvas),
          closeTo(_canvas.width / ludoGridSize / math.sqrt2, 1e-9),
        );
        // The extreme corner cell centers sit just inside the canvas edge
        // (their outer cell corners touch the edge midpoints exactly).
        final top = view.cellCenter((0, 0), _canvas);
        expect(top.dx, closeTo(_canvas.center.dx, 1e-9));
        expect(top.dy, greaterThan(_canvas.top));
      });

      test('adjacent cells stay one cell apart on the diagonal grid', () {
        const view = LudoBoardView(diamond: true);
        final a = view.cellCenter((7, 7), _canvas);
        final b = view.cellCenter((7, 8), _canvas);
        expect((a - b).distance, closeTo(view.cellSize(_canvas), 1e-9));
        // The board center stays the canvas center.
        expect(a.dx, closeTo(_canvas.center.dx, 1e-9));
        expect(a.dy, closeTo(_canvas.center.dy, 1e-9));
      });
    });

    group('screenCornerOf', () {
      LudoScreenCorner geometric(LudoColor color, LudoBoardView view) {
        final yard = _yardCenter(color, view, _canvas);
        final dx = yard.dx - _canvas.center.dx;
        final dy = yard.dy - _canvas.center.dy;
        if (view.diamond) {
          // A diamond's yards sit at its apexes.
          if (dx.abs() < 1e-6) {
            return dy > 0
                ? LudoScreenCorner.bottomLeft
                : LudoScreenCorner.topRight;
          }
          return dx < 0
              ? LudoScreenCorner.topLeft
              : LudoScreenCorner.bottomRight;
        }
        return dx < 0
            ? (dy < 0 ? LudoScreenCorner.topLeft : LudoScreenCorner.bottomLeft)
            : (dy < 0
                  ? LudoScreenCorner.topRight
                  : LudoScreenCorner.bottomRight);
      }

      test('matches where the yard is actually drawn, for every view', () {
        for (final diamond in [false, true]) {
          for (var turns = 0; turns < 4; turns++) {
            final view = LudoBoardView(quarterTurns: turns, diamond: diamond);
            for (final color in LudoColor.values) {
              expect(
                view.screenCornerOf(color),
                geometric(color, view),
                reason: '$color under $view',
              );
            }
          }
        }
      });

      test('the local color is bottom-left under forLocalColor', () {
        for (final diamond in [false, true]) {
          for (final color in LudoColor.values) {
            expect(
              LudoBoardView.forLocalColor(
                color,
                diamond: diamond,
              ).screenCornerOf(color),
              LudoScreenCorner.bottomLeft,
            );
          }
        }
      });

      test('a 2-player opponent sits in the opposite corner (top-right)', () {
        final [local, opponent] = ludoSeatColors(2);
        for (final diamond in [false, true]) {
          for (final (me, them) in [(local, opponent), (opponent, local)]) {
            final view = LudoBoardView.forLocalColor(me, diamond: diamond);
            expect(view.screenCornerOf(me), LudoScreenCorner.bottomLeft);
            expect(view.screenCornerOf(them), LudoScreenCorner.topRight);
          }
        }
      });

      test('the default view keeps the classic corners', () {
        const view = LudoBoardView();
        expect(view.screenCornerOf(LudoColor.red), LudoScreenCorner.topLeft);
        expect(view.screenCornerOf(LudoColor.green), LudoScreenCorner.topRight);
        expect(
          view.screenCornerOf(LudoColor.yellow),
          LudoScreenCorner.bottomRight,
        );
        expect(
          view.screenCornerOf(LudoColor.blue),
          LudoScreenCorner.bottomLeft,
        );
      });
    });
  });
}
