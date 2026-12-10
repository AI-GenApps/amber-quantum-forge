/// The astralDiamond board skin, in its own file so it can be restyled without
/// touching any shared skin definitions.
library;

import 'package:flutter/painting.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../ludo_board_skin.dart';

/// Astral Diamond: a starlight-porcelain board in a gold-trimmed navy
/// bezel with gem-like faceted tokens. Palette from the second direction
/// of the board-layouts `agy.html`.
const LudoBoardSkin astralDiamondSkin = LudoBoardSkin(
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
