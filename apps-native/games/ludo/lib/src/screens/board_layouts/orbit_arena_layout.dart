/// Orbit Arena board layout: a midnight arena with faint orbit rings, a
/// brand header with the pause button, a meta line (table size and mode),
/// four jewel-coloured seat pods (red/green above the board, blue/yellow
/// below, each at its own screen corner) and a gold dock holding the roll
/// pad next to the feed line. A 2-player match keeps the identical layout:
/// the two unused seats are dashed "Empty seat" pods.
///
/// Source of truth for the look: the `.cx-orbit` phones in
/// `.agents/resources/2026-12-11/board-layouts/codex.html`.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../game/ludo_board_view.dart' show LudoScreenCorner;
import '../../theme/ludo_text_styles.dart';
import '../../widgets/dice_zone.dart';
import 'board_layout_chrome.dart';
import 'orbit_arena_pod.dart';

/// Builds the Orbit Arena layout.
Widget buildOrbitArenaLayout(LudoBoardChromeData data) =>
    OrbitArenaLayout(data: data);

const _sidePad = 12.0;
const _podGap = 10.0;

/// The Orbit Arena layout widget.
class OrbitArenaLayout extends StatelessWidget {
  const OrbitArenaLayout({super.key, required this.data});

  final LudoBoardChromeData data;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: orbitBg,
        gradient: RadialGradient(
          center: Alignment(0.7, -0.85),
          radius: 1.1,
          colors: [Color(0xFF31466A), orbitBg],
          stops: [0, 0.62],
        ),
      ),
      child: CustomPaint(
        painter: const _OrbitRingsPainter(),
        child: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) {
              final width = constraints.maxWidth;
              final height = constraints.maxHeight;
              final compact = height < 690;
              final headerH = compact ? 44.0 : 48.0;
              final metaH = compact ? 22.0 : 28.0;
              final podH = compact ? orbitPodHeightCompact : orbitPodHeight;
              final gap = compact ? 5.0 : 8.0;
              final dockMin = compact ? 80.0 : 96.0;
              final fixed =
                  headerH +
                  metaH +
                  2 * podH +
                  4 * gap +
                  dockMin +
                  (compact ? 6 : 12);
              final side = math
                  .max(120.0, math.min(width - 2 * _sidePad, height - fixed))
                  .toDouble();
              return Column(
                children: [
                  _Header(height: headerH, onPause: data.onPause),
                  _MetaLine(data: data, height: metaH),
                  SizedBox(height: gap),
                  _PodRow(
                    left: data.podAt(LudoScreenCorner.topLeft),
                    right: data.podAt(LudoScreenCorner.topRight),
                    data: data,
                    width: side,
                    compact: compact,
                  ),
                  SizedBox(height: gap),
                  Container(
                    key: const Key('orbit-arena-board'),
                    width: side,
                    height: side,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(side * 0.054),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0xFF071326),
                          offset: Offset(0, 6),
                        ),
                        BoxShadow(
                          color: Color(0x45071326),
                          blurRadius: 22,
                          offset: Offset(0, 12),
                        ),
                      ],
                    ),
                    // Clips the game canvas to the frame's outer arc so no
                    // square canvas corner shows behind the rounded frame.
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(side * 0.054),
                      child: data.board,
                    ),
                  ),
                  SizedBox(height: gap + 6),
                  _PodRow(
                    left: data.podAt(LudoScreenCorner.bottomLeft),
                    right: data.podAt(LudoScreenCorner.bottomRight),
                    data: data,
                    width: side,
                    compact: compact,
                  ),
                  SizedBox(height: gap),
                  Expanded(
                    child: LayoutBuilder(
                      builder: (context, box) {
                        // Leaves room for the dock's 5dp lower edge.
                        final room = box.maxHeight - (compact ? 10 : 16);
                        final dockH = math.min(
                          box.maxHeight - 6,
                          room.clamp(72.0, 112.0).toDouble(),
                        );
                        return Center(
                          child: _Dock(
                            data: data,
                            height: dockH,
                            width: math.max(side, math.min(width - 24, 360)),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

/// Brand mark and name on the left, the pause button on the right.
class _Header extends StatelessWidget {
  const _Header({required this.height, required this.onPause});

  final double height;
  final VoidCallback onPause;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 18),
        child: Row(
          children: [
            const SizedBox(
              width: 34,
              height: 34,
              child: CustomPaint(painter: _BrandMarkPainter()),
            ),
            const SizedBox(width: 8),
            Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Ludo',
                  style: LudoTextStyles.bodyStrong.copyWith(
                    fontSize: 18,
                    height: 1,
                    fontWeight: FontWeight.w900,
                    letterSpacing: -0.7,
                    color: orbitInk,
                  ),
                ),
                Text(
                  'VORTEX',
                  style: LudoTextStyles.caption.copyWith(
                    fontSize: 9,
                    height: 1.2,
                    letterSpacing: 3.2,
                    fontWeight: FontWeight.w700,
                    color: orbitGold,
                  ),
                ),
              ],
            ),
            const Spacer(),
            LudoPauseButton(onPressed: onPause),
          ],
        ),
      ),
    );
  }
}

