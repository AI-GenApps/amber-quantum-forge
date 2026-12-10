/// Tests for the seat-derived yard styles (inner panel, pocket styles) that
/// replaced the fixed near-black panels and pockets of the non-classic
/// skins, and for the cornerPods skin / registry wiring.
library;

import 'dart:typed_data';
import 'dart:ui';

import 'package:flame/components.dart' show Vector2;
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_geometry.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/game/ludo_yard_component.dart';
import 'package:ludo/src/screens/board_layouts/board_layout_registry.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo_rules/ludo_rules.dart';

const _tinted = [
  LudoBoardSkin.orbitArena,
  LudoBoardSkin.vortexTabletop,
  LudoBoardSkin.astralDiamond,
];

/// Index (0 = R, 1 = G, 2 = B) of [color]'s strongest channel.
int _dominant(Color color) {
  final channels = [color.r, color.g, color.b];
  var best = 0;
  for (var i = 1; i < 3; i++) {
    if (channels[i] > channels[best]) best = i;
  }
  return best;
}

/// Largest minus smallest channel, 0..255: how visibly coloured [color] is.
double _spread(Color color) {
  final channels = [color.r, color.g, color.b];
  channels.sort();
  return (channels.last - channels.first) * 255;
}

double _brightest(Color color) =>
    [color.r, color.g, color.b].reduce((a, b) => a > b ? a : b) * 255;

Future<Uint8List> _renderYard(LudoYardComponent yard, int side) async {
  final recorder = PictureRecorder();
  yard.render(Canvas(recorder));
  final image = await recorder.endRecording().toImage(side, side);
  return (await image.toByteData(format: ImageByteFormat.rawRgba))!.buffer
      .asUint8List();
}

List<int> _pixel(Uint8List bytes, int side, Offset at) {
  final o = (at.dy.round() * side + at.dx.round()) * 4;
  return [bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]];
}

