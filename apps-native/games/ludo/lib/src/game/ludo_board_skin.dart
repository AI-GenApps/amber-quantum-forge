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

  /// Orbit Arena: a midnight-navy arena around a pale paper board, jewel
  /// seat colors, gold accents and round, white-rimmed disc tokens.
  /// Palette from `.cx-orbit` in the board-layouts `codex.html` mockup.
  static const LudoBoardSkin orbitArena = LudoBoardSkin(
    name: 'orbitArena',
    canvasBackground: Color(0xFF101D35),
    boardBackground: Color(0xFFE7EAF0),
    seats: {
      LudoColor.red: LudoSeatStyle(
        base: Color(0xFFEE6674),
        light: Color(0xFFFFA2AB),
        dark: Color(0xFFB8434F),
        accent: Color(0xFFF7D078),
      ),
      LudoColor.green: LudoSeatStyle(
        base: Color(0xFF42BD94),
        light: Color(0xFF86E3C4),
        dark: Color(0xFF2A8A68),
        accent: Color(0xFFF7D078),
      ),
      LudoColor.yellow: LudoSeatStyle(
        base: Color(0xFFEDBF50),
        light: Color(0xFFFBE08F),
        dark: Color(0xFFB88A22),
        accent: Color(0xFFF7D078),
      ),
      LudoColor.blue: LudoSeatStyle(
        base: Color(0xFF638EE3),
        light: Color(0xFF9DBBF5),
        dark: Color(0xFF3F64B4),
        accent: Color(0xFFF7D078),
      ),
    },
    track: LudoTrackStyle(
      fill: Color(0xFFE7EAF0),
      safeFill: Color(0xFFFFF8DD),
      border: Color(0xFFA9B4C3),
      borderWidth: 0.65,
      startAlpha: 1,
      starColor: Color(0xFF84744D),
      starFill: Color(0xFFFFF8DD),
      starStrokeFraction: 0.05,
    ),
    lane: LudoLaneStyle(
      alpha: 0.62,
      border: Color(0x66A9B4C3),
      borderWidth: 0.65,
      arrowFill: Color(0xFFFFFFFF),
      arrowOutline: Color(0x66101D35),
    ),
    yard: LudoYardStyle(
      cornerRadiusFraction: 0.05,
      panelColor: Color(0xFF101D35),
      panelSeatMix: 0.12,
      panelRadiusFraction: 0.06,
      panelBorder: Color(0x55FFFFFF),
      slotColor: Color(0xFFFFFFFF),
      slotSeatMix: 0.78,
      slotRim: Color(0x55FFFFFF),
      slotRimFraction: 0.1,
    ),
    frame: LudoFrameStyle(
      color: Color(0xFF52647B),
      widthFraction: 0.016,
      radiusFraction: 0.046,
    ),
    center: LudoCenterStyle(
      triangleStroke: Color(0xFFE7EAF0),
      triangleStrokeFraction: 0.003,
    ),
    token: LudoTokenStyle(
      shape: LudoTokenShape.disc,
      outlineColor: Color(0xFF17283D),
      outlineFraction: 0.07,
      shadowColor: Color(0x4D08162E),
      shadowBlur: 3,
      shine: Color(0x66FFFFFF),
      rimColor: Color(0xCCFFFFFF),
    ),
    dice: LudoDiceStyle(
      bodyTop: Color(0xFFFFF8E7),
      bodyBottom: Color(0xFFF2E6C8),
      border: Color(0xFFB98B42),
      innerBorder: Color(0xFFF7D078),
      pip: Color(0xFF27374C),
      shadow: Color(0x55071326),
    ),
    legalMoveColor: Color(0xFFFFE19A),
    legalMoveGlow: Color(0x66F7D078),
    legalMoveRadiusFraction: 0.58,
  );

  /// Vortex Tabletop: a sculpted midnight-and-gold slab with a bevelled,
  /// raised 2.5D feel, deep-blue track and bright gold-rimmed pin tokens.
  /// Palette from the first direction of the board-layouts `agy.html`.
  static const LudoBoardSkin vortexTabletop = LudoBoardSkin(
    name: 'vortexTabletop',
    canvasBackground: Color(0xFF040B20),
    boardBackground: Color(0xFF0E1E4A),
    seats: {
      LudoColor.red: LudoSeatStyle(
        base: Color(0xFFE11D48),
        light: Color(0xFFFF8FA3),
        dark: Color(0xFF881337),
        accent: Color(0xFFFDE047),
      ),
      LudoColor.green: LudoSeatStyle(
        base: Color(0xFF16A34A),
        light: Color(0xFF86EFAC),
        dark: Color(0xFF064E3B),
        accent: Color(0xFFFDE047),
      ),
      LudoColor.yellow: LudoSeatStyle(
        base: Color(0xFFCA8A04),
        light: Color(0xFFFEF08A),
        dark: Color(0xFF78350F),
        accent: Color(0xFFFDE047),
      ),
      LudoColor.blue: LudoSeatStyle(
        base: Color(0xFF2563EB),
        light: Color(0xFF93C5FD),
        dark: Color(0xFF1E3A8A),
        accent: Color(0xFFFDE047),
      ),
    },
    track: LudoTrackStyle(
      fill: Color(0xFF13285F),
      altFill: Color(0xFF193375),
      safeFill: Color(0xFF3A3F6E),
      border: Color(0xFF2C4D96),
      startAlpha: 1,
      starColor: Color(0xFFFEF08A),
      starFill: Color(0xFFFBBF24),
      starStrokeFraction: 0.05,
    ),
    lane: LudoLaneStyle(
      alpha: 0.88,
      border: Color(0x402C4D96),
      arrowFill: Color(0xFFFEF9C3),
      arrowOutline: Color(0x66040B20),
    ),
    yard: LudoYardStyle(
      gradient: true,
      cornerRadiusFraction: 0.05,
      panelColor: Color(0xFF060E26),
      panelSeatMix: 0.2,
      panelRadiusFraction: 0.05,
      panelBorder: Color(0x66FDE047),
      slotColor: Color(0xFF0A173B),
      slotSeatMix: 0.3,
      slotRim: Color(0xFFFDE047),
      slotRimSeatMix: 0.35,
      slotRimFraction: 0.1,
      border: Color(0x99FEF08A),
    ),
    frame: LudoFrameStyle(
      color: Color(0xFFEAB308),
      widthFraction: 0.014,
      radiusFraction: 0.04,
      highlight: Color(0x99FEF08A),
      lowlight: Color(0xB3040B20),
    ),
    center: LudoCenterStyle(
      triangleStroke: Color(0xFF0F172A),
      triangleStrokeFraction: 0.004,
      hubInner: Color(0xFFFEF08A),
      hubOuter: Color(0xFF1E3A8A),
      hubRing: Color(0xFFFEF08A),
      hubRadiusFraction: 0.62,
    ),
    token: LudoTokenStyle(
      shape: LudoTokenShape.pin,
      lighten: 0.35,
      darken: 0.2,
      outlineColor: Color(0xFF0A173B),
      outlineFraction: 0.06,
      shadowColor: Color(0x99030712),
      shadowBlur: 5,
      shine: Color(0xB3FFFFFF),
      rimColor: Color(0xFFFEF08A),
    ),
    dice: LudoDiceStyle(
      bodyTop: Color(0xFFFFFDF5),
      bodyBottom: Color(0xFFFDE68A),
      border: Color(0xFFB45309),
      innerBorder: Color(0xFFFDE047),
      pip: Color(0xFF0A173B),
      shadow: Color(0x99030712),
    ),
    legalMoveColor: Color(0xFFFDE047),
    legalMoveGlow: Color(0x66FDE047),
  );

  /// Astral Diamond: a starlight-porcelain board in a gold-trimmed navy
  /// bezel with gem-like faceted tokens. Palette from the second direction
  /// of the board-layouts `agy.html`.
  static const LudoBoardSkin astralDiamond = LudoBoardSkin(
    name: 'astralDiamond',
    canvasBackground: Color(0xFF071237),
    boardBackground: Color(0xFFF1F5FF),
    seats: {
      LudoColor.red: LudoSeatStyle(
        base: Color(0xFFE11D48),
        light: Color(0xFFFB7185),
        dark: Color(0xFFBE123C),
        accent: Color(0xFFFDA4AF),
      ),
      LudoColor.green: LudoSeatStyle(
        base: Color(0xFF16A34A),
        light: Color(0xFF4ADE80),
        dark: Color(0xFF15803D),
        accent: Color(0xFFBBF7D0),
      ),
      LudoColor.yellow: LudoSeatStyle(
        base: Color(0xFFCA8A04),
        light: Color(0xFFFACC15),
        dark: Color(0xFFB45309),
        accent: Color(0xFFFEF9C3),
      ),
      LudoColor.blue: LudoSeatStyle(
        base: Color(0xFF2563EB),
        light: Color(0xFF60A5FA),
        dark: Color(0xFF1D4ED8),
        accent: Color(0xFFDBEAFE),
      ),
    },
    track: LudoTrackStyle(
      fill: Color(0xFFF1F5FF),
      altFill: Color(0xFFE2EBFF),
      safeFill: Color(0xFFFEF3C7),
      border: Color(0xFFB8C9EC),
      borderWidth: 0.75,
      startAlpha: 1,
      starColor: Color(0xFFFEF08A),
      starFill: Color(0xFFF59E0B),
      starStrokeFraction: 0.05,
    ),
    lane: LudoLaneStyle(
      alpha: 0.9,
      border: Color(0x55B8C9EC),
      borderWidth: 0.75,
      arrowFill: Color(0xFFFFFFFF),
      arrowOutline: Color(0x660B1B4A),
    ),
    yard: LudoYardStyle(
      gradient: true,
      cornerRadiusFraction: 0.1,
      panelColor: Color(0xFF050B24),
      panelSeatMix: 0.18,
      panelRadiusFraction: 0.09,
      panelBorder: Color(0x8CFFFFFF),
      slotColor: Color(0xFF050B24),
      slotSeatMix: 0.34,
      slotRim: Color(0xFFFFFFFF),
      slotRimSeatMix: 0.4,
      slotRimFraction: 0.1,
      border: Color(0xCCFFFFFF),
      borderFraction: 0.014,
    ),
    frame: LudoFrameStyle(
      color: Color(0xFFFBBF24),
      widthFraction: 0.016,
      radiusFraction: 0.05,
      highlight: Color(0x99FEF08A),
    ),
    center: LudoCenterStyle(
      triangleStroke: Color(0xFF0F172A),
      triangleStrokeFraction: 0.003,
      hubInner: Color(0xFFFFFFFF),
      hubOuter: Color(0xFF1E3A8A),
      hubRing: Color(0xFFFBBF24),
      hubRadiusFraction: 0.6,
    ),
    token: LudoTokenStyle(
      shape: LudoTokenShape.gem,
      lighten: 0.4,
      darken: 0.25,
      outlineFraction: 0.05,
      shadowColor: Color(0x73020617),
      shadowBlur: 3,
      shine: Color(0xCCFFFFFF),
      rimColor: Color(0xCCFFFFFF),
    ),
    dice: LudoDiceStyle(
      bodyTop: Color(0xFFFFFFFF),
      bodyBottom: Color(0xFFCBD5E1),
      border: Color(0xFFD97706),
      innerBorder: Color(0xFFFBBF24),
      pip: Color(0xFF1E3A8A),
      shadow: Color(0x80020617),
    ),
    legalMoveColor: Color(0xFFFBBF24),
    legalMoveGlow: Color(0x66FBBF24),
    legalMoveRadiusFraction: 0.58,
  );
}
