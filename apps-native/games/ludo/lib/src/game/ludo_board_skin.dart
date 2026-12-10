/// A complete, swappable visual style for the Flame board, tokens and dice.
///
/// [LudoBoardSkin.classic] reproduces the look the game shipped with (the
/// existing goldens pin it); the other skins restyle everything the board,
/// token and dice painters used to hard-code: seat palettes, track and lane
/// cells, yards, frame, center, token silhouette and die face.
///
/// Orientation is a separate concern and lives in [LudoBoardView]; both are
/// re-exported here so one import covers the whole board look.
library;

import 'package:flutter/foundation.dart' show immutable;
import 'package:flutter/painting.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../theme/ludo_theme_tokens.dart';
import 'ludo_skin_styles.dart';
import 'skins/astral_diamond_skin.dart';
import 'skins/corner_pods_skin.dart';
import 'skins/orbit_arena_skin.dart';
import 'skins/vortex_tabletop_skin.dart';

export 'ludo_board_view.dart';
export 'ludo_skin_styles.dart';

/// An immutable bundle of every style the board, token and dice painters
/// consume.
@immutable
class LudoBoardSkin {
  const LudoBoardSkin({
    required this.name,
    required this.seats,
    this.canvasBackground = const Color(0xFF2E7D32),
    this.boardBackground = const Color(0xFFF5F5F0),
    this.track = const LudoTrackStyle(),
    this.lane = const LudoLaneStyle(),
    this.yard = const LudoYardStyle(),
    this.frame = const LudoFrameStyle(),
    this.center = const LudoCenterStyle(),
    this.token = const LudoTokenStyle(),
    this.dice = const LudoDiceStyle(),
    this.legalMoveColor = const Color(0xFF00E5FF),
    this.legalMoveGlow = const Color(0x5500E5FF),
    this.legalMoveRadiusFraction = 0.46,
  });

  /// A stable identifier (also handy in test failure messages).
  final String name;

  /// Color drawn behind the board (visible around a diamond board, or in
  /// the margin of a non-square canvas).
  final Color canvasBackground;

  /// Color the board square is filled with before any cell is drawn.
  final Color boardBackground;

  final Map<LudoColor, LudoSeatStyle> seats;
  final LudoTrackStyle track;
  final LudoLaneStyle lane;
  final LudoYardStyle yard;
  final LudoFrameStyle frame;
  final LudoCenterStyle center;
  final LudoTokenStyle token;
  final LudoDiceStyle dice;

  /// Ring color (and its soft glow) around a token with a legal move.
  final Color legalMoveColor;
  final Color legalMoveGlow;

  /// Radius of that ring, in board cells (round tokens want a wider ring
  /// than the narrow classic pin).
  final double legalMoveRadiusFraction;

  /// [color]'s seat style.
  LudoSeatStyle seat(LudoColor color) => seats[color]!;

  /// [color]'s signature fill.
  Color baseOf(LudoColor color) => seats[color]!.base;

  /// Every skin the game ships, in picker order.
  static const List<LudoBoardSkin> all = [
    classic,
    cornerPods,
    orbitArena,
    vortexTabletop,
    astralDiamond,
  ];

  /// The original look: flat white board, saturated seat colors, glossy
  /// pin tokens, gold-bezeled die. Existing goldens depend on every field
  /// here keeping its default.
  static const LudoBoardSkin classic = LudoBoardSkin(
    name: 'classic',
    seats: {
      LudoColor.red: LudoSeatStyle(base: LudoThemeTokens.seatRed),
      LudoColor.green: LudoSeatStyle(base: LudoThemeTokens.seatGreen),
      LudoColor.yellow: LudoSeatStyle(base: LudoThemeTokens.seatYellow),
      LudoColor.blue: LudoSeatStyle(base: LudoThemeTokens.seatBlue),
    },
  );

  /// See `skins/corner_pods_skin.dart`.
  static const LudoBoardSkin cornerPods = cornerPodsSkin;

  /// See `skins/orbit_arena_skin.dart`.
  static const LudoBoardSkin orbitArena = orbitArenaSkin;

  /// See `skins/vortex_tabletop_skin.dart`.
  static const LudoBoardSkin vortexTabletop = vortexTabletopSkin;

  /// See `skins/astral_diamond_skin.dart`.
  static const LudoBoardSkin astralDiamond = astralDiamondSkin;
}
