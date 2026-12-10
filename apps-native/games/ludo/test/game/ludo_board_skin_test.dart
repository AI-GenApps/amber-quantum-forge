/// Tests for runtime re-skinning, rotation, dimmed seats and tap routing on
/// [LudoGame] (the board-layout feature): everything the pause menu relies
/// on when it switches layout mid-match.
library;

import 'dart:math' as math;
import 'dart:ui';

import 'package:flame/events.dart';
import 'package:flame/game.dart';
import 'package:flame_test/flame_test.dart';
import 'package:flutter/gestures.dart' show PointerDeviceKind, TapUpDetails;
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_geometry.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo/src/game/ludo_token_component.dart';
import 'package:ludo_rules/ludo_rules.dart';

import 'ludo_board_test_states.dart';

const _side = 320;

/// Loads [game], sizes it to a [_side] square and re-applies its state so
/// every layer is laid out at that size.
Future<void> _prepare(LudoGame game) async {
  await game.ready();
  game.onGameResize(Vector2.all(_side.toDouble()));
  await game.setMatchState(populatedBoardState(), animate: false);
  game.update(0);
}

/// Lets the game process queued add/remove lifecycle events (a real game
/// loop does this every frame before rendering).
Future<void> _settle(LudoGame game) async {
  await game.ready();
  game.update(0);
}

bool _near(List<int> pixel, Color color, {int tolerance = 3}) {
  final target = [
    (color.r * 255).round(),
    (color.g * 255).round(),
    (color.b * 255).round(),
  ];
  for (var i = 0; i < 3; i++) {
    if ((pixel[i] - target[i]).abs() > tolerance) return false;
  }
  return true;
}

