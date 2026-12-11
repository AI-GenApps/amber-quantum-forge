/// Shared helpers for the board-orientation pixel tests
/// (`board_orientation_pixels_test.dart`,
/// `board_orientation_pixels_online_test.dart`): independent rotation
/// geometry, rendering/pixel helpers and match builders.
library;

import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flame/game.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/game/ludo_board_geometry.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo/src/screens/board_layouts/corner_pods_pod.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo_rules/ludo_rules.dart';

// ---------------------------------------------------------------------------
// Independent geometry (fractions of the board side, y down).
// ---------------------------------------------------------------------------

/// Where each yard's center sits on the un-turned board.
const unturnedYard = {
  LudoColor.red: (0.2, 0.2),
  LudoColor.green: (0.8, 0.2),
  LudoColor.yellow: (0.8, 0.8),
  LudoColor.blue: (0.2, 0.8),
};

/// A direction vector turned by [turns] clockwise quarter turns and, for a
/// diamond, a further 45 degrees clockwise at 1/sqrt(2) scale.
(double, double) turnVector(double dx, double dy, int turns, bool diamond) {
  var x = dx;
  var y = dy;
  for (var i = 0; i < turns; i++) {
    // Clockwise on a y-down screen: right -> down -> left -> up.
    (x, y) = (-y, x);
  }
  if (diamond) {
    const angle = math.pi / 4;
    final c = math.cos(angle) / math.sqrt2;
    final s = math.sin(angle) / math.sqrt2;
    (x, y) = (x * c - y * s, x * s + y * c);
  }
  return (x, y);
}

/// A board point (fractions of the side) turned about the board center.
(double, double) turnPoint(double fx, double fy, int turns, bool diamond) {
  final (x, y) = turnVector(fx - 0.5, fy - 0.5, turns, diamond);
  return (0.5 + x, 0.5 + y);
}

/// The grid cell `(row, col)` center as board fractions. A yard token slot is
/// pulled toward its yard's center by [yardSlotSpread] (a skin's tucked-in
/// pockets; `1` keeps the plain cell center).
(double, double) cellFraction((int, int) cell, {double yardSlotSpread = 1}) {
  final center = ludoCellCenterWithSlotSpread(
    cell,
    const Rect.fromLTWH(0, 0, 1, 1),
    yardSlotSpread,
  );
  return (center.dx, center.dy);
}

/// The quarter turns that carry [color]'s yard to the bottom-left of a
/// square board (the bottom apex of a diamond), found by search.
int turnsToBottomLeft(LudoColor color, bool diamond) {
  final target = diamond ? (0.5, 0.8) : (0.2, 0.8);
  final matches = [
    for (var turns = 0; turns < 4; turns++)
      if (near(
        turnPoint(
          unturnedYard[color]!.$1,
          unturnedYard[color]!.$2,
          turns,
          diamond,
        ),
        target,
        1e-6,
      ))
        turns,
  ];
  expect(matches, hasLength(1));
  return matches.single;
}

bool near((double, double) a, (double, double) b, double tolerance) =>
    (a.$1 - b.$1).abs() <= tolerance && (a.$2 - b.$2).abs() <= tolerance;

/// The corner pod slot for a yard whose center is at [point] (fractions).
/// A diamond has yards at its apexes: top, right, bottom and left stand in
/// for top-right, bottom-right, bottom-left and top-left.
String cornerAt((double, double) point, bool diamond) {
  final (x, y) = point;
  if (!diamond) {
    return '${y < 0.5 ? 'top' : 'bottom'}${x < 0.5 ? 'Left' : 'Right'}';
  }
  if (y < 0.35) return 'topRight';
  if (x > 0.65) return 'bottomRight';
  if (y > 0.65) return 'bottomLeft';
  return 'topLeft';
}

// ---------------------------------------------------------------------------
// Rendering helpers.
// ---------------------------------------------------------------------------

final class Shot {
  Shot(this.width, this.height, this.bytes);

  final int width;
  final int height;
  final ByteData bytes;

  Color at(double x, double y) {
    final px = x.round().clamp(0, width - 1);
    final py = y.round().clamp(0, height - 1);
    final i = (py * width + px) * 4;
    return Color.fromARGB(
      bytes.getUint8(i + 3),
      bytes.getUint8(i),
      bytes.getUint8(i + 1),
      bytes.getUint8(i + 2),
    );
  }
}

Future<Shot> capture(WidgetTester tester, GlobalKey key) async {
  // A frame so the Flame canvas has repainted after any state change.
  await tester.pump(const Duration(milliseconds: 50));
  final boundary =
      key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  final shot = await tester.runAsync(() async {
    final image = await boundary.toImage();
    final data = await image.toByteData(format: ui.ImageByteFormat.rawRgba);
    final result = Shot(image.width, image.height, data!);
    image.dispose();
    return result;
  });
  return shot!;
}

/// The seat colour a pixel is closest to (classic palette).
LudoColor nearestSeatColor(Color pixel) {
  double distance(Color a, Color b) {
    final dr = (a.r - b.r) * 255;
    final dg = (a.g - b.g) * 255;
    final db = (a.b - b.b) * 255;
    return dr * dr + dg * dg + db * db;
  }

  return LudoColor.values.reduce(
    (best, next) =>
        distance(pixel, LudoBoardSkin.classic.baseOf(next)) <
            distance(pixel, LudoBoardSkin.classic.baseOf(best))
        ? next
        : best,
  );
}

