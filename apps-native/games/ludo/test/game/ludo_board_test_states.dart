/// Shared match states and a pixel-render helper for the board skin / view
/// tests (`ludo_board_view_test.dart`, `ludo_board_skin_test.dart`,
/// `ludo_board_skin_golden_test.dart`).
library;

import 'dart:typed_data';
import 'dart:ui';

import 'package:flame/game.dart';
import 'package:ludo_rules/ludo_rules.dart';

LudoPlayerState _withTokens(LudoPlayerState player, List<int> positions) =>
    player.copyWith(
      tokens: [
        for (var i = 0; i < positions.length; i++)
          LudoToken(id: i, pathPosition: positions[i]),
      ],
    );

/// A four-player classic match with tokens in every yard, on the shared
/// track and in the home stretches, and red to move with a roll of 4 (so
/// the legal-move highlight and turn highlight are both visible).
LudoMatchState populatedBoardState() {
  final base = LudoMatchState.initial(
    ruleset: LudoRuleset.classic,
    subjects: const ['red-seat', 'green-seat', 'yellow-seat', 'blue-seat'],
  );
  return base.copyWith(
    players: [
      _withTokens(base.players[0], const [-1, 5, 40, 55]),
      _withTokens(base.players[1], const [-1, -1, 10, 53]),
      _withTokens(base.players[2], const [0, 20, 51, 57]),
      _withTokens(base.players[3], const [-1, 30, 45, 2]),
    ],
    currentPlayerIndex: 0,
    phase: LudoMatchPhase.awaitingMove,
    currentRoll: 4,
  );
}

/// Renders [game] into a `side` x `side` image and returns its RGBA bytes.
/// The game must already be loaded and resized to `side`.
Future<Uint8List> renderGameBytes(FlameGame game, int side) async {
  final recorder = PictureRecorder();
  game.render(Canvas(recorder));
  final image = await recorder.endRecording().toImage(side, side);
  final data = await image.toByteData(format: ImageByteFormat.rawRgba);
  return data!.buffer.asUint8List();
}

/// The RGBA pixel at ([x], [y]) of a `side`-wide raw image.
List<int> pixelAt(Uint8List bytes, int side, int x, int y) {
  final offset = (y * side + x) * 4;
  return [
    bytes[offset],
    bytes[offset + 1],
    bytes[offset + 2],
    bytes[offset + 3],
  ];
}
