/// The cornerPods board skin, in its own file so it can be restyled without
/// touching any shared skin definitions (and so `LudoBoardSkin.classic`
/// stays exactly as it shipped).
library;

import 'package:flutter/painting.dart';
import 'package:ludo_rules/ludo_rules.dart' show LudoColor;

import '../ludo_board_skin.dart';

/// Corner Pods: a clean, friendly board. Solid rounded-square yards with a
/// white inner panel holding four coloured ring pockets, white rounded
/// track cells with small lavender stars, solid coloured home lanes and
/// flat coin tokens (white ring, coloured face, white centre dot). Palette
/// and proportions from `template.html` in the board-layouts mockups.
const LudoBoardSkin cornerPodsSkin = LudoBoardSkin(
  name: 'cornerPods',
  canvasBackground: Color(0xFF0A1238),
  boardBackground: Color(0xFFDFE4F7),
  seats: {
    LudoColor.red: LudoSeatStyle(
      base: Color(0xFFE8413A),
      light: Color(0xFFF2766F),
      dark: Color(0xFFB92D27),
    ),
    LudoColor.green: LudoSeatStyle(
      base: Color(0xFF1FA463),
      light: Color(0xFF55C68C),
      dark: Color(0xFF167A49),
    ),
    LudoColor.yellow: LudoSeatStyle(
      base: Color(0xFFF5C23A),
      light: Color(0xFFFAD974),
      dark: Color(0xFFC79612),
    ),
    LudoColor.blue: LudoSeatStyle(
      base: Color(0xFF2F6FE4),
      light: Color(0xFF6E9AEE),
      dark: Color(0xFF214FAA),
    ),
  },
  track: LudoTrackStyle(
    fill: Color(0xFFF4F6FF),
    safeFill: Color(0xFFF4F6FF),
    border: Color(0xFFDFE4F7),
    borderWidth: 1.4,
    startAlpha: 1,
    starColor: Color(0xFF9AA6D6),
    starFill: Color(0xFF9AA6D6),
    starStrokeFraction: 0.01,
    startStarColor: Color(0xE6FFFFFF),
    cellRadiusFraction: 0.18,
  ),
  lane: LudoLaneStyle(
    alpha: 1,
    border: Color(0xFFDFE4F7),
    borderWidth: 1.4,
    // The mockup draws no entry arrow on the lanes.
    arrowFill: Color(0x00000000),
    arrowOutline: Color(0x00000000),
    cellRadiusFraction: 0.18,
    // The lanes end at the finish triangles.
    paintFinalCell: false,
  ),
  yard: LudoYardStyle(
    cornerRadiusFraction: 0.15,
    panelColor: Color(0xFFFFFFFF),
    panelRadiusFraction: 0.117,
    pocket: LudoYardPocket.ring,
    // The ring is the seat color at 45% over the white panel.
    slotRim: Color(0xFFFFFFFF),
    slotRimSeatMix: 0.45,
    slotRimFraction: 0.23,
    slotDiameterFraction: 1.24,
    slotSpread: 0.74,
    dimmedColor: Color(0xFFC9CFE6),
    dimmedMix: 0.9,
  ),
  frame: LudoFrameStyle(
    color: Color(0xFF3B3F66),
    widthFraction: 0.014,
    radiusFraction: 0.055,
  ),
  token: LudoTokenStyle(
    shape: LudoTokenShape.ringDisc,
    outlineColor: Color(0xFFFFFFFF),
    outlineFraction: 0.11,
    shadowColor: Color(0x40000000),
    shadowBlur: 2,
    shine: Color(0x99FFFFFF),
  ),
  dice: LudoDiceStyle(
    bodyTop: Color(0xFFFFFFFF),
    bodyBottom: Color(0xFFE4E8F5),
    border: Color(0xFFC9CFE6),
    innerBorder: Color(0xFFFFFFFF),
    pip: Color(0xFFE8413A),
    shadow: Color(0x55101840),
  ),
  legalMoveColor: Color(0xFFFFC83D),
  legalMoveGlow: Color(0x66FFC83D),
  legalMoveRadiusFraction: 0.6,
);