void useCrispPhone(WidgetTester tester) {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

Future<void> pumpFrames(WidgetTester tester, {int ms = 300}) async {
  for (var elapsed = 0; elapsed < ms; elapsed += 50) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

LudoGame gameOf(WidgetTester tester) => tester
    .widget<GameWidget<LudoGame>>(find.byType(GameWidget<LudoGame>))
    .game!;

/// The square the Flame board fills: anchored at the game widget's top-left,
/// as wide as its shorter side (whatever layout wraps it).
Rect boardRect(WidgetTester tester) {
  final rect = tester.getRect(find.byType(GameWidget<LudoGame>));
  return Rect.fromLTWH(
    rect.left,
    rect.top,
    math.min(rect.width, rect.height),
    math.min(rect.width, rect.height),
  );
}

/// Global position of board fractions.
Offset global(Rect board, (double, double) point) => Offset(
  board.left + point.$1 * board.width,
  board.top + point.$2 * board.width,
);

SeatPod podAt(WidgetTester tester, String corner) =>
    tester.widget<SeatPod>(find.byKey(ValueKey('seat-pod-$corner')));

// ---------------------------------------------------------------------------
// Local (vs computer) boards.
// ---------------------------------------------------------------------------

/// A fresh state whose seats carry [colors] (the engine assigns colours by
/// seat order; this lets any colour be the local seat 0).
LudoMatchState stateWith(
  List<LudoColor> colors, {
  LudoMatchPhase phase = LudoMatchPhase.awaitingRoll,
  int? roll,
  List<int>? seat0Tokens,
}) {
  final base = LudoMatchState.initial(
    ruleset: LudoRuleset.classic,
    subjects: [for (var i = 0; i < colors.length; i++) 'local-$i'],
  );
  return base.copyWith(
    phase: phase,
    currentRoll: roll,
    players: [
      for (var i = 0; i < colors.length; i++)
        LudoPlayerState(
          seat: i,
          subject: base.players[i].subject,
          color: colors[i],
          tokens: i == 0 && seat0Tokens != null
              ? [
                  for (var id = 0; id < 4; id++)
                    LudoToken(id: id, pathPosition: seat0Tokens[id]),
                ]
              : base.players[i].tokens,
        ),
    ],
  );
}

/// The four seat colours with [local] first, the rest in engine order.
List<LudoColor> colorsWithLocalFirst(LudoColor local) => [
  local,
  ...LudoColor.values.where((color) => color != local),
];

LudoLocalMatchConfig vsComputer(List<LudoColor> colors) => LudoLocalMatchConfig(
  ruleset: LudoRuleset.classic,
  isComputerMatch: true,
  seats: [
    LudoSeatConfig(color: colors[0], isBot: false),
    for (final color in colors.skip(1))
      LudoSeatConfig(color: color, isBot: true, botDifficulty: 'easy'),
  ],
);

List<LudoSeatIdentity> identities(List<LudoColor> colors) => [
  for (var seat = 0; seat < colors.length; seat++)
    LudoSeatIdentity(
      name: seat == 0 ? 'You' : 'Bot $seat',
      avatarId: '${colors[seat].name}-face',
    ),
];

Future<GlobalKey> pumpVsComputer(
  WidgetTester tester, {
  required List<LudoColor> colors,
  required bool diamond,
  required LudoMatchState state,
  bool autoMove = false,
}) async {
  useCrispPhone(tester);
  final shotKey = GlobalKey();
  final layout = LudoBoardLayoutSetting(
    layout: diamond
        ? LudoBoardLayout.astralDiamond
        : LudoBoardLayout.cornerPods,
  );
  await tester.pumpWidget(
    RepaintBoundary(
      key: shotKey,
      child: MaterialApp(
        theme: ThemeData(useMaterial3: true),
        home: GameBoardScreen(
          autoMove: autoMove,
          config: vsComputer(colors),
          seatIdentities: identities(colors),
          soundSettings: LudoSoundSettings(),
          diceSeed: 1,
          reducedMotion: ReducedMotionSetting(enabled: true),
          initialState: state,
          boardLayout: layout,
        ),
      ),
    ),
  );
  await pumpFrames(tester);
  // The yard-colour checks read classic palette pixels whatever the skin of
  // the diamond layout currently is; the orientation is what is under test.
  gameOf(tester).skin = LudoBoardSkin.classic;
  await pumpFrames(tester, ms: 100);
  return shotKey;
}

/// Centroid (as board fractions) of the pixels that differ between [a] and
/// [b] inside [board], or `null` when nothing differs.
(double, double)? changedCentroid(Shot a, Shot b, Rect board) {
  var sumX = 0.0;
  var sumY = 0.0;
  var count = 0;
  for (var y = board.top.ceil(); y < board.bottom.floor(); y++) {
    for (var x = board.left.ceil(); x < board.right.floor(); x++) {
      final pa = a.at(x.toDouble(), y.toDouble());
      final pb = b.at(x.toDouble(), y.toDouble());
      final delta =
          ((pa.r - pb.r).abs() + (pa.g - pb.g).abs() + (pa.b - pb.b).abs()) *
          255;
      if (delta > 24) {
        sumX += x;
        sumY += y;
        count++;
      }
    }
  }
  if (count < 20) return null;
  return (
    (sumX / count - board.left) / board.width,
    (sumY / count - board.top) / board.width,
  );
}

void expectNearPoint(
  (double, double)? actual,
  (double, double) expected, {
  double tolerance = 0.04,
  required String reason,
}) {
  expect(actual, isNotNull, reason: reason);
  expect(
    near(actual!, expected, tolerance),
    isTrue,
    reason: '$reason: expected ~$expected, got $actual',
  );
}
