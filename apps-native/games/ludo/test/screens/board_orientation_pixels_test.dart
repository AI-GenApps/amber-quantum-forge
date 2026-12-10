/// Pixel-level regression tests for the board orientation rule: in a vs
/// computer or online match the board is turned so the LOCAL player's yard is
/// at the bottom-left of the screen (the bottom apex of a diamond), every
/// seat's pod sits at the screen corner of that seat's yard, and tokens,
/// highlights and hit targets line up with the rendered cells.
///
/// The expectations here are computed with their own tiny rotation helper
/// (not `LudoBoardView`) and checked against rendered pixels, so a wrong
/// turning direction in the helpers, the Flame transform or the pods cannot
/// hide behind a test that shares the same assumption.
library;

import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flame/game.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/game/ludo_board_skin.dart';
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo/src/net/ludo_engine_state_codec.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_models.dart' as wire;
import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_session_models.dart' show LudoMatchView;
import 'package:ludo/src/net/ludo_wire_json.dart' show LudoApiException;
import 'package:ludo/src/screens/board_layouts/corner_pods_pod.dart';
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart' show LudoMatchVariant;
import 'package:ludo_rules/ludo_rules.dart';

import '../net/ludo_test_support.dart';

// ---------------------------------------------------------------------------
// Independent geometry (fractions of the board side, y down).
// ---------------------------------------------------------------------------

/// Where each yard's center sits on the un-turned board.
const _unturnedYard = {
  LudoColor.red: (0.2, 0.2),
  LudoColor.green: (0.8, 0.2),
  LudoColor.yellow: (0.8, 0.8),
  LudoColor.blue: (0.2, 0.8),
};

