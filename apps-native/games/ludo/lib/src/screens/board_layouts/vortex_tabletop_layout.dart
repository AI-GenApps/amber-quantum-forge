/// Vortex Tabletop board layout: a sculpted midnight-and-gold tabletop.
///
/// Top to bottom: a utility lane (pause + match pill), the two top seat pods,
/// the board as a raised, gold-edged slab with a depth shadow, the two bottom
/// seat pods, and a curved "thumb cockpit" dock with the roll pad, a
/// home-run race card and the move feed. Each pod is tethered by a glowing
/// seat-colour bar and stem to the yard it owns. A 2-player match keeps the
/// identical layout: the two unused seats are dashed "Empty seat" pods.
///
/// Source of truth for the look: the first direction ("Vortex Tabletop") of
/// `.agents/resources/2026-12-11/board-layouts/agy.html`. Chat, emotes and
/// audio/info buttons from the mockup are intentionally absent (no such
/// data or features exist).
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../game/ludo_board_view.dart' show LudoScreenCorner;
import '../../theme/ludo_text_styles.dart';
import '../../widgets/ludo_centre_dice_overlay.dart' show LudoDiceAnchors;
import 'board_layout_chrome.dart';
import 'vortex_tabletop_dock.dart';
import 'vortex_tabletop_pod.dart';

/// Builds the Vortex Tabletop layout.
Widget buildVortexTabletopLayout(LudoBoardChromeData data) =>
    VortexTabletopLayout(data: data);

const _laneHeight = 40.0;
const _sideMargin = 10.0;
const _podGap = 8.0;
const _slabDepth = 12.0;
const _slabBorder = 2.0;
const _slabPad = 5.0;
const _bottomMargin = 8.0;
const _minSlab = 150.0;

/// The Vortex Tabletop layout widget.
class VortexTabletopLayout extends StatelessWidget {
  const VortexTabletopLayout({super.key, required this.data});

  final LudoBoardChromeData data;

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        const Positioned.fill(
          child: CustomPaint(painter: _VortexBackgroundPainter()),
        ),
        SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final width = constraints.maxWidth;
              final height = constraints.maxHeight;
              // Everything except the slab and the dock is fixed; the slab
              // takes the full width when the screen is tall enough and
              // shrinks (never overflows) when it is not.
              const fixed =
                  _laneHeight +
                  2 * (vortexPodHeight + vortexPodStemGap) +
                  _slabDepth +
                  vortexDockMinHeight +
                  _bottomMargin;
              final slab = math.max(
                _minSlab,
                math.min(width - 2 * _sideMargin, height - fixed),
              );
              return Column(
                children: [
                  _UtilityLane(data: data),
                  _PodRow(
                    left: data.podAt(LudoScreenCorner.topLeft),
                    right: data.podAt(LudoScreenCorner.topRight),
                    anchors: data.diceAnchors,
                    stemBelow: true,
                  ),
                  _Slab(side: slab, board: data.board),
                  _PodRow(
                    left: data.podAt(LudoScreenCorner.bottomLeft),
                    right: data.podAt(LudoScreenCorner.bottomRight),
                    anchors: data.diceAnchors,
                    stemBelow: false,
                  ),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(
                        _sideMargin,
                        4,
                        _sideMargin,
                        _bottomMargin,
                      ),
                      child: Center(
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(
                            maxHeight: vortexDockMaxHeight,
                          ),
                          child: VortexTabletopDock(data: data),
                        ),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ],
    );
  }
}

/// Pause button at the left, the match pill centred.
class _UtilityLane extends StatelessWidget {
  const _UtilityLane({required this.data});

  final LudoBoardChromeData data;