void main() {
  group('yard panel and pockets derive from the seat colour', () {
    for (final skin in _tinted) {
      test('${skin.name}: panel and pocket fill are tinted per seat, never '
          'a fixed near-black', () {
        final panels = <Color>{};
        for (final color in LudoColor.values) {
          final seat = skin.baseOf(color);
          final panel = ludoYardPanelColor(skin.yard, seat);
          panels.add(panel);
          expect(
            _dominant(panel),
            _dominant(seat),
            reason: '${skin.name} $color panel should lean toward the seat',
          );
          expect(_spread(panel), greaterThan(18), reason: '$color panel');
          expect(_brightest(panel), greaterThan(40), reason: '$color panel');
          final fill = ludoYardPocketFillColor(skin.yard, seat);
          if (fill != null && skin.yard.pocket != LudoYardPocket.soft) {
            expect(_dominant(fill), _dominant(seat));
            expect(_spread(fill), greaterThan(18), reason: '$color pocket');
          }
          final ring = ludoYardPocketRingColor(skin.yard, seat);
          expect(ring.a, greaterThan(0.2), reason: '$color pocket ring');
        }
        expect(panels.length, 4, reason: 'one panel colour per seat');
      });
    }

    test('cornerPods keeps a white panel with seat-coloured ring pockets', () {
      final style = LudoBoardSkin.cornerPods.yard;
      expect(style.pocket, LudoYardPocket.ring);
      for (final color in LudoColor.values) {
        final seat = LudoBoardSkin.cornerPods.baseOf(color);
        expect(ludoYardPanelColor(style, seat), const Color(0xFFFFFFFF));
        expect(
          ludoYardPocketRingColor(style, seat),
          Color.lerp(const Color(0xFFFFFFFF), seat, 0.45),
        );
        expect(ludoYardPocketFillColor(style, seat), isNull);
      }
    });

    test('pocket styles per skin match the mockups', () {
      expect(LudoBoardSkin.classic.yard.pocket, LudoYardPocket.solid);
      expect(LudoBoardSkin.cornerPods.yard.pocket, LudoYardPocket.ring);
      expect(LudoBoardSkin.orbitArena.yard.pocket, LudoYardPocket.soft);
      expect(
        LudoBoardSkin.vortexTabletop.yard.pocket,
        LudoYardPocket.dashedRing,
      );
      expect(
        LudoBoardSkin.astralDiamond.yard.pocket,
        LudoYardPocket.dashedRing,
      );
    });

    test('classic keeps its original yard values', () {
      const classic = LudoYardStyle();
      expect(LudoBoardSkin.classic.yard.panelSeatMix, classic.panelSeatMix);
      expect(LudoBoardSkin.classic.yard.slotSpread, 1);
      expect(LudoBoardSkin.classic.yard.panelInsetFraction, isNull);
      expect(
        LudoBoardSkin.classic.yard.slotDiameterFraction,
        ludoYardSlotDiameterFraction,
      );
      expect(LudoBoardSkin.classic.lane.paintFinalCell, isTrue);
      expect(LudoBoardSkin.classic.track.cellRadiusFraction, 0);
    });
  });

  group('LudoYardComponent', () {
    for (final skin in LudoBoardSkin.all) {
      for (final side in const [12.0, 90.0, 480.0]) {
        test('${skin.name} paints a ${side.toInt()}px yard (lit and dimmed) '
            'without throwing', () async {
          for (final color in LudoColor.values) {
            for (final dimmed in [false, true]) {
              final yard = LudoYardComponent(
                color: color,
                skin: skin,
                dimmed: dimmed,
              )..size = Vector2.all(side);
              final bytes = await _renderYard(yard, side.toInt());
              expect(bytes.length, side.toInt() * side.toInt() * 4);
            }
          }
        });
      }
    }

    test('a tucked-in skin pulls the pockets toward the yard center', () {
      const side = 120.0;
      LudoYardComponent yardOf(LudoBoardSkin skin) =>
          LudoYardComponent(color: LudoColor.red, skin: skin)
            ..size = Vector2.all(side);
      final classic = yardOf(LudoBoardSkin.classic).pocketCenters();
      final pods = yardOf(LudoBoardSkin.cornerPods).pocketCenters();
      const middle = Offset(side / 2, side / 2);
      expect(classic.length, 4);
      for (var i = 0; i < 4; i++) {
        expect(
          (pods[i] - middle).distance,
          closeTo((classic[i] - middle).distance * 0.74, 1e-9),
        );
      }
    });

    test(
      'cornerPods: white panel, hollow ring pockets in the seat colour',
      () async {
        const side = 120;
        final skin = LudoBoardSkin.cornerPods;
        final yard = LudoYardComponent(color: LudoColor.green, skin: skin)
          ..size = Vector2.all(side.toDouble());
        final bytes = await _renderYard(yard, side);

        // Yard fill: the seat colour, outside the panel.
        final fill = _pixel(bytes, side, const Offset(60, 8));
        final base = skin.baseOf(LudoColor.green);
        expect(fill[0], closeTo(base.r * 255, 2));
        expect(fill[1], closeTo(base.g * 255, 2));
        // Panel center is white, and so is the middle of a (hollow) pocket.
        expect(_pixel(bytes, side, const Offset(60, 60)).take(3), [
          255,
          255,
          255,
        ]);
        final pocket = yard.pocketCenters().first;
        expect(_pixel(bytes, side, pocket).take(3), [255, 255, 255]);
        // On the ring itself: the pale seat colour, not white and not black.
        final radius = side / 6 * skin.yard.slotDiameterFraction / 2;
        final strokeWidth = radius * skin.yard.slotRimFraction;
        final ring = _pixel(
          bytes,
          side,
          pocket.translate(radius - strokeWidth / 2, 0),
        );
        final expected = ludoYardPocketRingColor(skin.yard, base);
        expect(ring[0], closeTo(expected.r * 255, 4));
        expect(ring[1], closeTo(expected.g * 255, 4));
        expect(ring[2], closeTo(expected.b * 255, 4));
      },
    );

    test(
      'a vortex yard panel is tinted with the seat, not navy-black',
      () async {
        const side = 120;
        final skin = LudoBoardSkin.vortexTabletop;
        for (final color in LudoColor.values) {
          final yard = LudoYardComponent(color: color, skin: skin)
            ..size = Vector2.all(side.toDouble());
          final bytes = await _renderYard(yard, side);
          // Panel center, between the four pockets.
          final pixel = _pixel(bytes, side, const Offset(60, 60));
          final seat = skin.baseOf(color);
          final channels = [seat.r, seat.g, seat.b];
          var dominant = 0;
          for (var i = 1; i < 3; i++) {
            if (channels[i] > channels[dominant]) dominant = i;
          }
          expect(pixel[dominant], greaterThan(40), reason: '$color panel');
          expect(
            pixel[dominant],
            greaterThanOrEqualTo(
              [pixel[0], pixel[1], pixel[2]].reduce((a, b) => a > b ? a : b),
            ),
            reason: '$color panel leans toward its seat',
          );
        }
      },
    );
  });

  group('slot spread geometry', () {
    test('spread 1 is the plain cell center; other cells never move', () {
      const rect = Rect.fromLTWH(0, 0, 300, 300);
      for (final color in LudoColor.values) {
        for (var slot = 0; slot < 4; slot++) {
          final cell = ludoYardSlotGrid(color, slot);
          expect(
            ludoCellCenterWithSlotSpread(cell, rect, 1),
            ludoCellCenterAt(cell, rect),
          );
        }
      }
      // A track cell is not a yard slot.
      const trackCell = (6, 1);
      expect(
        ludoCellCenterWithSlotSpread(trackCell, rect, 0.5),
        ludoCellCenterAt(trackCell, rect),
      );
    });

    test('a spread under 1 pulls every yard slot toward its own yard', () {
      const rect = Rect.fromLTWH(0, 0, 300, 300);
      for (final color in LudoColor.values) {
        final corner = ludoYardCorner[color]!;
        final yardCenter = Offset((corner.$2 + 3) * 20, (corner.$1 + 3) * 20);
        for (var slot = 0; slot < 4; slot++) {
          final cell = ludoYardSlotGrid(color, slot);
          final plain = ludoCellCenterAt(cell, rect);
          final tucked = ludoCellCenterWithSlotSpread(cell, rect, 0.5);
          expect(
            (tucked - yardCenter).distance,
            closeTo((plain - yardCenter).distance * 0.5, 1e-9),
          );
        }
      }
    });
  });

  group('board layout skins', () {
    test('cornerPods layout draws with the cornerPods skin', () {
      expect(
        skinFor(LudoBoardLayout.cornerPods),
        same(LudoBoardSkin.cornerPods),
      );
      expect(skinFor(LudoBoardLayout.cornerPods), isNot(LudoBoardSkin.classic));
      expect(skinFor(LudoBoardLayout.orbitArena), LudoBoardSkin.orbitArena);
      expect(
        skinFor(LudoBoardLayout.vortexTabletop),
        LudoBoardSkin.vortexTabletop,
      );
      expect(
        skinFor(LudoBoardLayout.astralDiamond),
        LudoBoardSkin.astralDiamond,
      );
    });

    test('cornerPods is a registered, uniquely named skin', () {
      expect(LudoBoardSkin.all, contains(LudoBoardSkin.cornerPods));
      expect(LudoBoardSkin.cornerPods.name, 'cornerPods');
      expect(
        LudoBoardSkin.cornerPods.seats.keys.toSet(),
        LudoColor.values.toSet(),
      );
    });
  });
}
