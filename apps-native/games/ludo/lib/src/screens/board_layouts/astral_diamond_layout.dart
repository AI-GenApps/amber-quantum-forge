/// Astral Diamond: the board is turned 45 degrees into a diamond whose four
/// yards sit at the compass points. The local seat anchors the south apex
/// beside the roll reactor, the opponents hold the north, west and east
/// apexes, and the diamond's empty square corners host the side pods (top)
/// and two data pockets (bottom). A 2-player match keeps the same layout;
/// the unused seats are dashed "Empty seat" pods.
///
/// Source of truth for the look: the second direction of
/// `.agents/resources/2026-12-11/board-layouts/agy.html`.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../game/ludo_board_skin.dart';
import '../../widgets/dice_zone.dart';
import '../../widgets/ludo_turn_countdown.dart';
import 'astral_diamond_background.dart';
import 'astral_diamond_compass.dart';
import 'astral_diamond_pockets.dart';
import 'astral_diamond_pods.dart';
import 'board_layout_chrome.dart';

/// Builds the Astral Diamond layout.
Widget buildAstralDiamondLayout(LudoBoardChromeData data) =>
    AstralDiamondLayout(data: data);

const _top = 4.0;
const _northHeight = 58.0;
const _caretRoom = 9.0;
const _calloutHeight = 40.0;
const _bottomPad = 8.0;
const _minDeck = 106.0;
const _maxDeck = 196.0;
const _minGap = 4.0;
const _maxGap = 34.0;

/// The Astral Diamond layout widget.
class AstralDiamondLayout extends StatelessWidget {
  const AstralDiamondLayout({super.key, required this.data});

