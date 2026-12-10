/// The small immutable style records a [LudoBoardSkin] is composed of.
///
/// Every default here reproduces the original ("classic") hard-coded look
/// of the board, token and dice painters exactly, so a skin that only
/// overrides a few fields stays visually consistent with today's game.
/// Nothing here draws anything; see `ludo_board_component.dart`,
/// `ludo_token_component.dart` and `ludo_dice_component.dart` for the code
/// that consumes these records.
library;

import 'package:flutter/foundation.dart' show immutable;
import 'package:flutter/material.dart' show Colors;
import 'package:flutter/painting.dart';

import '../theme/ludo_theme_tokens.dart';

/// The silhouette a token is drawn with.
enum LudoTokenShape {
  /// The original glossy teardrop / map-marker pin.
  pin,

  /// A round glossy disc sitting on its cell.
  disc,

  /// A faceted, gem-like stone.
  gem,

  /// A flat coin: white (or [LudoTokenStyle.outlineColor]) ring, seat-colored
  /// face with a lighter arc and a bright center dot. No gloss, no pin.
  ringDisc,

  /// A jewel disc: seat-colored face inside a dark outline with a light
  /// bezel ring, a glossy highlight and an optional glyph at the center.
  jewel,

  /// A crystal "bell" pawn: a faceted cone with a pedestal base and a small
  /// gem on top.
  bellPawn,

  /// A glossy sphere with a specular highlight and an optional tilted
  /// orbit ring.
  orb,
}

/// How the four waiting-token pockets of a yard are drawn.
enum LudoYardPocket {
  /// The classic filled circle with a rim (see [LudoYardStyle.slotColor]).
  solid,

  /// A hollow ring in the seat color.
  ring,

  /// A dashed ring (optionally over a tinted fill).
  dashedRing,

  /// A soft filled circle with a faint rim and no stroke weight.
  soft,

  /// No pocket art at all.
  none,
}

/// One seat color's palette. [base] is the signature fill; [light], [dark]
/// and [accent] are optional hand-picked shades. When [light] / [dark] are
/// `null` the painters derive them from [base] (the classic behaviour).
@immutable
class LudoSeatStyle {
  const LudoSeatStyle({required this.base, this.light, this.dark, this.accent});

  /// The seat's signature color (yard fill, home lane, token body).
  final Color base;

  /// A lighter shade (gradient highlight); derived from [base] when `null`.
  final Color? light;

  /// A darker shade (gradient shadow / outline); derived when `null`.
  final Color? dark;

  /// An optional accent (rims, glows); falls back to [light] / [base].
  final Color? accent;

  /// [light] or a lightened [base].
  Color lightShade([double amount = 0.3]) => light ?? _shift(base, amount);

  /// [dark] or a darkened [base].
  Color darkShade([double amount = 0.25]) => dark ?? _shift(base, -amount);

  /// [accent] or [lightShade].
  Color accentShade() => accent ?? lightShade();

  static Color _shift(Color color, double amount) {
    final hsl = HSLColor.fromColor(color);
    return hsl
        .withLightness((hsl.lightness + amount).clamp(0.0, 1.0))
        .toColor();
  }
}

/// The shared 52-cell track: cell fills, borders and safe-cell stars.
@immutable
class LudoTrackStyle {
  const LudoTrackStyle({
    this.fill = const Color(0xFFFFFFFF),
    this.altFill,
    this.safeFill = const Color(0xFFFFF3C4),
    this.border = const Color(0xFFCFCFCF),
    this.borderWidth = 1,
    this.startAlpha = 0.55,
    this.starColor = LudoThemeTokens.goldDeep,
    this.starFill,
    this.starStrokeFraction = 0.07,
    this.cellRadiusFraction = 0,
    this.startStarColor,
  });

  final Color fill;

  /// Corner radius of a track cell as a fraction of its side (`0` = square).
  final double cellRadiusFraction;

  /// When non-`null`, cells with an odd `row + col` use this instead of
  /// [fill], giving a subtle checkered track.
  final Color? altFill;

  final Color safeFill;
  final Color border;
  final double borderWidth;

  /// Opacity of a color's start-square tint (`1.0` for solid squares).
  final double startAlpha;

  /// Safe-star outline (and fill, when [starFill] is set) colors.
  final Color starColor;

  /// When non-`null`, the color a star on a seat's own start square is
  /// drawn with (both outline and fill), so it stays legible on the
  /// seat-colored cell.
  final Color? startStarColor;
  final Color? starFill;

  /// Star outline width as a fraction of the star cell's side.
  final double starStrokeFraction;
}

