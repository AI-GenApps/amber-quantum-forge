/// Tests for the per-layout token silhouettes (flat coin, jewel disc,
/// crystal bell pawn, glossy orb) and the legal-move highlight that suits
/// each of them.
library;

import 'dart:typed_data';
import 'dart:ui';

import 'package:flame/components.dart' show Vector2;
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_geometry.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/game/ludo_legal_move_highlight.dart';
import 'package:ludo/src/game/ludo_token_painter.dart';
import 'package:ludo/src/game/ludo_token_shapes.dart';
import 'package:ludo_rules/ludo_rules.dart';

const _newShapes = [
  LudoTokenShape.ringDisc,
  LudoTokenShape.jewel,
  LudoTokenShape.bellPawn,
  LudoTokenShape.orb,
];

/// The skin whose token style uses [shape].
LudoBoardSkin _skinWith(LudoTokenShape shape) =>
    LudoBoardSkin.all.firstWhere((skin) => skin.token.shape == shape);

Future<Uint8List> _paintToken(
  LudoBoardSkin skin,
  LudoColor color,
  Size size,
) async {
  final recorder = PictureRecorder();
  final seat = skin.seat(color);
  LudoTokenPainter.paint(
    Canvas(recorder),
    Offset.zero & size,
    seat.base,
    style: skin.token,
    light: seat.light,
    dark: seat.dark,
  );
  final image = await recorder.endRecording().toImage(
    size.width.ceil(),
    size.height.ceil(),
  );
  final data = await image.toByteData(format: ImageByteFormat.rawRgba);
  return data!.buffer.asUint8List();
}

int _opaquePixels(Uint8List rgba) {
  var count = 0;
  for (var i = 3; i < rgba.length; i += 4) {
    if (rgba[i] > 200) count++;
  }
  return count;
}