/// "FULL TABLE · 4 PLAYERS" and the match mode chip.
class _MetaLine extends StatelessWidget {
  const _MetaLine({required this.data, required this.height});

  final LudoBoardChromeData data;
  final double height;

  String get _table {
    final players = data.pods.values.where((p) => !p.isEmpty).length;
    return players >= 4 ? 'FULL TABLE · 4 PLAYERS' : '$players PLAYERS';
  }

  String get _mode {
    if (data.pods.values.any((p) => p.isBot)) return 'VS COMPUTER';
    return data.isOnline ? 'ONLINE' : 'PASS & PLAY';
  }

  @override
  Widget build(BuildContext context) {
    final style = LudoTextStyles.caption.copyWith(
      fontSize: 9,
      letterSpacing: 1.5,
      fontWeight: FontWeight.w800,
      color: orbitMuted,
    );
    return SizedBox(
      height: height,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 18),
        child: LudoScaleDownToFit(
          alignment: Alignment.center,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  _table,
                  key: const Key('orbit-meta-table'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: style,
                ),
              ),
              const SizedBox(width: 8),
              Container(
                key: const Key('orbit-meta-mode'),
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(5),
                  border: Border.all(color: orbitLine),
                ),
                child: Text(
                  _mode,
                  maxLines: 1,
                  style: style.copyWith(fontSize: 8, letterSpacing: 1),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PodRow extends StatelessWidget {
  const _PodRow({
    required this.left,
    required this.right,
    required this.data,
    required this.width,
    required this.compact,
  });

  final LudoSeatPodData left;
  final LudoSeatPodData right;
  final LudoBoardChromeData data;
  final double width;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      child: Row(
        children: [
          Expanded(
            child: KeyedSubtree(
              key: data.diceAnchors?.seat(left.color),
              child: OrbitSeatPod(
                key: ValueKey('seat-pod-${left.corner.name}'),
                data: left,
                skin: data.boardSkin,
                compact: compact,
              ),
            ),
          ),
          const SizedBox(width: _podGap),
          Expanded(
            child: KeyedSubtree(
              key: data.diceAnchors?.seat(right.color),
              child: OrbitSeatPod(
                key: ValueKey('seat-pod-${right.corner.name}'),
                data: right,
                skin: data.boardSkin,
                compact: compact,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The gold dock: the roll pad on a navy well, the feed line as its
/// headline and a one-line status under it.
class _Dock extends StatelessWidget {
  const _Dock({required this.data, required this.height, required this.width});

  final LudoBoardChromeData data;
  final double height;
  final double width;

  String get _headline {
    final message = data.feedMessage;
    if (message != null) return message;
    if (data.canRoll) return 'Your roll.';
    final active = data.activePod;
    return active == null ? 'Match over.' : '${active.name} is playing.';
  }

  String get _status {
    if (data.rolling) return 'ROLLING...';
    if (data.canRoll) return 'TAP THE DIE TO ROLL';
    final active = data.activePod;
    if (active == null) return 'WELL PLAYED';
    if (data.currentRoll != null && active.isLocal) {
      return 'TAP A RINGED TOKEN TO MOVE';
    }
    return 'WAITING FOR ${active.name.toUpperCase()}';
  }

  @override
  Widget build(BuildContext context) {
    final pad = (height - 30).clamp(48.0, 64.0).toDouble();
    final well = pad + 12;
    return Container(
      key: const Key('orbit-arena-dock'),
      width: width,
      height: height,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFFE6A5), Color(0xFFE7B658)],
        ),
        border: Border.all(color: const Color(0x88F5D68B)),
        boxShadow: const [
          BoxShadow(color: Color(0xFF8B6431), offset: Offset(0, 5)),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: well,
            height: well,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              color: orbitBg,
              boxShadow: [
                BoxShadow(color: Color(0x33000000), offset: Offset(0, 3)),
              ],
            ),
            child: KeyedSubtree(
              key: data.diceAnchors?.pad,
              child: DiceZone(
                padSize: pad,
                enabled: data.canRoll,
                lastRoll: data.currentRoll ?? data.activePod?.lastRoll,
                rollSerial: data.rollSerial,
                onRoll: data.onRoll,
              ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: LudoScaleDownToFit(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _headline,
                    key: data.feedMessage == null
                        ? null
                        : const Key('board-feed'),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: LudoTextStyles.bodyStrong.copyWith(
                      fontSize: 18,
                      height: 1.1,
                      fontWeight: FontWeight.w900,
                      letterSpacing: -0.5,
                      color: const Color(0xFF25354C),
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    _status,
                    key: const Key('orbit-dock-status'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: LudoTextStyles.caption.copyWith(
                      fontSize: 9,
                      height: 1.2,
                      letterSpacing: 0.6,
                      fontWeight: FontWeight.w800,
                      color: const Color(0xFF615333),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Faint concentric orbit rings with a few gold satellites behind the board.
class _OrbitRingsPainter extends CustomPainter {
  const _OrbitRingsPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height * 0.47);
    final ring = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1
      ..color = const Color(0x0DFFFFFF);
    final base = size.width * 0.62;
    for (var i = 0; i < 4; i++) {
      canvas.drawCircle(center, base + i * size.width * 0.2, ring);
    }
    final dot = Paint()..color = orbitGold.withValues(alpha: 0.3);
    for (final (i, angle) in const [(0, -0.9), (1, 0.55), (2, 2.4), (3, 3.9)]) {
      final r = base + i * size.width * 0.2;
      canvas.drawCircle(
        center + Offset(math.cos(angle) * r, math.sin(angle) * r),
        2.4,
        dot,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _OrbitRingsPainter oldDelegate) => false;
}

/// The Ludo Vortex swirl mark (the mockup's 40x40 SVG path) in gold.
class _BrandMarkPainter extends CustomPainter {
  const _BrandMarkPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 40, size.height / 40);
    final path = Path()
      ..moveTo(31, 9)
      ..cubicTo(13, -4, -4, 23, 13, 32)
      ..relativeCubicTo(17, 10, 33, -12, 18, -21)
      ..relativeCubicTo(-11, -6, -24, 8, -12, 14)
      ..relativeCubicTo(7, 4, 12, -5, 5, -7);
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.5
        ..strokeCap = StrokeCap.round
        ..color = orbitGold,
    );
  }

  @override
  bool shouldRepaint(covariant _BrandMarkPainter oldDelegate) => false;
}