void main() {
  group('LudoBoardSkin presets', () {
    test('classic keeps the original palette', () {
      for (final color in LudoColor.values) {
        expect(LudoBoardSkin.classic.baseOf(color), ludoColorPalette[color]);
      }
      expect(LudoBoardSkin.classic.canvasBackground, const Color(0xFF2E7D32));
    });

    test('every shipped skin defines all four seats and a unique name', () {
      expect(LudoBoardSkin.all.length, 5);
      expect({for (final skin in LudoBoardSkin.all) skin.name}.length, 5);
      for (final skin in LudoBoardSkin.all) {
        expect(skin.seats.keys.toSet(), LudoColor.values.toSet());
      }
    });

    test('token shapes: classic pin, pods coin, orbit jewel, tabletop bell, '
        'astral orb', () {
      expect(LudoBoardSkin.classic.token.shape, LudoTokenShape.pin);
      expect(LudoBoardSkin.cornerPods.token.shape, LudoTokenShape.ringDisc);
      expect(LudoBoardSkin.orbitArena.token.shape, LudoTokenShape.jewel);
      expect(LudoBoardSkin.vortexTabletop.token.shape, LudoTokenShape.bellPawn);
      expect(LudoBoardSkin.astralDiamond.token.shape, LudoTokenShape.orb);
    });
  });

  group('LudoGame skin', () {
    testWithGame<LudoGame>(
      'defaults to classic and the identity view',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await game.ready();
        expect(game.skin, same(LudoBoardSkin.classic));
        expect(game.view, const LudoBoardView());
        expect(game.dimmedColors, isEmpty);
        expect(game.board.skin, same(LudoBoardSkin.classic));
        expect(game.backgroundColor(), LudoBoardSkin.classic.canvasBackground);
      },
    );

    testWithGame<LudoGame>(
      'a skin passed to the constructor reaches the board, tokens and dice',
      () => LudoGame(
        initialState: populatedBoardState(),
        skin: LudoBoardSkin.astralDiamond,
      ),
      (game) async {
        await game.ready();
        expect(game.board.skin, same(LudoBoardSkin.astralDiamond));
        expect(game.dice.skin, same(LudoBoardSkin.astralDiamond));
        expect(game.tokens, isNotEmpty);
        for (final token in game.tokens) {
          expect(token.skin, same(LudoBoardSkin.astralDiamond));
        }
        expect(
          game.backgroundColor(),
          LudoBoardSkin.astralDiamond.canvasBackground,
        );
      },
    );

    testWithGame<LudoGame>(
      'swapping the skin at runtime re-skins every layer immediately',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        final tokenCount = game.tokens.length;
        final before = await renderGameBytes(game, _side);

        for (final skin in LudoBoardSkin.all.skip(1)) {
          game.skin = skin;
          expect(game.skin, same(skin));
          expect(game.board.skin, same(skin));
          expect(game.board.trackCells.length, 52);
          expect(game.board.homeStretchCells.length, 24);
          expect(game.board.yards.length, 4);
          expect(game.board.trackCells.first.skin, same(skin));
          expect(game.board.yards.first.skin, same(skin));
          expect(game.legalMoveHighlight.skin, same(skin));
          expect(game.turnHighlight.skin, same(skin));
          expect(game.dice.skin, same(skin));
          expect(game.tokens.length, tokenCount);
          for (final token in game.tokens) {
            expect(token.skin, same(skin));
          }
          expect(game.backgroundColor(), skin.canvasBackground);
          await _settle(game);
          expect(await renderGameBytes(game, _side), isNot(equals(before)));
        }

        game.skin = LudoBoardSkin.classic;
        await _settle(game);
        expect(await renderGameBytes(game, _side), equals(before));
      },
    );

    testWithGame<LudoGame>(
      'a skin swap keeps tokens where they were (no re-sync needed)',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        final positions = {
          for (final token in game.tokens)
            '${token.color.name}${token.tokenId}': token.position.clone(),
        };
        game.skin = LudoBoardSkin.orbitArena;
        var yardTokens = 0;
        for (final token in game.tokens) {
          final before = positions['${token.color.name}${token.tokenId}']!;
          final inYard = ludoYardCorner.entries.any((corner) {
            final slots = [
              for (var i = 0; i < 4; i++) ludoYardSlotGrid(corner.key, i),
            ];
            return slots.contains(token.currentCell);
          });
          if (!inYard) {
            expect(token.position, before);
            continue;
          }
          // A waiting token is re-seated in its skin's (tucked-in) pocket:
          // closer to its yard's center than the classic grid slot.
          yardTokens++;
          expect(token.position, isNot(before));
          final yardCenter = Vector2(
            (ludoYardCorner[token.color]!.$2 + 3) * _side / 15,
            (ludoYardCorner[token.color]!.$1 + 3) * _side / 15,
          );
          expect(
            token.position.distanceTo(yardCenter),
            lessThan(before.distanceTo(yardCenter)),
          );
        }
        expect(yardTokens, greaterThan(0));
      },
    );

    testWithGame<LudoGame>(
      'classic board paints each seat\'s yard in its own color; a skin '
      'changes those pixels',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        // A pixel well inside the red yard's frame (top-left 6x6 corner).
        const probe = 4;
        var pixel = pixelAt(
          await renderGameBytes(game, _side),
          _side,
          3,
          probe,
        );
        expect(
          _near(pixel, LudoBoardSkin.classic.baseOf(LudoColor.red)),
          isTrue,
          reason: 'classic red yard, got $pixel',
        );

        game.skin = LudoBoardSkin.vortexTabletop;
        await _settle(game);
        pixel = pixelAt(await renderGameBytes(game, _side), _side, 3, probe);
        expect(
          _near(pixel, LudoBoardSkin.classic.baseOf(LudoColor.red)),
          isFalse,
          reason: 'tabletop yard is a gradient/rounded, got $pixel',
        );
      },
    );
  });

  group('LudoGame view', () {
    testWithGame<LudoGame>(
      'setting the view repositions every token via the view mapping and '
      'keeps them upright',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        final rect = game.boardRect;
        for (final view in const [
          LudoBoardView(quarterTurns: 1),
          LudoBoardView(quarterTurns: 2),
          LudoBoardView(quarterTurns: 3),
          LudoBoardView(quarterTurns: 1, diamond: true),
          LudoBoardView(),
        ]) {
          game.view = view;
          expect(game.view, view);
          expect(game.board.view, view);
          // Flame normalizes the angle into (-pi, pi]; compare on the circle.
          expect(
            math.sin(game.board.angle),
            closeTo(math.sin(view.angle), 1e-9),
          );
          expect(
            math.cos(game.board.angle),
            closeTo(math.cos(view.angle), 1e-9),
          );
          for (final token in game.tokens) {
            expect(token.angle, 0, reason: 'tokens stay upright');
            final expected = view.cellCenter(token.currentCell, rect);
            final fan = token.stackOffset;
            expect(
              token.position.x,
              closeTo(expected.dx + fan.x * view.cellSize(rect), 1e-3),
            );
            expect(
              token.position.y,
              closeTo(expected.dy + fan.y * view.cellSize(rect), 1e-3),
            );
          }
        }
      },
    );

    testWithGame<LudoGame>(
      'a view passed to the constructor is applied after load',
      () => LudoGame(
        initialState: populatedBoardState(),
        view: const LudoBoardView(quarterTurns: 3),
      ),
      (game) async {
        await _prepare(game);
        expect(game.board.view, const LudoBoardView(quarterTurns: 3));
        final token = game.tokens.firstWhere(
          (t) => t.color == LudoColor.red && t.tokenId == 1,
        );
        final expected = const LudoBoardView(quarterTurns: 3)
            .cellCenter(token.currentCell, game.boardRect);
        expect(token.position.x, closeTo(expected.dx, 1e-3));
        expect(token.position.y, closeTo(expected.dy, 1e-3));
      },
    );

    testWithGame<LudoGame>(
      'the local player\'s yard is drawn at the bottom-left once the board '
      'is turned with forLocalColor',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        const probeX = 3;
        final probeY = _side - 4;
        for (final color in LudoColor.values) {
          game.view = LudoBoardView.forLocalColor(color);
          await _settle(game);
          final pixel = pixelAt(
            await renderGameBytes(game, _side),
            _side,
            probeX,
            probeY,
          );
          expect(
            _near(pixel, LudoBoardSkin.classic.baseOf(color)),
            isTrue,
            reason: '$color yard should fill the bottom-left corner: $pixel',
          );
        }
      },
    );

    testWithGame<LudoGame>(
      'a diamond board puts the local yard at the bottom apex and leaves the '
      'canvas corners unpainted',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        game.view = LudoBoardView.forLocalColor(LudoColor.red, diamond: true);
        await _settle(game);
        final bytes = await renderGameBytes(game, _side);
        // Bottom apex: just above the bottom edge, horizontally centered,
        // is inside red's (rotated) yard tip.
        final apex = pixelAt(bytes, _side, _side ~/ 2, _side - 2);
        expect(
          _near(apex, LudoBoardSkin.classic.baseOf(LudoColor.red)),
          isTrue,
          reason: 'bottom apex should be red yard, got $apex',
        );
        // The canvas corner lies outside the rotated board: nothing is
        // painted there (the widget fills it with the skin's background).
        expect(pixelAt(bytes, _side, 2, 2)[3], 0);
        expect(pixelAt(bytes, _side, _side - 3, _side - 3)[3], 0);
        expect(game.backgroundColor(), LudoBoardSkin.classic.canvasBackground);
      },
    );

    testWithGame<LudoGame>(
      'overlay positions: placementsFor + centerIn matches each token',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        for (final view in const [
          LudoBoardView(),
          LudoBoardView(quarterTurns: 1),
          LudoBoardView(quarterTurns: 2, diamond: true),
        ]) {
          game.view = view;
          final placements = LudoGame.placementsFor(populatedBoardState());
          expect(placements, hasLength(16));
          for (final placement in placements) {
            final token = game.tokens.firstWhere(
              (t) =>
                  t.color == placement.color && t.tokenId == placement.tokenId,
            );
            final center = placement.centerIn(game.boardRect, view: view);
            expect(token.position.x, closeTo(center.dx, 1e-3));
            expect(token.position.y, closeTo(center.dy, 1e-3));
            final viaGame = game.tokenCenterOf(placement);
            expect(viaGame.dx, closeTo(center.dx, 1e-9));
            expect(viaGame.dy, closeTo(center.dy, 1e-9));
          }
        }
      },
    );

    test('centerIn with the default view equals the pre-view overlay math', () {
      final placement = LudoGame.placementsFor(populatedBoardState()).first;
      const rect = Rect.fromLTWH(0, 0, 300, 300);
      final cell = rect.width / ludoGridSize;
      final base = ludoCellCenterAt(placement.cell, rect);
      final center = placement.centerIn(rect);
      expect(center.dx, base.dx + placement.stackOffset.x * cell);
      expect(center.dy, base.dy + placement.stackOffset.y * cell);
    });
  });

  group('token taps after rotation', () {
    final taps = <(LudoColor, int)>[];

    for (final view in const [
      LudoBoardView(quarterTurns: 1),
      LudoBoardView(quarterTurns: 2),
      LudoBoardView(quarterTurns: 3),
      LudoBoardView(quarterTurns: 0, diamond: true),
      LudoBoardView(quarterTurns: 2, diamond: true),
    ]) {
      testWithGame<LudoGame>(
        'tapping a token at its view-mapped center selects it ($view)',
        () =>
            LudoGame(initialState: populatedBoardState())
              ..onTokenTap = (color, tokenId) => taps.add((color, tokenId)),
        (game) async {
          await _prepare(game);
          game.view = view;
          for (final token in game.tokens) {
            // Skip stacked tokens: their hit circles are covered by the
            // stack test in ludo_game_test.dart.
            if (token.stackOffset != Vector2.zero()) continue;
            final center = view.cellCenter(token.currentCell, game.boardRect);
            final hits = game
                .componentsAtPoint(Vector2(center.dx, center.dy))
                .whereType<LudoTokenComponent>()
                .toList();
            expect(
              hits,
              isNotEmpty,
              reason: '${token.color} ${token.tokenId} at $center',
            );
            taps.clear();
            hits.first.onTapUp(_fakeTapUp());
            expect(taps, [(hits.first.color, hits.first.tokenId)]);
            expect(hits.first.color, token.color);
            expect(hits.first.tokenId, token.tokenId);
          }
        },
      );
    }

    testWithGame<LudoGame>(
      'a tap on the token\'s old (unrotated) spot no longer hits it',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        final token = game.tokens.firstWhere(
          (t) => t.color == LudoColor.red && t.tokenId == 1,
        );
        final before = Vector2.copy(token.position);
        game.view = const LudoBoardView(quarterTurns: 1);
        expect(token.position, isNot(before));
        final hitsAtOld = game
            .componentsAtPoint(before)
            .whereType<LudoTokenComponent>()
            .where((t) => t == token);
        expect(hitsAtOld, isEmpty);
      },
    );
  });

  group('dimmed seats', () {
    testWithGame<LudoGame>(
      'dimmedColors flags exactly those yards, immediately and at load',
      () => LudoGame(
        initialState: populatedBoardState(),
        dimmedColors: const {LudoColor.green, LudoColor.blue},
      ),
      (game) async {
        await _prepare(game);
        expect(game.dimmedColors, {LudoColor.green, LudoColor.blue});
        Set<LudoColor> dimmedYards() => {
          for (final yard in game.board.yards)
            if (yard.dimmed) yard.color,
        };
        expect(dimmedYards(), {LudoColor.green, LudoColor.blue});

        game.dimmedColors = {LudoColor.red};
        expect(dimmedYards(), {LudoColor.red});
        game.dimmedColors = const {};
        expect(dimmedYards(), isEmpty);
      },
    );

    testWithGame<LudoGame>(
      'a dimmed yard is drawn desaturated, a lit one is unchanged',
      () => LudoGame(initialState: populatedBoardState()),
      (game) async {
        await _prepare(game);
        // Bottom-left (blue) yard border pixel; top-left is red.
        final litBlue = pixelAt(
          await renderGameBytes(game, _side),
          _side,
          3,
          _side - 4,
        );
        expect(
          _near(litBlue, LudoBoardSkin.classic.baseOf(LudoColor.blue)),
          isTrue,
        );

        game.dimmedColors = {LudoColor.blue};
        await _settle(game);
        final bytes = await renderGameBytes(game, _side);
        final dimBlue = pixelAt(bytes, _side, 3, _side - 4);
        int spread(List<int> p) =>
            math.max(p[0], math.max(p[1], p[2])) -
            math.min(p[0], math.min(p[1], p[2]));
        expect(spread(dimBlue), lessThan(spread(litBlue) ~/ 2));
        // Red (not dimmed) is untouched.
        final redPixel = pixelAt(bytes, _side, 3, 4);
        expect(
          _near(redPixel, LudoBoardSkin.classic.baseOf(LudoColor.red)),
          isTrue,
        );
      },
    );
  });
}

TapUpEvent _fakeTapUp() =>
    TapUpEvent(1, FlameGame(), TapUpDetails(kind: PointerDeviceKind.touch));
