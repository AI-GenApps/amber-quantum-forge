/// Where each seat's yard sits on the Astral Diamond: the four compass
/// points (the diamond's apexes). The mapping is derived from the board
/// view's real geometry, so it always agrees with what the engine draws.
library;

import 'dart:ui';

import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../../game/ludo_board_view.dart';
import 'board_layout_chrome.dart';

/// An apex of the diamond.
enum AstralPoint { north, east, south, west }

/// A grid cell (`(row, col)`) deep inside each colour's yard, in the
/// unrotated board.
const _yardCells = <LudoColor, (int, int)>{
  LudoColor.red: (2, 2),
  LudoColor.green: (2, 12),
  LudoColor.yellow: (12, 12),
  LudoColor.blue: (12, 2),
};

/// The apex [corner] stands in for when the board is a diamond: top and
/// bottom-left/right are the compass points the engine's corner naming
/// promises (see `LudoBoardView.screenCornerOf`).
AstralPoint astralPointOfCorner(LudoScreenCorner corner) => switch (corner) {
  LudoScreenCorner.topRight => AstralPoint.north,
  LudoScreenCorner.bottomRight => AstralPoint.east,
  LudoScreenCorner.bottomLeft => AstralPoint.south,
  LudoScreenCorner.topLeft => AstralPoint.west,
};

/// The apex of the diamond [color]'s yard lands at under [view], from the
/// yard's actual on-screen position; `null` when the yard is not on an
/// axis (a non-diamond view).
AstralPoint? astralPointOfColor(LudoBoardView view, LudoColor color) {
  if (!view.diamond) return null;
  const rect = Rect.fromLTWH(0, 0, 100, 100);
  final at = view.cellCenter(_yardCells[color]!, rect) - rect.center;
  if (at.dx.abs() > at.dy.abs()) {
    return at.dx > 0 ? AstralPoint.east : AstralPoint.west;
  }
  return at.dy > 0 ? AstralPoint.south : AstralPoint.north;
}

/// The pod at each compass point. Each pod goes to the apex its colour's
/// yard really occupies; if that does not give four distinct points (a
/// non-diamond view) the pod's screen corner decides instead.
Map<AstralPoint, LudoSeatPodData> astralPods(LudoBoardChromeData data) {
  final byGeometry = <AstralPoint, LudoSeatPodData>{};
  for (final pod in data.pods.values) {
    final point = astralPointOfColor(data.view, pod.color);
    if (point != null) byGeometry[point] = pod;
  }
  if (byGeometry.length == AstralPoint.values.length) return byGeometry;
  return {
    for (final pod in data.pods.values) astralPointOfCorner(pod.corner): pod,
  };
}