  final LudoBoardChromeData data;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: LayoutBuilder(
        builder: (context, constraints) {
          final w = constraints.maxWidth;
          final h = constraints.maxHeight;
          const fixed =
              _top + _northHeight + _caretRoom + _calloutHeight + _bottomPad;
          final side = math
              .max(200.0, math.min(w, h - fixed - _minDeck - 3 * _minGap))
              .toDouble();
          final deck = (h - fixed - side - 3 * _minGap).clamp(
            _minDeck,
            _maxDeck,
          );
          final gap = ((h - fixed - side - deck) / 3).clamp(_minGap, _maxGap);

          final boardLeft = (w - side) / 2;
          final boardTop = _top + _northHeight + _caretRoom + gap;
          final calloutTop = boardTop + side + gap;
          final deckTop = calloutTop + _calloutHeight + gap;
          final boardCenter = Offset(w / 2, boardTop + side / 2);

          final pods = astralPods(data);
          final skin = data.boardSkin;
          LudoSeatStyle styleOf(AstralPoint p) => skin.seat(pods[p]!.color);
          final north = pods[AstralPoint.north]!;
          final west = pods[AstralPoint.west]!;
          final east = pods[AstralPoint.east]!;
          final south = pods[AstralPoint.south]!;

          final podW = side * 0.26;
          final podH = math.max(66.0, side * 0.185);
          final inset = side * 0.02;
          final northW = math.min(224.0, w - 124);
          final northRect = Rect.fromLTWH(
            (w - northW) / 2,
            _top,
            northW,
            _northHeight,
          );
          final westRect = Rect.fromLTWH(
            boardLeft + inset,
            boardTop + inset,
            podW,
            podH,
          );
          final eastRect = Rect.fromLTWH(
            boardLeft + side - inset - podW,
            boardTop + inset,
            podW,
            podH,
          );
          final bottomY = boardTop + side - inset - podH;
          final pulseRect = Rect.fromLTWH(
            boardLeft + inset,
            bottomY,
            podW,
            podH,
          );
          final rollsRect = Rect.fromLTWH(
            boardLeft + side - inset - podW,
            bottomY,
            podW,
            podH,
          );

          final conduits = [
            AstralConduit(
              from: Offset(
                northRect.center.dx,
                northRect.bottom + _caretRoom - 2,
              ),
              to: Offset(boardCenter.dx, boardTop + side * 0.035),
              color: skin.seat(north.color).lightShade(),
              dimmed: north.isEmpty,
            ),
            AstralConduit(
              from: Offset(westRect.left + 8, westRect.bottom),
              to: Offset(westRect.left + 8, boardCenter.dy - (inset + 8)),
              color: skin.seat(west.color).lightShade(),
              dimmed: west.isEmpty,
            ),
            AstralConduit(
              from: Offset(eastRect.right - 8, eastRect.bottom),
              to: Offset(eastRect.right - 8, boardCenter.dy - (inset + 8)),
              color: skin.seat(east.color).lightShade(),
              dimmed: east.isEmpty,
            ),
            AstralConduit(
              from: Offset(boardCenter.dx, boardTop + side * 0.965),
              to: Offset(boardCenter.dx, calloutTop + 2),
              color: skin.seat(south.color).lightShade(),
              dimmed: south.isEmpty,
            ),
          ];

          return Stack(
            clipBehavior: Clip.none,
            children: [
              Positioned.fill(
                child: CustomPaint(
                  painter: AstralBackgroundPainter(
                    center: boardCenter,
                    radius: side / 2,
                  ),
                ),
              ),
              Positioned.fill(
                child: IgnorePointer(
                  child: CustomPaint(painter: AstralConduitPainter(conduits)),
                ),
              ),
              Positioned(
                left: boardLeft,
                top: boardTop,
                width: side,
                height: side,
                // The board canvas is an opaque square; clip it to the diamond
                // so the backdrop shows through the four empty corners.
                child: ClipPath(
                  key: const Key('astral-diamond-board'),
                  clipper: const _DiamondClipper(),
                  child: data.board,
                ),
              ),
              _at(
                northRect,
                KeyedSubtree(
                  key: data.diceAnchors?.seat(north.color),
                  child: AstralSeatPod(
                    key: const ValueKey('astral-pod-north'),
                    data: north,
                    style: styleOf(AstralPoint.north),
                    point: AstralPoint.north,
                  ),
                ),
              ),
              _at(
                westRect,
                KeyedSubtree(
                  key: data.diceAnchors?.seat(west.color),
                  child: AstralSeatPod(
                    key: const ValueKey('astral-pod-west'),
                    data: west,
                    style: styleOf(AstralPoint.west),
                    point: AstralPoint.west,
                  ),
                ),
              ),
              _at(
                eastRect,
                KeyedSubtree(
                  key: data.diceAnchors?.seat(east.color),
                  child: AstralSeatPod(
                    key: const ValueKey('astral-pod-east'),
                    data: east,
                    style: styleOf(AstralPoint.east),
                    point: AstralPoint.east,
                  ),
                ),
              ),
              _at(
                pulseRect,
                AstralPulsePocket(
                  pods: astralPodsInColourOrder(pods.values),
                  skin: skin,
                ),
              ),
              _at(
                rollsRect,
                AstralRollsPocket(
                  pods: astralPodsInColourOrder(pods.values),
                  skin: skin,
                ),
              ),
              Positioned(
                left: 14,
                right: 14,
                top: calloutTop,
                height: _calloutHeight,
                child: _Callout(data: data),
              ),
              Positioned(
                left: 12,
                right: 12,
                top: deckTop,
                height: deck.toDouble(),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: KeyedSubtree(
                        key: data.diceAnchors?.seat(south.color),
                        child: AstralLocalCard(
                          key: const ValueKey('astral-pod-south'),
                          data: south,
                          style: styleOf(AstralPoint.south),
                          compact: deck < 128,
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    SizedBox(
                      width: math.min(148, w * 0.38),
                      child: _RollReactor(data: data, height: deck.toDouble()),
                    ),
                  ],
                ),
              ),
              Positioned(
                top: 4,
                left: 6,
                child: LudoPauseButton(onPressed: data.onPause),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _at(Rect rect, Widget child) => Positioned(
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    child: child,
  );
}

/// The one-line feed with the active seat's turn clock underneath.
class _Callout extends StatelessWidget {
  const _Callout({required this.data});

  final LudoBoardChromeData data;

  @override
  Widget build(BuildContext context) {
    final active = data.activePod;
    final message =
        data.feedMessage ??
        (active == null
            ? 'Match complete'
            : (active.isLocal
                  ? 'Your turn: roll the dice'
                  : "${active.name}'s turn"));
    final timed = active != null && active.deadline != null;
    // The callout takes the active seat's colours (border, glow, icon,
    // timer and countdown bar); amber only once the match is over.
    final seat = active == null ? null : data.boardSkin.seat(active.color);
    final accent = seat?.darkShade() ?? const Color(0xFFB45309);
    final bright = seat?.lightShade() ?? const Color(0xFFFDE047);
    final deep = Color.lerp(accent, const Color(0xFF0B1020), 0.55)!;
    final callout = Container(
      key: const Key('board-feed'),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        gradient: LinearGradient(
          colors: [
            deep.withValues(alpha: 0.95),
            Color.lerp(accent, deep, 0.2)!.withValues(alpha: 0.95),
          ],
        ),
        border: Border.all(color: bright, width: 1.5),
        boxShadow: [
          const BoxShadow(
            color: Color(0x73000000),
            blurRadius: 14,
            offset: Offset(0, 5),
          ),
          BoxShadow(color: bright.withValues(alpha: 0.28), blurRadius: 14),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12.5),
        child: Stack(
          children: [
            Positioned.fill(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 10),
                child: Row(
                  children: [
                    Icon(
                      Icons.bolt,
                      size: 16,
                      color: Color.lerp(bright, Colors.white, 0.4),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        message,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: 'Nunito',
                          fontSize: 12,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 0.2,
                          color: Color(0xFFFFFBEB),
                        ),
                      ),
                    ),
                    if (timed)
                      LudoCountdownBuilder(
                        builder: (context, snapshot) => Container(
                          key: const Key('astral-callout-timer'),
                          margin: const EdgeInsets.only(left: 8),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: Color.lerp(deep, Colors.black, 0.4),
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(
                              color: snapshot.level == LudoCountdownLevel.calm
                                  ? bright
                                  : snapshot.color,
                            ),
                          ),
                          child: Text(
                            '0:${snapshot.secondsLeft.toString().padLeft(2, '0')}',
                            style: TextStyle(
                              fontFamily: 'Nunito',
                              fontSize: 11,
                              fontWeight: FontWeight.w900,
                              color: snapshot.level == LudoCountdownLevel.calm
                                  ? bright
                                  : snapshot.color,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 0,
              bottom: 0,
              height: 3,
              right: 0,
              child: Align(
                alignment: Alignment.centerLeft,
                child: LudoCountdownBuilder(
                  builder: (context, snapshot) {
                    final urgent = snapshot.level != LudoCountdownLevel.calm;
                    final tint = urgent ? snapshot.color : bright;
                    return FractionallySizedBox(
                      widthFactor: snapshot.active
                          ? snapshot.fraction.clamp(0.0, 1.0)
                          : 1,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [tint, urgent ? tint : Colors.white],
                          ),
                          boxShadow: [BoxShadow(color: tint, blurRadius: 8)],
                        ),
                        child: const SizedBox.expand(),
                      ),
                    );
                  },
                ),
              ),
            ),
          ],
        ),
      ),
    );
    return active == null || !timed
        ? callout
        : active.countdown(child: callout);
  }
}

/// The roll reactor: an amber card holding the one [DiceZone].
class _RollReactor extends StatelessWidget {
  const _RollReactor({required this.data, required this.height});

  final LudoBoardChromeData data;
  final double height;

  @override
  Widget build(BuildContext context) {
    final roll = data.currentRoll ?? data.activePod?.lastRoll;
    final label = data.canRoll
        ? 'TAP TO ROLL'
        : (data.currentRoll != null ? 'ROLLED ${data.currentRoll}' : 'WAIT');
    final pad = math.max(54.0, math.min(96.0, height - 12 - 12 - 22 - 16 - 12));
    return Container(
      key: const Key('astral-roll-reactor'),
      padding: const EdgeInsets.fromLTRB(8, 8, 8, 8),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFF59E0B), Color(0xFFB45309)],
        ),
        border: Border.all(color: const Color(0xFFFEF08A), width: 2),
        boxShadow: const [
          BoxShadow(color: Color(0xFF78350F), offset: Offset(0, 6)),
          BoxShadow(
            color: Color(0x66F59E0B),
            blurRadius: 22,
            offset: Offset(0, 10),
          ),
        ],
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          const Text(
            'ROLL REACTOR',
            style: TextStyle(
              fontFamily: 'Nunito',
              fontSize: 9,
              fontWeight: FontWeight.w900,
              letterSpacing: 0.8,
              color: Color(0xFFFEF3C7),
            ),
          ),
          // Scales down instead of overflowing when the reactor is short.
          Flexible(
            child: FittedBox(
              child: KeyedSubtree(
                key: data.diceAnchors?.pad,
                child: DiceZone(
                  padSize: pad,
                  enabled: data.canRoll,
                  lastRoll: roll,
                  rollSerial: data.rollSerial,
                  onRoll: data.onRoll,
                ),
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2.5),
            decoration: BoxDecoration(
              color: const Color(0xFFFEF08A),
              borderRadius: BorderRadius.circular(99),
            ),
            child: Text(
              label,
              style: const TextStyle(
                fontFamily: 'Nunito',
                fontSize: 10.5,
                fontWeight: FontWeight.w900,
                letterSpacing: 0.5,
                color: Color(0xFF1F1203),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Clips to the diamond inscribed in its box (the shape the turned board
/// fills), a hair larger so the frame's antialiased edge is never cut.
class _DiamondClipper extends CustomClipper<Path> {
  const _DiamondClipper();

  @override
  Path getClip(Size size) {
    const grow = 2.5;
    final c = size.center(Offset.zero);
    return Path()
      ..moveTo(c.dx, -grow)
      ..lineTo(size.width + grow, c.dy)
      ..lineTo(c.dx, size.height + grow)
      ..lineTo(-grow, c.dy)
      ..close();
  }

  @override
  bool shouldReclip(covariant _DiamondClipper oldClipper) => false;
}
