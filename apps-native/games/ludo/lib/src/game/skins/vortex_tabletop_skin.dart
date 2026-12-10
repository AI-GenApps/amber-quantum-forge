/// The vortexTabletop board skin, in its own file so it can be restyled without
/// touching any shared skin definitions.
library;

import 'package:flutter/painting.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../ludo_board_skin.dart';

/// Vortex Tabletop: a sculpted midnight-and-gold slab with a bevelled,
/// raised 2.5D feel, deep-blue track and bright gold-rimmed pin tokens.
/// Palette from the first direction of the board-layouts `agy.html`.
const LudoBoardSkin vortexTabletopSkin = LudoBoardSkin(
  name: 'vortexTabletop',
  canvasBackground: Color(0xFF040B20),
  boardBackground: Color(0xFF0E1E4A),
  seats: {
    LudoColor.red: LudoSeatStyle(
      base: Color(0xFFE11D48),
      light: Color(0xFFFB5C7C),
      dark: Color(0xFF881337),
      accent: Color(0xFFFDE047),
    ),
    LudoColor.green: LudoSeatStyle(
      base: Color(0xFF16A34A),
      light: Color(0xFF4ADE80),
      dark: Color(0xFF064E3B),
      accent: Color(0xFFFDE047),
    ),
    LudoColor.yellow: LudoSeatStyle(
      base: Color(0xFFCA8A04),
      light: Color(0xFFFACC15),
      dark: Color(0xFF78350F),
      accent: Color(0xFFFDE047),
    ),
    LudoColor.blue: LudoSeatStyle(
      base: Color(0xFF2563EB),
      light: Color(0xFF60A5FA),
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
    // An empty seat sinks into low-contrast midnight glass.
    dimmedColor: Color(0xFF0B1636),
    dimmedMix: 0.88,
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