  @override
  Widget build(BuildContext context) {
    final seated = data.pods.values.where((pod) => !pod.isEmpty).length;
    return SizedBox(
      height: _laneHeight,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: Padding(
              padding: const EdgeInsets.only(left: 14),
              child: LudoPauseButton(onPressed: data.onPause),
            ),
          ),
          Container(
            key: const Key('vortex-match-pill'),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
            decoration: BoxDecoration(
              color: const Color(0xDB09163A),
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: const Color(0x4D7DD3FC)),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x73020816),
                  blurRadius: 12,
                  offset: Offset(0, 4),
                ),
              ],
            ),
            child: Text.rich(
              TextSpan(
                text: '${seated}P VORTEX',
                children: [
                  if (data.isOnline)
                    const TextSpan(
                      text: '  •  ONLINE',
                      style: TextStyle(color: Color(0xFFFCD34D)),
                    ),
                ],
              ),
              style: LudoTextStyles.caption.copyWith(
                fontSize: 10.5,
                height: 1.1,
                letterSpacing: 0.9,
                fontWeight: FontWeight.w900,
                color: const Color(0xFFBAE6FD),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Two pods side by side, with room for the tether stems toward the slab.
class _PodRow extends StatelessWidget {
  const _PodRow({
    required this.left,
    required this.right,
    required this.stemBelow,
    this.anchors,
  });

  final LudoSeatPodData left;
  final LudoSeatPodData right;
  final bool stemBelow;
  final LudoDiceAnchors? anchors;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        _sideMargin,
        stemBelow ? 2 : vortexPodStemGap,
        _sideMargin,
        stemBelow ? vortexPodStemGap : 0,
      ),
      child: Row(
        children: [
          Expanded(
            child: KeyedSubtree(
              key: anchors?.seat(left.color),
              child: VortexTabletopPod(
                key: ValueKey('seat-pod-${left.corner.name}'),
                data: left,
              ),
            ),
          ),
          const SizedBox(width: _podGap),
          Expanded(
            child: KeyedSubtree(
              key: anchors?.seat(right.color),
              child: VortexTabletopPod(
                key: ValueKey('seat-pod-${right.corner.name}'),
                data: right,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The board raised on a gold-edged slab: stacked hard shadows give the
/// thick 2.5D edge, a cyan halo and a soft drop shadow lift it off the felt.
class _Slab extends StatelessWidget {
  const _Slab({required this.side, required this.board});

  final double side;
  final Widget board;

  @override
  Widget build(BuildContext context) {
    const inset = _slabBorder + _slabPad;
    final inner = side - 2 * inset;
    return Padding(
      padding: const EdgeInsets.only(bottom: _slabDepth),
      child: Container(
        key: const Key('vortex-slab'),
        width: side,
        height: side,
        padding: const EdgeInsets.all(_slabPad),
        decoration: BoxDecoration(
          color: const Color(0xFF0A173B),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: const Color(0xFFEAB308),
            width: _slabBorder,
          ),
          boxShadow: const [
            BoxShadow(color: Color(0xFF7C510B), offset: Offset(0, 8)),
            BoxShadow(color: Color(0xFF07112C), offset: Offset(0, _slabDepth)),
            BoxShadow(
              color: Color(0xD9020614),
              blurRadius: 30,
              offset: Offset(0, 18),
            ),
            BoxShadow(color: Color(0x3D38BDF8), blurRadius: 30),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: SizedBox(
            key: const Key('vortex-tabletop-board'),
            width: inner,
            height: inner,
            child: board,
          ),
        ),
      ),
    );
  }
}

/// The midnight felt: a deep radial blue with a cyan aura behind the slab,
/// swooping gold and blue arcs, a dashed orbit ring and a few stars.
class _VortexBackgroundPainter extends CustomPainter {
  const _VortexBackgroundPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final center = Offset(size.width / 2, size.height * 0.44);
    canvas.drawRect(
      rect,
      Paint()
        ..shader = RadialGradient(
          center: const Alignment(0, -0.12),
          radius: 0.95,
          colors: const [
            Color(0xFF194AD0),
            Color(0xFF0D2568),
            Color(0xFF040B20),
          ],
          stops: const [0, 0.42, 1],
        ).createShader(rect),
    );
    final r = size.width * 0.62;
    canvas.drawCircle(
      center,
      r,
      Paint()
        ..shader = RadialGradient(
          colors: [
            const Color(0xFF38BDF8).withValues(alpha: 0.3),
            const Color(0xFF1D4ED8).withValues(alpha: 0.07),
            const Color(0x00040B20),
          ],
          stops: const [0, 0.65, 1],
        ).createShader(Rect.fromCircle(center: center, radius: r)),
    );

    final w = size.width;
    final h = size.height;
    Path arc(
      double x0,
      double y0,
      double x1,
      double y1,
      double x2,
      double y2,
      double x3,
      double y3,
    ) => Path()
      ..moveTo(x0 * w, y0 * h)
      ..cubicTo(x1 * w, y1 * h, x2 * w, y2 * h, x3 * w, y3 * h);
    canvas.drawPath(
      arc(-0.1, 0.27, 0.15, 0.08, 0.82, 0.065, 1.07, 0.243),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 24
        ..color = const Color(0xFF38BDF8).withValues(alpha: 0.14),
    );
    canvas.drawPath(
      arc(-0.05, 0.22, 0.23, 0.05, 0.8, 0.11, 1.05, 0.33),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 3
        ..shader = const LinearGradient(
          colors: [Color(0x00FDE047), Color(0x85FBBF24), Color(0x00F59E0B)],
        ).createShader(rect),
    );
    canvas.drawPath(
      arc(1.1, 0.66, 0.8, 0.81, 0.2, 0.82, -0.08, 0.65),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 28
        ..color = const Color(0xFF2563EB).withValues(alpha: 0.18),
    );

    // Dashed orbit ring around the slab.
    final ring = Path()
      ..addOval(Rect.fromCircle(center: center, radius: size.width * 0.54));
    final dash = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5
      ..color = const Color(0xFF60A5FA).withValues(alpha: 0.14);
    for (final metric in ring.computeMetrics()) {
      for (var d = 0.0; d < metric.length; d += 24) {
        canvas.drawPath(metric.extractPath(d, d + 10), dash);
      }
    }

    // Stars.
    void star(double x, double y, Color color, double radius) =>
        canvas.drawCircle(Offset(x * w, y * h), radius, Paint()..color = color);
    star(0.12, 0.14, const Color(0xCCFEF08A), 1.6);
    star(0.88, 0.11, const Color(0xD97DD3FC), 1.5);
    star(0.07, 0.65, const Color(0xBF7DD3FC), 1.6);
    star(0.93, 0.63, const Color(0xBFFDE047), 1.8);
    star(0.5, 0.97, const Color(0x99FEF08A), 1.4);
  }

  @override
  bool shouldRepaint(covariant _VortexBackgroundPainter oldDelegate) => false;
}