void main() {
  group('token shapes', () {
    test('every shape is wired to a shipped skin', () {
      for (final shape in _newShapes) {
        expect(_skinWith(shape).token.shape, shape);
      }
      // The older shapes keep working with a bare style.
      for (final shape in LudoTokenShape.values) {
        expect(const LudoTokenStyle().shape, LudoTokenShape.pin);
        expect(LudoTokenStyle(shape: shape).shape, shape);
      }
    });

    for (final shape in LudoTokenShape.values) {
      test('$shape paints at a tiny and a huge size without throwing and '
          'leaves opaque pixels', () async {
        final style = LudoTokenStyle(shape: shape);
        for (final size in const [Size(6, 8), Size(19, 25), Size(240, 312)]) {
          final recorder = PictureRecorder();
          LudoTokenPainter.paint(
            Canvas(recorder),
            Offset.zero & size,
            const Color(0xFFE53935),
            style: style,
          );
          final image = await recorder.endRecording().toImage(
            size.width.ceil(),
            size.height.ceil(),
          );
          final bytes = (await image.toByteData(
            format: ImageByteFormat.rawRgba,
          ))!.buffer.asUint8List();
          expect(_opaquePixels(bytes), greaterThan(0), reason: '$shape $size');
        }
      });
    }

    test(
      'each new shape draws a distinct silhouette in its own skin',
      () async {
        const size = Size(95, 130);
        final renders = <LudoTokenShape, Uint8List>{
          for (final shape in _newShapes)
            shape: await _paintToken(_skinWith(shape), LudoColor.red, size),
        };
        for (final a in _newShapes) {
          for (final b in _newShapes) {
            if (a.index >= b.index) continue;
            expect(
              renders[a],
              isNot(renders[b]),
              reason: '$a and $b must not render identically',
            );
          }
        }
      },
    );

    test('the seat colour shows through every new shape', () async {
      for (final shape in _newShapes) {
        final skin = _skinWith(shape);
        final red = await _paintToken(skin, LudoColor.red, const Size(95, 130));
        final blue = await _paintToken(
          skin,
          LudoColor.blue,
          const Size(95, 130),
        );
        expect(red, isNot(blue), reason: '$shape ignores the seat colour');
      }
    });

    test('the orbit ring and glyph options change the picture', () async {
      const size = Size(95, 130);
      Future<Uint8List> render(LudoTokenStyle style) async {
        final recorder = PictureRecorder();
        LudoTokenPainter.paint(
          Canvas(recorder),
          Offset.zero & size,
          const Color(0xFF2563EB),
          style: style,
        );
        final image = await recorder.endRecording().toImage(95, 130);
        return (await image.toByteData(format: ImageByteFormat.rawRgba))!.buffer
            .asUint8List();
      }

      expect(
        await render(const LudoTokenStyle(shape: LudoTokenShape.orb)),
        isNot(
          await render(
            const LudoTokenStyle(shape: LudoTokenShape.orb, orbitRing: true),
          ),
        ),
      );
      expect(
        await render(const LudoTokenStyle(shape: LudoTokenShape.jewel)),
        isNot(
          await render(
            const LudoTokenStyle(
              shape: LudoTokenShape.jewel,
              glyphColor: Color(0xFFFFFFFF),
            ),
          ),
        ),
      );
    });

    test('a bell pawn stands low in its box: pedestal below center', () {
      const rect = Rect.fromLTWH(10, 20, 19, 25);
      final base = LudoTokenShapes.bellBaseCenter(rect);
      expect(base.dx, rect.center.dx);
      expect(base.dy, greaterThan(rect.center.dy));
      expect(base.dy, lessThan(rect.bottom));
    });
  });

  group('legal-move highlight suits the token shape', () {
    LudoMatchState yardMoveState() {
      final base = LudoMatchState.initial(
        ruleset: LudoRuleset.classic,
        subjects: const ['a', 'b', 'c', 'd'],
      );
      return base.copyWith(
        currentPlayerIndex: 0,
        phase: LudoMatchPhase.awaitingMove,
        currentRoll: 6,
      );
    }

    Future<Uint8List> render(LudoBoardSkin skin, double side) async {
      final highlight = LudoLegalMoveHighlightComponent(
        boardSize: Vector2.all(side),
        skin: skin,
      )..updateFromState(yardMoveState());
      final recorder = PictureRecorder();
      highlight.render(Canvas(recorder));
      final image = await recorder.endRecording().toImage(
        side.toInt(),
        side.toInt(),
      );
      return (await image.toByteData(format: ImageByteFormat.rawRgba))!.buffer
          .asUint8List();
    }

    int alphaAt(Uint8List bytes, int side, Offset point) =>
        bytes[(point.dy.round() * side + point.dx.round()) * 4 + 3];

    test('discs and orbs get a ring around the token; a bell pawn gets a '
        'glowing ellipse under its pedestal', () async {
      const side = 300.0;
      const cell = side / 15;
      final boardRect = Rect.fromLTWH(0, 0, side, side);
      for (final skin in [
        LudoBoardSkin.cornerPods,
        LudoBoardSkin.orbitArena,
        LudoBoardSkin.astralDiamond,
        LudoBoardSkin.vortexTabletop,
      ]) {
        final bytes = await render(skin, side);
        // Red's four yard slots are all legal on a 6.
        final center = const LudoBoardView().cellCenter(
          ludoYardSlotGrid(LudoColor.red, 0),
          boardRect,
          yardSlotSpread: skin.yard.slotSpread,
        );
        final ringTop = center.translate(
          0,
          -cell * skin.legalMoveRadiusFraction,
        );
        final bell = skin.token.shape == LudoTokenShape.bellPawn;
        if (bell) {
          expect(
            alphaAt(bytes, side.toInt(), ringTop),
            lessThan(10),
            reason: '${skin.name}: no ring up around the pawn body',
          );
          final tokenRect = Rect.fromCenter(
            center: center,
            width: cell * 0.95,
            height: cell * 1.3,
          );
          final base = LudoTokenShapes.bellBaseCenter(tokenRect);
          final ringSide = base.translate(
            cell * skin.legalMoveRadiusFraction * 1.05,
            0,
          );
          expect(
            alphaAt(bytes, side.toInt(), ringSide),
            greaterThan(100),
            reason: '${skin.name}: ring under the pedestal',
          );
        } else {
          expect(
            alphaAt(bytes, side.toInt(), ringTop),
            greaterThan(100),
            reason: '${skin.name}: ring around the token',
          );
        }
      }
    });

    test('the highlight follows the skin yard spread, not the grid cell', () {
      const side = 300.0;
      final boardRect = Rect.fromLTWH(0, 0, side, side);
      const view = LudoBoardView();
      final cell = ludoYardSlotGrid(LudoColor.red, 0);
      final grid = view.cellCenter(cell, boardRect);
      final tucked = view.cellCenter(cell, boardRect, yardSlotSpread: 0.74);
      final yardCenter = Offset(3 * side / 15, 3 * side / 15);
      expect(
        (tucked - yardCenter).distance,
        closeTo((grid - yardCenter).distance * 0.74, 1e-9),
      );
    });
  });
}
