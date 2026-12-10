/// Legal-move highlight: while it is the local player's move phase, every
/// token with a legal move (per `ludo_rules`' `legalMoves(state)`) renders
/// a visible ring/glow, independent of and distinct from that token's
/// normal glossy rendering. Drawn entirely with `Canvas`/`Paint` calls.
library;

import 'package:flame/components.dart';
import 'package:flutter/material.dart';
import 'package:ludo_rules/ludo_rules.dart';

import 'ludo_board_geometry.dart';
import 'ludo_board_skin.dart';
import 'ludo_token_component.dart'
    show ludoTokenCellHeightFraction, ludoTokenCellWidthFraction;
import 'ludo_token_shapes.dart';

const _board = LudoBoard();

/// Renders a highlight ring over every board cell that holds a token the
/// current player may legally move.
class LudoLegalMoveHighlightComponent extends PositionComponent {
  LudoLegalMoveHighlightComponent({
    required Vector2 boardSize,
    this.skin = LudoBoardSkin.classic,
    this.view = const LudoBoardView(),
  }) : super(size: boardSize, anchor: Anchor.topLeft);

  /// The skin whose legal-move ring colors are used.
  LudoBoardSkin skin;

  /// The orientation each highlighted cell is mapped through. The rings
  /// stay upright; only their centers follow the view.
  LudoBoardView view;

  List<(int, int)> _highlightCells = const [];

  /// How many token cells are currently highlighted. Exposed for tests.
  int get highlightedCellCount => _highlightCells.length;

  /// Recomputes which cells to highlight from [state]. Pass `null` to
  /// clear all highlights (e.g. outside the local player's move phase).
  void updateFromState(LudoMatchState? state) {
    if (state == null || state.phase != LudoMatchPhase.awaitingMove) {
      _highlightCells = const [];
      return;
    }
    final player = state.currentPlayer;
    final cells = <(int, int)>[];
    for (final tokenId in legalMoves(state)) {
      final token = player.tokens.firstWhere((t) => t.id == tokenId);
      final grid = _gridForToken(player.color, token, state.ruleset);
      if (grid != null) cells.add(grid);
    }
    _highlightCells = cells;
  }

  (int, int)? _gridForToken(
    LudoColor color,
    LudoToken token,
    LudoRuleset ruleset,
  ) {
    switch (token.state(ruleset)) {
      case LudoTokenState.finished:
        return null;
      case LudoTokenState.yard:
        return ludoYardSlotGrid(color, token.id);
      case LudoTokenState.active:
        if (_board.isOnSharedTrack(ruleset, token.pathPosition)) {
          final absoluteCell = _board.absoluteCellOf(color, token.pathPosition);
          return ludoTrackCellGrid[absoluteCell];
        }
        final stretchIndex = token.pathPosition - ruleset.stepsToHomeEntry;
        return ludoHomeStretchCellGrid(color, stretchIndex);
    }
  }

  @override
  void render(Canvas canvas) {
    final boardRect = Rect.fromLTWH(0, 0, size.x, size.y);
    final cellSize = view.cellSize(boardRect);
    for (final cell in _highlightCells) {
      final center = view.cellCenter(
        cell,
        boardRect,
        yardSlotSpread: skin.yard.slotSpread,
      );
      if (skin.token.shape == LudoTokenShape.bellPawn) {
        _paintGroundRing(canvas, center, cellSize);
        continue;
      }
      // Soft outer glow, then a crisp fully-opaque ring on top — a blurred
      // stroke alone dilutes its own opacity too much to read clearly.
      canvas.drawCircle(
        center,
        cellSize * (skin.legalMoveRadiusFraction + 0.02),
        Paint()
          ..color = skin.legalMoveGlow
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4),
      );
      canvas.drawCircle(
        center,
        cellSize * skin.legalMoveRadiusFraction,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = cellSize * 0.1
          ..color = skin.legalMoveColor,
      );
    }
  }

  /// A bell pawn stands on the ground, so its highlight is a glowing
  /// ellipse around the pedestal rather than a circle around the token.
  void _paintGroundRing(Canvas canvas, Offset cellCenter, double cellSize) {
    final tokenRect = Rect.fromCenter(
      center: cellCenter,
      width: cellSize * ludoTokenCellWidthFraction,
      height: cellSize * ludoTokenCellHeightFraction,
    );
    final base = LudoTokenShapes.bellBaseCenter(tokenRect);
    final radius = cellSize * skin.legalMoveRadiusFraction;
    Rect ellipse(double grow) => Rect.fromCenter(
      center: base,
      width: (radius + grow) * 2.1,
      height: (radius + grow) * 0.95,
    );
    canvas
      ..drawOval(
        ellipse(cellSize * 0.04),
        Paint()
          ..color = skin.legalMoveGlow
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4),
      )
      ..drawOval(
        ellipse(0),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = cellSize * 0.09
          ..color = skin.legalMoveColor,
      );
  }
}
