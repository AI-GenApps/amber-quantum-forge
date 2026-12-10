/// The vortexTabletop board skin, in its own file so it can be restyled without
/// touching any shared skin definitions.
library;

import 'package:flutter/painting.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../ludo_board_skin.dart';

/// Vortex Tabletop: a sculpted midnight-and-gold slab with a bevelled,
/// raised 2.5D feel, deep-blue track, tinted yards with dashed pockets and crystal bell
/// pawns on gold pedestals.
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
    cornerRadiusFraction: 0.078,
    // A bright seat-colored frame around a dark panel that is tinted with
    // the seat's own color (never a fixed black).
    panelColor: Color(0xFF030914),
    panelSeatMix: 0.27,
    panelRadiusFraction: 0.078,
    panelInsetFraction: 0.09,
    panelBorder: Color(0x8CFFFFFF),
    panelBorderSeatMix: 1,
    panelBorderFraction: 0.009,
    // Dashed pockets in the seat color over a slightly lighter glass fill.
    pocket: LudoYardPocket.dashedRing,
    slotColor: Color(0xFF030914),
    slotSeatMix: 0.36,
    slotRim: Color(0xB3FFFFFF),
    slotRimSeatMix: 1,
    slotRimFraction: 0.09,
    slotDiameterFraction: 1.46,
    slotSpread: 0.74,
    border: Color(0xE6FFFFFF),
    borderSeatMix: 1,
    borderFraction: 0.012,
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
    shape: LudoTokenShape.bellPawn,
    lighten: 0.35,
    darken: 0.2,
    outlineColor: Color(0xE6FFFFFF),
    outlineFraction: 0.05,
    shadowColor: Color(0x94030712),
    shadowBlur: 3,
    shine: Color(0xB3FFFFFF),
    pedestalColor: Color(0xFFF59E0B),
    glyphColor: Color(0xFFFEF08A),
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
  legalMoveRadiusFraction: 0.5,
);