/// The private six-cell home lanes. A `null` color falls back to the
/// classic translucent white / dark ink (not expressible as a const
/// `Color`, hence the nullable fields and resolving getters).
@immutable
class LudoLaneStyle {
  const LudoLaneStyle({
    this.alpha = 0.82,
    this.border,
    this.borderWidth = 1,
    this.arrowFill,
    this.arrowOutline,
    this.cellRadiusFraction = 0,
    this.paintFinalCell = true,
  });

  final double alpha;

  /// Whether the lane's last cell (the one inside the center square, under
  /// the finish triangle) is painted. A skin whose lanes end at the center
  /// triangle turns it off.
  final bool paintFinalCell;

  /// Corner radius of a lane cell as a fraction of its side (`0` = square).
  final double cellRadiusFraction;
  final Color? border;
  final double borderWidth;
  final Color? arrowFill;
  final Color? arrowOutline;

  /// Cell border: [border] or white at 50%.
  Color get borderColor => border ?? Colors.white.withValues(alpha: 0.5);

  /// Entry-arrow fill: [arrowFill] or white at 90%.
  Color get arrowFillColor => arrowFill ?? Colors.white.withValues(alpha: 0.9);

  /// Entry-arrow outline: [arrowOutline] or the ink color at 35%.
  Color get arrowOutlineColor =>
      arrowOutline ?? LudoThemeTokens.textOutline.withValues(alpha: 0.35);
}

/// The four 6x6 corner yards.
@immutable
class LudoYardStyle {
  const LudoYardStyle({
    this.gradient = false,
    this.cornerRadiusFraction = 0,
    this.panelColor = const Color(0xFFFFFFFF),
    this.panelSeatMix = 0,
    this.panelRadiusFraction = 0.02,
    this.panelBorder,
    this.slotColor,
    this.slotSeatMix = 0.2,
    this.slotRim = const Color(0xFFFFFFFF),
    this.slotRimSeatMix = 0,
    this.slotRimFraction = 0.14,
    this.border,
    this.borderFraction = 0.012,
    this.dimmedColor = const Color(0xFF9AA0A8),
    this.dimmedMix = 0.8,
    this.pocket = LudoYardPocket.solid,
    this.slotDiameterFraction = 1.1,
    this.slotSpread = 1,
    this.panelInsetFraction,
    this.panelBorderFraction = 0.008,
    this.panelBorderSeatMix = 0,
    this.borderSeatMix = 0,
    this.dashCount = 14,
  });

  /// Fill the yard with a diagonal light-to-dark seat gradient instead of
  /// the flat seat color.
  final bool gradient;

  /// Yard corner radius as a fraction of the yard's side.
  final double cornerRadiusFraction;

  /// The inner panel color, optionally pulled toward the seat color by
  /// [panelSeatMix] (`0` = [panelColor] only, `1` = seat base).
  final Color panelColor;
  final double panelSeatMix;
  final double panelRadiusFraction;
  final Color? panelBorder;

  /// Slot (token socket) fill. `null` fills with the seat base color (the
  /// classic look); otherwise [slotColor] is pulled toward the seat color by
  /// [slotSeatMix].
  final Color? slotColor;
  final double slotSeatMix;

  /// Slot rim color, pulled toward the seat's light shade by
  /// [slotRimSeatMix], and its width as a fraction of the slot radius.
  final Color slotRim;
  final double slotRimSeatMix;
  final double slotRimFraction;

  /// Optional outline around the whole yard (as a fraction of its side).
  final Color? border;
  final double borderFraction;

  /// What a yard with no player (an empty seat) is washed toward, and how
  /// strongly.
  final Color dimmedColor;
  final double dimmedMix;

  /// How the four token pockets are drawn. For every style but
  /// [LudoYardPocket.solid] the pocket is derived from the seat color:
  /// the ring / dash color is [slotRim] pulled toward the seat's base by
  /// [slotRimSeatMix], and the optional fill is [slotColor] pulled toward
  /// the seat base by [slotSeatMix] (a `null` [slotColor] draws no fill).
  /// [slotRimFraction] is the stroke width as a fraction of the pocket
  /// radius.
  final LudoYardPocket pocket;

  /// A pocket's diameter in board cells (`1.1`, the classic size, by
  /// default; see `ludoYardSlotDiameterFraction`).
  final double slotDiameterFraction;

  /// How far the pockets (and the tokens waiting in them) sit from the
  /// yard center, as a fraction of their grid position: `1` keeps the
  /// cell centers, `0.74` pulls them in toward the middle of the panel.
  final double slotSpread;

