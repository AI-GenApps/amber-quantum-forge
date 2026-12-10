/// The orbitArena board skin, in its own file so it can be restyled without
/// touching any shared skin definitions.
library;

import 'package:flutter/painting.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../ludo_board_skin.dart';

/// Orbit Arena: a midnight-navy arena around a pale paper board, jewel
/// seat colors, gold accents and round, white-rimmed disc tokens.
/// Palette from `.cx-orbit` in the board-layouts `codex.html` mockup.
const LudoBoardSkin orbitArenaSkin = LudoBoardSkin(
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
    // Flat seat-colored quadrants; the board's rounded frame clips the
    // outer corners.
    panelColor: Color(0xFF101D35),
    // The inner panel is the arena navy at 24% over the seat color: a
    // slightly darker, muted version of the seat, never black.
    panelSeatMix: 0.76,
    panelRadiusFraction: 0.085,
    panelInsetFraction: 0.082,
    panelBorder: Color(0x55FFFFFF),
    panelBorderFraction: 0.009,
    // Soft, lighter translucent pockets with a faint rim.
    pocket: LudoYardPocket.soft,
    slotColor: Color(0x33FFFFFF),
    slotRim: Color(0x4DFFFFFF),
    slotRimFraction: 0.04,
    slotDiameterFraction: 1.28,
    slotSpread: 0.74,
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
    shape: LudoTokenShape.jewel,
    outlineColor: Color(0xFF17283D),
    outlineFraction: 0.08,
    shadowColor: Color(0x4D08162E),
    shadowBlur: 3,
    shine: Color(0x80FFFFFF),
    rimColor: Color(0xCCFFFFFF),
    glyphColor: Color(0xFFFFF8E6),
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
  legalMoveRadiusFraction: 0.6,
);