/// A direction vector turned by [turns] clockwise quarter turns and, for a
/// diamond, a further 45 degrees clockwise at 1/sqrt(2) scale.
(double, double) _turnVector(double dx, double dy, int turns, bool diamond) {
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
(double, double) _turnPoint(double fx, double fy, int turns, bool diamond) {
  final (x, y) = _turnVector(fx - 0.5, fy - 0.5, turns, diamond);
  return (0.5 + x, 0.5 + y);
}

/// The grid cell `(row, col)` center as board fractions.
(double, double) _cellFraction((int, int) cell) =>
    ((cell.$2 + 0.5) / 15, (cell.$1 + 0.5) / 15);

/// The quarter turns that carry [color]'s yard to the bottom-left of a
/// square board (the bottom apex of a diamond), found by search.
int _turnsToBottomLeft(LudoColor color, bool diamond) {
  final target = diamond ? (0.5, 0.8) : (0.2, 0.8);
  final matches = [
    for (var turns = 0; turns < 4; turns++)
      if (_near(
        _turnPoint(
          _unturnedYard[color]!.$1,
          _unturnedYard[color]!.$2,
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

bool _near((double, double) a, (double, double) b, double tolerance) =>
    (a.$1 - b.$1).abs() <= tolerance && (a.$2 - b.$2).abs() <= tolerance;

/// The corner pod slot for a yard whose center is at [point] (fractions).
/// A diamond has yards at its apexes: top, right, bottom and left stand in
/// for top-right, bottom-right, bottom-left and top-left.
String _cornerAt((double, double) point, bool diamond) {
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

final class _Shot {
  _Shot(this.width, this.height, this.bytes);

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

Future<_Shot> _capture(WidgetTester tester, GlobalKey key) async {
  // A frame so the Flame canvas has repainted after any state change.
  await tester.pump(const Duration(milliseconds: 50));
  final boundary =
      key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  final shot = await tester.runAsync(() async {
    final image = await boundary.toImage();
    final data = await image.toByteData(format: ui.ImageByteFormat.rawRgba);
    final result = _Shot(image.width, image.height, data!);
    image.dispose();
    return result;
  });
  return shot!;
}

/// The seat colour a pixel is closest to (classic palette).
LudoColor _nearestSeatColor(Color pixel) {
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

void _useCrispPhone(WidgetTester tester) {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
}

Future<void> _pumpFrames(WidgetTester tester, {int ms = 300}) async {
  for (var elapsed = 0; elapsed < ms; elapsed += 50) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

LudoGame _gameOf(WidgetTester tester) => tester
    .widget<GameWidget<LudoGame>>(find.byType(GameWidget<LudoGame>))
    .game!;

/// The square the Flame board fills: anchored at the game widget's top-left,
/// as wide as its shorter side (whatever layout wraps it).
Rect _boardRect(WidgetTester tester) {
  final rect = tester.getRect(find.byType(GameWidget<LudoGame>));
  return Rect.fromLTWH(
    rect.left,
    rect.top,
    math.min(rect.width, rect.height),
    math.min(rect.width, rect.height),
  );
}

/// Global position of board fractions.
Offset _global(Rect board, (double, double) point) => Offset(
  board.left + point.$1 * board.width,
  board.top + point.$2 * board.width,
);

SeatPod _podAt(WidgetTester tester, String corner) =>
    tester.widget<SeatPod>(find.byKey(ValueKey('seat-pod-$corner')));

// ---------------------------------------------------------------------------
// Local (vs computer) boards.
// ---------------------------------------------------------------------------

/// A fresh state whose seats carry [colors] (the engine assigns colours by
/// seat order; this lets any colour be the local seat 0).
LudoMatchState _stateWith(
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
List<LudoColor> _colorsWithLocalFirst(LudoColor local) => [
  local,
  ...LudoColor.values.where((color) => color != local),
];

LudoLocalMatchConfig _vsComputer(List<LudoColor> colors) =>
    LudoLocalMatchConfig(
      ruleset: LudoRuleset.classic,
      isComputerMatch: true,
      seats: [
        LudoSeatConfig(color: colors[0], isBot: false),
        for (final color in colors.skip(1))
          LudoSeatConfig(color: color, isBot: true, botDifficulty: 'easy'),
      ],
    );

List<LudoSeatIdentity> _identities(List<LudoColor> colors) => [
  for (var seat = 0; seat < colors.length; seat++)
    LudoSeatIdentity(
      name: seat == 0 ? 'You' : 'Bot $seat',
      avatarId: '${colors[seat].name}-face',
    ),
];

Future<GlobalKey> _pumpVsComputer(
  WidgetTester tester, {
  required List<LudoColor> colors,
  required bool diamond,
  required LudoMatchState state,
}) async {
  _useCrispPhone(tester);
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
          config: _vsComputer(colors),
          seatIdentities: _identities(colors),
          soundSettings: LudoSoundSettings(),
          diceSeed: 1,
          reducedMotion: ReducedMotionSetting(enabled: true),
          initialState: state,
          boardLayout: layout,
        ),
      ),
    ),
  );
  await _pumpFrames(tester);
  // The yard-colour checks read classic palette pixels whatever the skin of
  // the diamond layout currently is; the orientation is what is under test.
  _gameOf(tester).skin = LudoBoardSkin.classic;
  await _pumpFrames(tester, ms: 100);
  return shotKey;
}

/// Centroid (as board fractions) of the pixels that differ between [a] and
/// [b] inside [board], or `null` when nothing differs.
(double, double)? _changedCentroid(_Shot a, _Shot b, Rect board) {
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

void _expectNearPoint(
  (double, double)? actual,
  (double, double) expected, {
  double tolerance = 0.04,
  required String reason,
}) {
  expect(actual, isNotNull, reason: reason);
  expect(
    _near(actual!, expected, tolerance),
    isTrue,
    reason: '$reason: expected ~$expected, got $actual',
  );
}

void main() {
  tearDown(() => ludoAutomationEnabledOverride = null);

  for (final diamond in [false, true]) {
    for (final local in LudoColor.values) {
      final shape = diamond ? 'diamond' : 'square';

      testWidgets('vs computer, $shape, local ${local.name}: the local yard is '
          'rendered bottom-left and every yard, pod, glow and token agrees', (
        tester,
      ) async {
        final colors = _colorsWithLocalFirst(local);
        final turns = _turnsToBottomLeft(local, diamond);
        final shotKey = await _pumpVsComputer(
          tester,
          colors: colors,
          diamond: diamond,
          state: _stateWith(colors),
        );
        final game = _gameOf(tester);
        expect(game.view.quarterTurns, turns);
        expect(game.view.diamond, diamond);
        final board = _boardRect(tester);
        final shot = await _capture(tester, shotKey);

        for (final color in LudoColor.values) {
          final unturned = _unturnedYard[color]!;
          final center = _turnPoint(unturned.$1, unturned.$2, turns, diamond);
          // Four points in the yard's coloured frame (2.5 cells from the
          // yard center along its own axes), wherever the turn puts them.
          for (final axis in const [
            (1.0, 0.0),
            (-1.0, 0.0),
            (0.0, 1.0),
            (0.0, -1.0),
          ]) {
            final (vx, vy) = _turnVector(
              axis.$1 * 2.5 / 15,
              axis.$2 * 2.5 / 15,
              turns,
              diamond,
            );
            final pixel = shot.at(
              board.left + (center.$1 + vx) * board.width,
              board.top + (center.$2 + vy) * board.width,
            );
            expect(
              _nearestSeatColor(pixel),
              color,
              reason:
                  '${color.name} yard frame near $center (axis $axis) should '
                  'be ${color.name}, pixel $pixel',
            );
          }

          // The pod in that yard's corner belongs to that seat. (Only the
          // Corner Pods layout is asserted: a diamond layout owns its own
          // chrome; the corner mapping itself is covered in
          // `ludo_board_view_test.dart`.)
          if (!diamond) {
            final seat = colors.indexOf(color);
            final pod = _podAt(tester, _cornerAt(center, diamond)).data;
            expect(pod.color, color);
            expect(pod.name, seat == 0 ? 'You' : 'Bot $seat');
            expect(pod.avatarId, '${color.name}-face');
            expect(pod.isLocal, seat == 0);
            expect(pod.isActive, seat == 0);
          }
        }

        if (!diamond) {
          // The local seat's pod really is the bottom-left one, left of
          // the board's middle and below the board.
          final localPod = tester.getRect(
            find.byKey(const ValueKey('seat-pod-bottomLeft')),
          );
          expect(localPod.center.dx, lessThan(board.center.dx));
          expect(localPod.top, greaterThanOrEqualTo(board.bottom - 1));
          expect(_podAt(tester, 'bottomLeft').data.color, local);
          expect(_podAt(tester, 'bottomLeft').data.name, 'You');
        }

        // The turn glow (seat 0 is up) is drawn around the local yard.
        final unturnedLocal = _unturnedYard[local]!;
        final localYard = _turnPoint(
          unturnedLocal.$1,
          unturnedLocal.$2,
          turns,
          diamond,
        );
        game.turnHighlight.updateActiveColor(null);
        final withoutGlow = await _capture(tester, shotKey);
        // The glow hugs the yard but is clipped by the board edge the yard
        // touches, which biases its centroid inward; it must still be
        // nearer the local yard than any other yard.
        final glow = _changedCentroid(shot, withoutGlow, board);
        expect(glow, isNotNull, reason: 'turn glow must be drawn');
        double gap((double, double) a, (double, double) b) =>
            math.sqrt(math.pow(a.$1 - b.$1, 2) + math.pow(a.$2 - b.$2, 2));
        for (final other in LudoColor.values.where((c) => c != local)) {
          final otherYard = _turnPoint(
            _unturnedYard[other]!.$1,
            _unturnedYard[other]!.$2,
            turns,
            diamond,
          );
          expect(
            gap(glow!, localYard),
            lessThan(gap(glow, otherYard)),
            reason:
                'turn glow $glow belongs to ${local.name}, not ${other.name}',
          );
        }

        // Yard tokens are drawn where their cells are rendered: tap each
        // local token at the independently computed spot.
        final taps = <(LudoColor, int)>[];
        game.onTokenTap = (color, id) => taps.add((color, id));
        final placements = LudoGame.placementsFor(game.matchState!);
        for (final placement in placements.where(
          (p) => p.color == local || p.color == colors[2],
        )) {
          final spot = _turnPoint(
            _cellFraction(placement.cell).$1,
            _cellFraction(placement.cell).$2,
            turns,
            diamond,
          );
          await tester.tapAt(_global(board, spot));
          await tester.pump(const Duration(milliseconds: 20));
          expect(taps.last, (
            placement.color,
            placement.tokenId,
          ), reason: 'tap on ${placement.color.name} ${placement.tokenId}');
        }
        // Let the gesture recognizers' timers expire before teardown.
        await tester.pump(const Duration(seconds: 1));
        await tester.pumpWidget(const SizedBox());
      });

      testWidgets('vs computer, $shape, local ${local.name}: the legal-move '
          'ring is drawn on the rendered token', (tester) async {
        final colors = _colorsWithLocalFirst(local);
        final turns = _turnsToBottomLeft(local, diamond);
        // Roll 3: only token 0 (on the track) can move.
        final moving = _stateWith(
          colors,
          phase: LudoMatchPhase.awaitingMove,
          roll: 3,
          seat0Tokens: const [10, -1, -1, -1],
        );
        final shotKey = await _pumpVsComputer(
          tester,
          colors: colors,
          diamond: diamond,
          state: moving,
        );
        final game = _gameOf(tester);
        final board = _boardRect(tester);
        final withRing = await _capture(tester, shotKey);
        game.legalMoveHighlight.updateFromState(null);
        final withoutRing = await _capture(tester, shotKey);

        final cell = LudoGame.placementsFor(moving)
            .firstWhere((p) => p.color == local && p.tokenId == 0)
            .cell;
        final fraction = _cellFraction(cell);
        _expectNearPoint(
          _changedCentroid(withRing, withoutRing, board),
          _turnPoint(fraction.$1, fraction.$2, turns, diamond),
          tolerance: 0.02,
          reason: 'legal-move ring for ${local.name} token 0',
        );
        await tester.pumpWidget(const SizedBox());
      });
    }
  }

  testWidgets('the real vs-computer setup (human seat 0 = red) puts red '
      'bottom-left, green top-left, yellow top-right, blue bottom-right', (
    tester,
  ) async {
    final colors = LudoColor.values;
    final shotKey = await _pumpVsComputer(
      tester,
      colors: colors,
      diamond: false,
      state: _stateWith(colors),
    );
    final board = _boardRect(tester);
    final shot = await _capture(tester, shotKey);
    final expected = {
      (0.2, 0.8): LudoColor.red,
      (0.2, 0.2): LudoColor.green,
      (0.8, 0.2): LudoColor.yellow,
      (0.8, 0.8): LudoColor.blue,
    };
    for (final entry in expected.entries) {
      final pixel = shot.at(
        board.left + (entry.key.$1 + 2.5 / 15) * board.width,
        board.top + entry.key.$2 * board.width,
      );
      expect(_nearestSeatColor(pixel), entry.value);
    }
    expect(_podAt(tester, 'bottomLeft').data.name, 'You');
    expect(_podAt(tester, 'bottomLeft').data.color, LudoColor.red);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('pass and play never rotates: red top-left, pods unchanged', (
    tester,
  ) async {
    const colors = LudoColor.values;
    _useCrispPhone(tester);
    final shotKey = GlobalKey();
    await tester.pumpWidget(
      RepaintBoundary(
        key: shotKey,
        child: MaterialApp(
          home: GameBoardScreen(
            config: const LudoLocalMatchConfig(
              ruleset: LudoRuleset.classic,
              isComputerMatch: false,
              seats: [
                LudoSeatConfig(color: LudoColor.red, isBot: false),
                LudoSeatConfig(color: LudoColor.green, isBot: false),
                LudoSeatConfig(color: LudoColor.yellow, isBot: false),
                LudoSeatConfig(color: LudoColor.blue, isBot: false),
              ],
            ),
            seatIdentities: _identities(colors),
            soundSettings: LudoSoundSettings(),
            diceSeed: 1,
            reducedMotion: ReducedMotionSetting(enabled: true),
          ),
        ),
      ),
    );
    await _pumpFrames(tester);
    final board = _boardRect(tester);
    final shot = await _capture(tester, shotKey);
    expect(_gameOf(tester).view.isIdentity, isTrue);
    for (final entry in _unturnedYard.entries) {
      final pixel = shot.at(
        board.left + (entry.value.$1 + 2.5 / 15) * board.width,
        board.top + entry.value.$2 * board.width,
      );
      expect(_nearestSeatColor(pixel), entry.key);
      expect(
        _podAt(tester, _cornerAt(entry.value, false)).data.color,
        entry.key,
      );
    }
    await tester.pumpWidget(const SizedBox());
  });

  // -------------------------------------------------------------------------
  // Online boards: the automation hit targets sit on the rendered tokens.
  // -------------------------------------------------------------------------
  for (final diamond in [false, true]) {
    for (final local in LudoColor.values) {
      final shape = diamond ? 'diamond' : 'square';
      testWidgets('online, $shape, local ${local.name}: hit targets are on '
          'the rendered yard tokens and a tap sends the right token', (
        tester,
      ) async {
        final seat = LudoColor.values.indexOf(local);
        final turns = _turnsToBottomLeft(local, diamond);
        _useCrispPhone(tester);
        final transport = _ScriptedTransport();
        final source = _FakeSource();
        final stateWire = _onlineStateWire(currentSeat: seat);
        final session = LudoOnlineMatchSession(
          gateway: LudoGateway(
            config: LudoNetworkConfig(
              apiBaseUri: Uri.parse('https://api.example.test/'),
              environment: 'debug',
            ),
            transport: transport,
          ),
          matchId: 'match-1',
          gameToken: 'token',
          localSeat: seat,
          stateSource: source,
        );
        final layout = LudoBoardLayoutSetting(
          layout: diamond
              ? LudoBoardLayout.astralDiamond
              : LudoBoardLayout.cornerPods,
        );
        await tester.pumpWidget(
          MaterialApp(
            home: GameBoardScreen(
              config: _vsComputer(LudoColor.values),
              seatIdentities: _identities(LudoColor.values),
              soundSettings: LudoSoundSettings(),
              reducedMotion: ReducedMotionSetting(enabled: true),
              initialState: ludoEngineStateFromWire(
                wire.LudoMatchState.fromWire(stateWire),
              ),
              onlineMatch: session,
              onlineVariant: LudoMatchVariant.online,
              boardLayout: layout,
            ),
          ),
        );
        await _pumpFrames(tester);
        source.emit(_view(stateWire));
        await _pumpFrames(tester);

        expect(_gameOf(tester).view.quarterTurns, turns);
        final board = _boardRect(tester);
        final placements = LudoGame.placementsFor(_gameOf(tester).matchState!);
        for (final placement in placements.where((p) => p.color == local)) {
          final spot = _global(
            board,
            _turnPoint(
              _cellFraction(placement.cell).$1,
              _cellFraction(placement.cell).$2,
              turns,
              diamond,
            ),
          );
          final target = find.byKey(
            ValueKey('token-hit-${local.name}-${placement.tokenId}'),
          );
          expect(target, findsOneWidget);
          final center = tester.getCenter(target);
          expect(
            (center - spot).distance,
            lessThan(1.5),
            reason: 'hit target of ${local.name} ${placement.tokenId}',
          );
        }

        // Tap token 2 (a yard token the six lets out): that exact token id
        // is what goes to the server.
        final tapTarget = find.byKey(ValueKey('token-hit-${local.name}-2'));
        final moved = _onlineStateWire(
          currentSeat: (seat + 1) % 4,
          phase: 'awaiting_roll',
          second: 2,
          path: {
            seat: const [-1, -1, 0, -1],
          },
        );
        transport.handler = (_) async =>
            jsonResponse({'match_state': moved, 'idempotent': false});
        source.refreshView = _view(moved);
        await tester.tap(tapTarget);
        await _pumpFrames(tester);
        expect(transport.requests.last.body['type'], 'move_token');
        expect(transport.requests.last.body['token_id'], 2);
        await tester.pumpWidget(const SizedBox());
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Online scaffolding (a scripted transport and a fake state source).
// ---------------------------------------------------------------------------

String _ts(int second) =>
    '2026-01-01T00:00:${second.toString().padLeft(2, '0')}.000Z';

/// A classic 4-seat wire state: every seat's tokens are in the yard (or at
/// [path]'s positions) and [currentSeat] holds a pending 6.
Map<String, Object?> _onlineStateWire({
  required int currentSeat,
  String phase = 'awaiting_move',
  int second = 1,
  Map<int, List<int>> path = const {},
}) => {
  'match_id': 'match-1',
  'environment': 'debug',
  'mode': 'classic',
  'status': 'active',
  'players': [
    for (var seat = 0; seat < 4; seat++)
      {
        'seat': seat,
        'subject': 'p$seat',
        'color': LudoColor.values[seat].name,
        'tokens': [
          for (var id = 0; id < 4; id++)
            {
              'id': id,
              'path_position': (path[seat] ?? const [-1, -1, -1, -1])[id],
            },
        ],
        'capture_count': 0,
      },
  ],
  'current_player_index': currentSeat,
  'phase': phase,
  'current_roll': phase == 'awaiting_move' ? 6 : null,
  'consecutive_sixes': 0,
  'winner_order': const <int>[],
  'deadline_at': null,
  'updated_at': _ts(second),
};

LudoMatchView _view(Map<String, Object?> state) => LudoMatchView.fromWire({
  'match_id': 'match-1',
  'environment': 'debug',
  'match_state': state,
  'recent_events': const <Object?>[],
  'published_at': _ts(59),
});

final class _ScriptedTransport implements LudoHttpTransport {
  final requests = <({String key, Map<String, Object?> body})>[];
  Future<LudoHttpResponse> Function(Map<String, Object?> body)? handler;

  @override
  Future<LudoHttpResponse> send({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    required Object? body,
    required Duration timeout,
    required int maxRequestBytes,
    required int maxResponseBytes,
  }) {
    final key = ludoRequestKey(method, uri);
    final map = (body as Map?)?.cast<String, Object?>() ?? {};
    requests.add((key: key, body: map));
    final run = handler;
    if (run == null) throw StateError('No handler for $key');
    return run(map);
  }
}

final class _FakeSource
    implements LudoMatchStateSource, LudoMatchPermanentFailureSource {
  final _states = StreamController<LudoMatchView>.broadcast();
  final _connected = StreamController<bool>.broadcast();
  final _permanent = StreamController<LudoApiException>.broadcast();

  LudoMatchView? refreshView;

  @override
  Stream<LudoApiException> get permanentFailures => _permanent.stream;

  @override
  Stream<LudoMatchView> get states => _states.stream;

  @override
  Stream<bool> get connected => _connected.stream;

  void emit(LudoMatchView view) => _states.add(view);

  @override
  Future<LudoMatchView> refresh() async {
    final view = refreshView;
    if (view == null) throw StateError('refreshView not set');
    return view;
  }

  @override
  void dispose() {
    unawaited(_states.close());
    unawaited(_connected.close());
    unawaited(_permanent.close());
  }
}