  /// The inner panel's inset on every side as a fraction of the yard's
  /// side; `null` keeps the classic one-cell (`1/6`) inset.
  final double? panelInsetFraction;

  /// Panel outline width as a fraction of the yard's side, and how far its
  /// color is pulled toward the seat's light shade (alpha is kept).
  final double panelBorderFraction;
  final double panelBorderSeatMix;

  /// How far [border] is pulled toward the seat's light shade (alpha kept).
  final double borderSeatMix;

  /// Dash count around a [LudoYardPocket.dashedRing].
  final int dashCount;
}

/// The board frame (outer edge).
@immutable
class LudoFrameStyle {
  const LudoFrameStyle({
    this.color = const Color(0x33000000),
    this.widthFraction = 0.003,
    this.radiusFraction = 0,
    this.highlight,
    this.lowlight,
  });

  final Color color;

  /// Stroke width as a fraction of the board's side.
  final double widthFraction;

  /// Corner radius as a fraction of the board's side. A non-zero radius also
  /// clips the board contents to the rounded shape.
  final double radiusFraction;

  /// Optional inner bevel lines (top-left light, bottom-right dark) for a
  /// sculpted, raised look.
  final Color? highlight;
  final Color? lowlight;
}

/// The center finish square.
@immutable
class LudoCenterStyle {
  const LudoCenterStyle({
    this.triangleStroke,
    this.triangleStrokeFraction = 0.004,
    this.hubInner,
    this.hubOuter,
    this.hubRing,
    this.hubRadiusFraction = 0.55,
  });

  /// Optional outline drawn around each finish triangle.
  final Color? triangleStroke;
  final double triangleStrokeFraction;

  /// Optional round hub at the exact center: a radial gradient from
  /// [hubInner] to [hubOuter] (both must be set) plus an optional ring.
  final Color? hubInner;
  final Color? hubOuter;
  final Color? hubRing;

  /// Hub radius in board cells.
  final double hubRadiusFraction;
}

/// How tokens are drawn.
@immutable
class LudoTokenStyle {
  const LudoTokenStyle({
    this.shape = LudoTokenShape.pin,
    this.lighten = 0.5,
    this.darken = 0.25,
    this.outlineDarken = 0.35,
    this.outlineColor,
    this.outlineFraction = 0.05,
    this.shadowColor = const Color(0x66000000),
    this.shadowBlur = 4,
    this.shine = const Color(0x99FFFFFF),
    this.eyeHole = true,
    this.baseRing = true,
    this.rimColor,
    this.pedestalColor,
    this.glyphColor,
    this.orbitRing = false,
  });

  final LudoTokenShape shape;

  /// Lightness added / removed for the body gradient's highlight / shadow
  /// when the seat has no hand-picked shades.
  final double lighten;
  final double darken;

  /// Outline: [outlineColor] when set, otherwise the seat base darkened by
  /// [outlineDarken]. Width is a fraction of the token's shortest side.
  final double outlineDarken;
  final Color? outlineColor;
  final double outlineFraction;

  final Color shadowColor;
  final double shadowBlur;

  /// The glossy highlight blob's color.
  final Color shine;

  /// Pin only: the dark hollow at the center of the head.
  final bool eyeHole;

  /// Pin only: the colored ring under the pin's tip.
  final bool baseRing;

  /// An extra bright rim stroked just inside the outline (gold, white...).
  final Color? rimColor;

  /// [LudoTokenShape.bellPawn]: the pedestal's color (gold). `null` uses
  /// the seat's light shade.
  final Color? pedestalColor;

  /// [LudoTokenShape.jewel]: the small pawn glyph at the center (`null`
  /// draws none).
  final Color? glyphColor;

  /// [LudoTokenShape.orb]: a thin tilted ring around the sphere.
  final bool orbitRing;
}

/// How dice faces are drawn.
@immutable
class LudoDiceStyle {
  const LudoDiceStyle({
    this.bodyTop = const Color(0xFFFFFFFF),
    this.bodyBottom = const Color(0xFFEDEDED),
    this.border = LudoThemeTokens.goldDeep,
    this.innerBorder = LudoThemeTokens.gold,
    this.pip = LudoThemeTokens.textOutline,
    this.pipShine = const Color(0x66FFFFFF),
    this.shadow = const Color(0x552B1B0E),
  });

  final Color bodyTop;
  final Color bodyBottom;
  final Color border;
  final Color innerBorder;
  final Color pip;
  final Color pipShine;
  final Color shadow;
}
